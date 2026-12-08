package com.taskgullak.app.data.repository

import android.content.Context
import android.util.Log
import com.google.firebase.Timestamp
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.taskgullak.app.data.model.TaskCommentItem
import com.taskgullak.app.data.model.pickFreeCommentIndices
import com.taskgullak.app.service.NotificationReceiver
import com.taskgullak.app.util.TaskGullakNotificationHelper
import kotlinx.coroutines.tasks.await

class TaskCommentClaimRepository(
    private val context: Context? = null,
    private val firestore: FirebaseFirestore = FirebaseFirestore.getInstance()
) {
    companion object {
        private const val TAG = "TaskCommentClaimRepo"
        const val DEFAULT_CLAIM_DURATION_MS = 15 * 60 * 1000L // 15 minutes
    }

    /**
     * Atomically claims one available comment for `userId` on `taskId`.
     * - Checks daily task limits (max 5 tasks per day).
     * - Automatically releases any expired claims (`claimExpiresAtMillis < now`) back to `"available"`.
     * - Returns an existing active claim if the user already has one reserved.
     * - If NO comment is available, adds `userId` to `waitingUserIds` queue and throws
     *   `IllegalStateException("No comment available right now")`.
     * - Locks 1 comment exclusively to `userId` so no two users ever receive the same comment.
     */
    suspend fun claimAvailableComment(
        taskId: String,
        userId: String,
        claimDurationMs: Long = DEFAULT_CLAIM_DURATION_MS
    ): Result<TaskCommentItem> = runCatching {
        val taskRef = firestore.collection("tasks").document(taskId)
        val nowMs = System.currentTimeMillis()
        val expiresMs = nowMs + claimDurationMs

        firestore.runTransaction { tx ->
            val userRef = firestore.collection("users").document(userId)
            val userSnap = tx.get(userRef)
            if (userSnap.exists()) {
                val rawDailyCount = userSnap.getLong("dailyTasksCompletedCount") ?: 0L
                val lastCompletedTs = userSnap.getTimestamp("lastTaskCompletedTimestamp")
                val lastTsMs = lastCompletedTs?.toDate()?.time ?: 0L
                val twentyFourHoursMs = 24L * 60L * 60L * 1000L
                val currentEffectiveDaily = if (lastTsMs > 0L && (nowMs - lastTsMs) >= twentyFourHoursMs) 0L else rawDailyCount
                if (currentEffectiveDaily >= 5L) {
                    throw IllegalStateException("Daily Limit Reached (Max 5 tasks per day). Please try again tomorrow!")
                }
            }

            val snap = tx.get(taskRef)
            if (!snap.exists() || snap.getBoolean("active") == false) {
                throw IllegalStateException("This task is no longer available.")
            }

            val blockedUsers = (snap.get("blockedUserIds") as? List<*>)
                ?.mapNotNull { it?.toString()?.trim() }
                .orEmpty()
            if (blockedUsers.contains(userId)) {
                throw IllegalStateException("You are not eligible for this app's task.")
            }

            val appTitle = snap.getString("title").orEmpty().ifBlank { snap.getString("appName").orEmpty() }
            val appId = snap.getString("appId").orEmpty()
            val rawWaitingUsers = (snap.get("waitingUserIds") as? List<*>)
                ?.mapNotNull { it?.toString()?.trim() }
                .orEmpty()

            val rawCommentsList = (snap.get("comments") as? List<*>)
                ?.mapNotNull { it?.toString()?.trim()?.takeIf { s -> s.isNotEmpty() } }
                .orEmpty()
            val assignedCommentStr = snap.getString("assignedComment").orEmpty().ifBlank { snap.getString("comment").orEmpty() }

            val effectiveComments = if (rawCommentsList.isNotEmpty()) {
                rawCommentsList
            } else if (assignedCommentStr.isNotBlank()) {
                listOf(assignedCommentStr)
            } else {
                emptyList()
            }

            var rawItems = (snap.get("commentItems") as? List<*>)?.mapNotNull { item ->
                val map = item as? Map<*, *> ?: return@mapNotNull null
                TaskCommentItem(
                    id = map["id"]?.toString().orEmpty(),
                    appTitle = map["appTitle"]?.toString().orEmpty().ifBlank { appTitle },
                    appId = map["appId"]?.toString().orEmpty().ifBlank { appId },
                    taskId = taskId,
                    commentText = map["commentText"]?.toString().orEmpty(),
                    language = map["language"]?.toString().orEmpty().ifBlank { "English" },
                    status = map["status"]?.toString().orEmpty().ifBlank { "available" },
                    assignedUser = map["assignedUser"]?.toString().orEmpty(),
                    claimedAtMillis = (map["claimedAtMillis"] as? Number)?.toLong() ?: 0L,
                    claimExpiresAtMillis = (map["claimExpiresAtMillis"] as? Number)?.toLong() ?: 0L,
                    submittedAtMillis = (map["submittedAtMillis"] as? Number)?.toLong() ?: 0L,
                    updatedAtMillis = (map["updatedAtMillis"] as? Number)?.toLong() ?: nowMs
                )
            }.orEmpty()

            // Auto-generate commentItems if missing in Firestore document
            if (rawItems.isEmpty() && effectiveComments.isNotEmpty()) {
                rawItems = effectiveComments.mapIndexed { idx, cText ->
                    TaskCommentItem(
                        id = "item_${taskId}_$idx",
                        appTitle = appTitle,
                        appId = appId,
                        taskId = taskId,
                        commentText = cText,
                        language = "English",
                        status = "available",
                        assignedUser = "",
                        claimedAtMillis = 0L,
                        claimExpiresAtMillis = 0L,
                        submittedAtMillis = 0L,
                        updatedAtMillis = nowMs
                    )
                }
            }

            // Step 1: Release any expired unsubmitted claims
            val normalizedItems = rawItems.map { item ->
                if (item.isClaimExpired(nowMs)) {
                    item.copy(
                        status = "available",
                        assignedUser = "",
                        claimedAtMillis = 0L,
                        claimExpiresAtMillis = 0L,
                        updatedAtMillis = nowMs
                    )
                } else {
                    item
                }
            }.toMutableList()

            // Step 2: If this user already has an active non-expired claim on this task, return it
            val existingUserClaim = normalizedItems.firstOrNull { it.isClaimedByUser(userId, nowMs) }
            if (existingUserClaim != null) {
                tx.update(taskRef, "commentItems", normalizedItems.map { it.toFirestoreMap() })
                return@runTransaction existingUserClaim
            }

            // Step 3: Pick the first available comment from the pool
            // never a comment (or a text) that someone else - normal OR bulk user - already holds
            val targetIndex = pickFreeCommentIndices(normalizedItems, nowMs, 1).firstOrNull() ?: -1
            if (targetIndex == -1) {
                // Add user to waitingUserIds queue if not already present
                if (!rawWaitingUsers.contains(userId)) {
                    tx.update(taskRef, "waitingUserIds", FieldValue.arrayUnion(userId))
                }
                throw IllegalStateException("No comment available right now")
            }

            val claimedItem = normalizedItems[targetIndex].copy(
                status = "reserved",
                assignedUser = userId,
                claimedAtMillis = nowMs,
                claimExpiresAtMillis = expiresMs,
                updatedAtMillis = nowMs
            )
            normalizedItems[targetIndex] = claimedItem

            val availableStrings = normalizedItems
                .filter { it.isAvailableForPool(nowMs) }
                .map { it.commentText }

            val updateData = mutableMapOf<String, Any>(
                "commentItems" to normalizedItems.map { it.toFirestoreMap() },
                "comments" to availableStrings,
                "updatedAt" to FieldValue.serverTimestamp()
            )

            // Remove user from waiting queue if they were previously waiting
            if (rawWaitingUsers.contains(userId)) {
                updateData["waitingUserIds"] = FieldValue.arrayRemove(userId)
            }

            tx.update(taskRef, updateData)

            claimedItem
        }.await()
    }

    /**
     * Releases a specific comment back to `"available"` if its proof was NOT submitted on time.
     * - Resets comment status to `"available"` and `assignedUser` to `""`.
     * - Checks `waitingUserIds` queue: pops waiting users and triggers an English push notification alert
     *   letting them know a comment is now available to claim!
     */
    suspend fun releaseCommentIfUnsubmitted(
        taskId: String,
        commentId: String,
        userId: String
    ): Result<Unit> = runCatching {
        val taskRef = firestore.collection("tasks").document(taskId)
        val nowMs = System.currentTimeMillis()
        var notifiedUserToAlert: String? = null
        var taskTitleForAlert: String = "Task"

        firestore.runTransaction { tx ->
            val snap = tx.get(taskRef)
            if (!snap.exists()) return@runTransaction

            taskTitleForAlert = snap.getString("title").orEmpty().ifBlank { snap.getString("appName").orEmpty().ifBlank { "Task" } }
            val rawWaitingUsers = (snap.get("waitingUserIds") as? List<*>)
                ?.mapNotNull { it?.toString()?.trim() }
                .orEmpty()

            val rawItems = (snap.get("commentItems") as? List<*>)?.mapNotNull { item ->
                val map = item as? Map<*, *> ?: return@mapNotNull null
                TaskCommentItem(
                    id = map["id"]?.toString().orEmpty(),
                    appTitle = map["appTitle"]?.toString().orEmpty(),
                    appId = map["appId"]?.toString().orEmpty(),
                    taskId = taskId,
                    commentText = map["commentText"]?.toString().orEmpty(),
                    language = map["language"]?.toString().orEmpty().ifBlank { "English" },
                    status = map["status"]?.toString().orEmpty().ifBlank { "available" },
                    assignedUser = map["assignedUser"]?.toString().orEmpty(),
                    claimedAtMillis = (map["claimedAtMillis"] as? Number)?.toLong() ?: 0L,
                    claimExpiresAtMillis = (map["claimExpiresAtMillis"] as? Number)?.toLong() ?: 0L,
                    submittedAtMillis = (map["submittedAtMillis"] as? Number)?.toLong() ?: 0L,
                    updatedAtMillis = (map["updatedAtMillis"] as? Number)?.toLong() ?: nowMs
                )
            }.orEmpty()

            var commentWasReleased = false
            val updatedItems = rawItems.map { item ->
                val matchesTarget = item.id == commentId && (item.assignedUser == userId || item.isClaimExpired(nowMs))
                if ((matchesTarget || item.isClaimExpired(nowMs)) &&
                    !item.status.equals("submitted", ignoreCase = true) &&
                    item.submittedAtMillis == 0L
                ) {
                    commentWasReleased = true
                    item.copy(
                        status = "available",
                        assignedUser = "",
                        claimedAtMillis = 0L,
                        claimExpiresAtMillis = 0L,
                        updatedAtMillis = nowMs
                    )
                } else {
                    item
                }
            }

            val availableStrings = updatedItems
                .filter { it.isAvailableForPool(nowMs) }
                .map { it.commentText }

            val updateData = mutableMapOf<String, Any>(
                "commentItems" to updatedItems.map { it.toFirestoreMap() },
                "comments" to availableStrings,
                "updatedAt" to FieldValue.serverTimestamp()
            )

            if (commentWasReleased && rawWaitingUsers.isNotEmpty()) {
                notifiedUserToAlert = rawWaitingUsers.first()
                updateData["waitingUserIds"] = FieldValue.arrayRemove(notifiedUserToAlert)
            }

            tx.update(taskRef, updateData)
        }.await()

        // Send English push notification to the waiting user if a comment was released
        val waitingUid = notifiedUserToAlert
        val ctx = context
        if (!waitingUid.isNullOrBlank() && ctx != null) {
            try {
                NotificationReceiver.handleRemoteMessagePayload(
                    context = ctx,
                    title = "Comment Available! 💬",
                    body = "A comment for '$taskTitleForAlert' is now available. Open Offers to claim and complete it!",
                    data = mapOf("category" to "task_alert", "taskId" to taskId),
                    messageId = "comment_available_${taskId}_${System.currentTimeMillis()}"
                )
            } catch (e: Exception) {
                Log.w(TAG, "Failed sending comment availability notification: ${e.message}")
            }
        }
    }

    /**
     * Submits screenshot proof, permanently locks the comment as `"submitted"`, and checks
     * if ALL comments in the task are completed. If all comments are completed, the task status
     * is automatically updated to `"paused"` (`active = false`) in Firestore and the Admin Panel.
     */
    suspend fun submitTaskProofAndLockComment(
        taskId: String,
        taskTitle: String,
        rewardInr: Int,
        userId: String,
        userName: String,
        userEmail: String,
        claimedComment: TaskCommentItem,
        screenshotBase64: String,
        category: String = "Task"
    ): Result<String> = runCatching {
        val taskRef = firestore.collection("tasks").document(taskId)
        val submissionRef = firestore.collection("submissions").document()
        val nowMs = System.currentTimeMillis()
        // Same document is saved for the Admin Panel (submissions) and for the user's own list (users/{uid}/submissions)
        val submissionData = mapOf(
            "id" to submissionRef.id,
            "userId" to userId,
            "userName" to userName,
            "userEmail" to userEmail,
            "taskId" to taskId,
            "taskTitle" to taskTitle,
            "category" to category.ifBlank { "Task" },
            "rewardInr" to rewardInr,
            "rewardAmount" to rewardInr,
            "reward" to rewardInr,
            "isBulk" to false,
            "proofText" to claimedComment.commentText,
            "proofMessage" to claimedComment.commentText,
            "commentText" to claimedComment.commentText,
            "commentId" to claimedComment.id,
            "screenshotBase64" to screenshotBase64,
            "status" to "pending",
            "createdAt" to Timestamp.now(),
            "submittedAt" to Timestamp.now()
        )

        firestore.runTransaction { tx ->
            val snap = tx.get(taskRef)
            if (!snap.exists()) {
                throw IllegalStateException("Task no longer exists.")
            }

            val rawItems = (snap.get("commentItems") as? List<*>)?.mapNotNull { item ->
                val map = item as? Map<*, *> ?: return@mapNotNull null
                TaskCommentItem(
                    id = map["id"]?.toString().orEmpty(),
                    appTitle = map["appTitle"]?.toString().orEmpty(),
                    appId = map["appId"]?.toString().orEmpty(),
                    taskId = taskId,
                    commentText = map["commentText"]?.toString().orEmpty(),
                    language = map["language"]?.toString().orEmpty().ifBlank { "English" },
                    status = map["status"]?.toString().orEmpty().ifBlank { "available" },
                    assignedUser = map["assignedUser"]?.toString().orEmpty(),
                    claimedAtMillis = (map["claimedAtMillis"] as? Number)?.toLong() ?: 0L,
                    claimExpiresAtMillis = (map["claimExpiresAtMillis"] as? Number)?.toLong() ?: 0L,
                    submittedAtMillis = (map["submittedAtMillis"] as? Number)?.toLong() ?: 0L,
                    updatedAtMillis = (map["updatedAtMillis"] as? Number)?.toLong() ?: nowMs
                )
            }.orEmpty()

            // The comment must really belong to this user (id match; text only as a last resort)
            var targetIdx = rawItems.indexOfFirst { claimedComment.id.isNotBlank() && it.id == claimedComment.id }
            if (targetIdx < 0) {
                targetIdx = rawItems.indexOfFirst { it.commentText.equals(claimedComment.commentText, ignoreCase = true) && it.assignedUser == userId }
            }
            if (targetIdx < 0) {
                throw IllegalStateException("This comment is no longer assigned to you. Please get a new comment.")
            }
            val target = rawItems[targetIdx]
            if (target.status.equals("submitted", ignoreCase = true) || target.submittedAtMillis > 0L) {
                throw IllegalStateException("This comment was already used. Please get a new comment.")
            }
            if (target.assignedUser.isNotBlank() && target.assignedUser != userId && !target.isClaimExpired(nowMs)) {
                throw IllegalStateException("This comment now belongs to another user. Please get a new comment.")
            }

            // Step 1: Permanently mark ONLY this comment as "submitted"
            val updatedItems = rawItems.mapIndexed { index, item ->
                if (index == targetIdx) {
                    item.copy(
                        status = "submitted",
                        assignedUser = userId,
                        submittedAtMillis = nowMs,
                        updatedAtMillis = nowMs
                    )
                } else if (item.isClaimExpired(nowMs)) {
                    item.copy(
                        status = "available",
                        assignedUser = "",
                        claimedAtMillis = 0L,
                        claimExpiresAtMillis = 0L,
                        updatedAtMillis = nowMs
                    )
                } else {
                    item
                }
            }

            val availableStrings = updatedItems
                .filter { it.isAvailableForPool(nowMs) }
                .map { it.commentText }

            // Step 2: Check if ALL comments are completed/submitted
            val allCommentsCompleted = updatedItems.isNotEmpty() && updatedItems.all {
                it.status.equals("submitted", ignoreCase = true) || it.submittedAtMillis > 0L
            }

            val updateData = mutableMapOf<String, Any>(
                "commentItems" to updatedItems.map { it.toFirestoreMap() },
                "comments" to availableStrings,
                "updatedAt" to FieldValue.serverTimestamp()
            )

            if (allCommentsCompleted) {
                updateData["status"] = "paused"
                updateData["active"] = false
                updateData["isActive"] = false
            }

            tx.update(taskRef, updateData)

            try {
                val offerRef = firestore.collection("offers").document(taskId)
                if (allCommentsCompleted) {
                    tx.update(offerRef, mapOf(
                        "status" to "paused",
                        "active" to false,
                        "isActive" to false,
                        "updatedAt" to FieldValue.serverTimestamp()
                    ))
                }
            } catch (_: Exception) {}

            // Save submission mapped strictly to `taskId` (+ commentId so the Admin Panel can match it)
            tx.set(submissionRef, submissionData)
        }.await()

        // copy for the user's own submissions list (not fatal if it fails)
        runCatching {
            firestore.collection("users").document(userId).collection("submissions").document(submissionRef.id).set(submissionData).await()
        }

        submissionRef.id
    }
}
