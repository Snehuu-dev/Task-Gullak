package com.taskgullak.app.data.repository

import android.content.Context
import android.util.Log
import com.google.firebase.Timestamp
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.taskgullak.app.data.model.ClaimResult
import com.taskgullak.app.data.model.TaskCommentItem
import com.taskgullak.app.data.model.WaitingQueueEntry
import com.taskgullak.app.data.model.isAllSubmitted
import com.taskgullak.app.data.model.isPoolPermanentlyExhausted
import com.taskgullak.app.data.model.hasAvailableOrNormalTimerRunning
import com.taskgullak.app.data.model.isAllReservedBulkOrSubmitted
import com.taskgullak.app.data.model.buildUserIdVariants
import com.taskgullak.app.service.NotificationReceiver
import kotlinx.coroutines.tasks.await

class TaskCommentClaimRepository(
    private val context: Context? = null,
    private val firestore: FirebaseFirestore = FirebaseFirestore.getInstance()
) {
    companion object {
        private const val TAG = "TaskCommentClaimRepo"
        const val DEFAULT_CLAIM_DURATION_MS = 15 * 60 * 1000L // 15 minutes

        /** Helper to parse `commentItems` from task snapshot or auto-generate if empty. */
        fun parseCommentItemsFromSnap(
            snap: com.google.firebase.firestore.DocumentSnapshot,
            taskId: String,
            nowMs: Long
        ): List<TaskCommentItem> {
            val appTitle = snap.getString("title").orEmpty().ifBlank { snap.getString("appName").orEmpty() }
            val appId = snap.getString("appId").orEmpty()
            val rawList = (snap.get("commentItems") as? List<*>)?.mapNotNull { item ->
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
                    assignedMode = map["assignedMode"]?.toString().orEmpty(),
                    claimedAtMillis = (map["claimedAtMillis"] as? Number)?.toLong() ?: 0L,
                    claimExpiresAtMillis = (map["claimExpiresAtMillis"] as? Number)?.toLong() ?: 0L,
                    submittedAtMillis = (map["submittedAtMillis"] as? Number)?.toLong() ?: 0L,
                    updatedAtMillis = (map["updatedAtMillis"] as? Number)?.toLong() ?: nowMs,
                    lastTimedOutUser = map["lastTimedOutUser"]?.toString().orEmpty()
                )
            }.orEmpty()

            if (rawList.isNotEmpty()) return rawList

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

            return effectiveComments.mapIndexed { idx, cText ->
                TaskCommentItem(
                    id = "item_${taskId}_$idx",
                    appTitle = appTitle,
                    appId = appId,
                    taskId = taskId,
                    commentText = cText,
                    language = "English",
                    status = "available",
                    assignedUser = "",
                    assignedMode = "",
                    claimedAtMillis = 0L,
                    claimExpiresAtMillis = 0L,
                    submittedAtMillis = 0L,
                    updatedAtMillis = nowMs
                )
            }
        }

        /** Helper to parse `waitingQueue` FIFO array from task snapshot. */
        fun parseWaitingQueueFromSnap(
            snap: com.google.firebase.firestore.DocumentSnapshot
        ): List<WaitingQueueEntry> {
            val rawList = (snap.get("waitingQueue") as? List<*>)?.mapNotNull { item ->
                val map = item as? Map<*, *> ?: return@mapNotNull null
                val uId = map["userId"]?.toString().orEmpty()
                if (uId.isBlank()) return@mapNotNull null
                WaitingQueueEntry(
                    userId = uId,
                    joinedAtMillis = (map["joinedAtMillis"] as? Number)?.toLong() ?: 0L
                )
            }.orEmpty()

            if (rawList.isNotEmpty()) return rawList

            val stringList = (snap.get("waitingUserIds") as? List<*>)
                ?.mapNotNull { it?.toString()?.trim()?.takeIf { s -> s.isNotEmpty() } }
                .orEmpty()
            return stringList.map { uid -> WaitingQueueEntry(userId = uid, joinedAtMillis = 0L) }
        }

        data class LazyExpiryResult(
            val items: MutableList<TaskCommentItem>,
            val waitingQueue: MutableList<WaitingQueueEntry>,
            val autoPassedUsers: List<String>
        )

        /**
         * LAZY EXPIRY & AUTO-PASS TO WAITING LIST
         */
        fun runLazyExpiryAndAutoPass(
            rawItems: List<TaskCommentItem>,
            rawWaitingQueue: List<WaitingQueueEntry>,
            nowMs: Long,
            durationMs: Long
        ): LazyExpiryResult {
            val items = rawItems.toMutableList()
            val waitingQueue = rawWaitingQueue.toMutableList()
            val passedUsers = mutableListOf<String>()

            var idx = 0
            while (idx < items.size) {
                val item = items[idx]
                if (item.isClaimExpired(nowMs)) {
                    val expiredUserId = item.assignedUser
                    if (waitingQueue.isNotEmpty()) {
                        val nextUser = waitingQueue.removeAt(0)
                        items[idx] = item.copy(
                            status = "claimed",
                            assignedUser = nextUser.userId,
                            assignedMode = "normal",
                            claimedAtMillis = nowMs,
                            claimExpiresAtMillis = nowMs + durationMs,
                            updatedAtMillis = nowMs
                        )
                        passedUsers.add(nextUser.userId)
                        idx++
                    } else {
                        items.removeAt(idx)
                        val resetItem = item.copy(
                            status = "available",
                            assignedUser = "",
                            assignedMode = "",
                            claimedAtMillis = 0L,
                            claimExpiresAtMillis = 0L,
                            lastTimedOutUser = expiredUserId,
                            updatedAtMillis = nowMs
                        )
                        items.add(resetItem)
                    }
                } else {
                    idx++
                }
            }

            return LazyExpiryResult(items, waitingQueue, passedUsers)
        }

        /**
         * Builds full update patch mirrored to both `tasks/{taskId}` and `offers/{taskId}`.
         */
        fun buildTaskUpdatePatch(
            items: List<TaskCommentItem>,
            waitingQueue: List<WaitingQueueEntry>,
            currentStatus: String = "active",
            currentActive: Boolean = true,
            forcePaused: Boolean = false,
            pauseMode: String = "",
            nowMs: Long = System.currentTimeMillis()
        ): Map<String, Any> {
            val availableStrings = items.filter { it.isAvailableForPool(nowMs) }.map { it.commentText }
            val usedQty = items.count { !it.isAvailableForPool(nowMs) }
            val totalQty = items.size
            val remainingQty = (totalQty - usedQty).coerceAtLeast(0)

            val isAllSubmitted = items.isAllSubmitted()
            val isForce = forcePaused || pauseMode.equals("force", ignoreCase = true)

            val finalStatus: String
            val finalActive: Boolean
            val finalForcePaused: Boolean
            val finalPauseMode: String
            val finalNoCommentsLeft: Boolean = isAllSubmitted
            val finalWaitingQueue: List<WaitingQueueEntry>

            if (isForce) {
                finalStatus = "paused"
                finalActive = false
                finalForcePaused = true
                finalPauseMode = "force"
                finalWaitingQueue = emptyList()
            } else if (isAllSubmitted) {
                // Auto Normal Pause ONLY when all comments are permanently submitted
                finalStatus = "paused"
                finalActive = false
                finalForcePaused = false
                finalPauseMode = "normal"
                finalWaitingQueue = emptyList()
            } else {
                val shouldAutoUnpause = availableStrings.isNotEmpty() && currentStatus.equals("paused", ignoreCase = true)
                finalStatus = if (shouldAutoUnpause) "active" else if (currentStatus.isNotBlank()) currentStatus else "active"
                finalActive = if (shouldAutoUnpause) true else currentActive
                finalForcePaused = false
                finalPauseMode = if (shouldAutoUnpause) "" else if (pauseMode.isNotBlank()) pauseMode else "normal"
                finalWaitingQueue = waitingQueue
            }

            return mapOf<String, Any>(
                "commentItems" to items.map { it.toFirestoreMap() },
                "comments" to availableStrings,
                "remainingQuantity" to remainingQty,
                "remaining_quantity" to remainingQty,
                "usedQuantity" to usedQty,
                "used_quantity" to usedQty,
                "noCommentsLeft" to finalNoCommentsLeft,
                "waitingQueue" to finalWaitingQueue.map { it.toFirestoreMap() },
                "waitingUserIds" to finalWaitingQueue.map { it.userId },
                "status" to finalStatus,
                "active" to finalActive,
                "isActive" to finalActive,
                "forcePaused" to finalForcePaused,
                "pauseMode" to finalPauseMode,
                "updatedAt" to FieldValue.serverTimestamp()
            )
        }
    }

    suspend fun claimCommentDetailed(
        taskId: String,
        userId: String,
        claimDurationMs: Long = DEFAULT_CLAIM_DURATION_MS
    ): Result<ClaimResult> = runCatching {
        val taskRef = firestore.collection("tasks").document(taskId)
        val offerRef = firestore.collection("offers").document(taskId)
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

            val durationMins = snap.getLong("durationMinutes") ?: 15L
            val durationMs = durationMins * 60_000L

            val rawItems = parseCommentItemsFromSnap(snap, taskId, nowMs)
            val rawWaitingQueue = parseWaitingQueueFromSnap(snap)

            val (items, waitingQueue, _) = runLazyExpiryAndAutoPass(rawItems, rawWaitingQueue, nowMs, durationMs)

            val variants = buildUserIdVariants(userId)

            // Step A: Check if user ALREADY has an active non-expired claim on this task (matching all user ID variants)
            val existingClaimIndex = items.indexOfFirst { item ->
                item.assignedUser in variants &&
                !item.status.equals("submitted", ignoreCase = true) &&
                item.submittedAtMillis == 0L &&
                (item.status.equals("claimed", ignoreCase = true) || item.status.equals("reserved", ignoreCase = true) || item.status.equals("assigned", ignoreCase = true)) &&
                !item.isClaimExpired(nowMs)
            }
            if (existingClaimIndex >= 0) {
                val existingItem = items[existingClaimIndex]
                val remainingTimer = (existingItem.claimExpiresAtMillis - nowMs).coerceAtLeast(0L)

                val patch = buildTaskUpdatePatch(items, waitingQueue, snap.getString("status") ?: "active", snap.getBoolean("active") ?: true)
                tx.update(taskRef, patch)
                try { tx.update(offerRef, patch) } catch (_: Exception) {}

                return@runTransaction ClaimResult.Success(existingItem, remainingTimer)
            }

            // Step B: Find available item in pool with anti-collision spread for simultaneous clicks
            val candidatePool = items.filter { it.status.equals("available", ignoreCase = true) && it.assignedUser.isBlank() }
            if (candidatePool.isNotEmpty()) {
                val preferredPool = candidatePool.filter { it.lastTimedOutUser !in variants }
                val targetPool = if (preferredPool.isNotEmpty()) preferredPool else candidatePool

                val pickIndex = ((userId.hashCode() and 0x7fffffff) + (nowMs % targetPool.size).toInt()) % targetPool.size
                val chosenItem = targetPool[pickIndex]

                val availableIndex = items.indexOfFirst { it.id == chosenItem.id }
                if (availableIndex >= 0) {
                    val claimedItem = items[availableIndex].copy(
                        status = "claimed",
                        assignedUser = userId,
                        assignedMode = "normal",
                        claimedAtMillis = nowMs,
                        claimExpiresAtMillis = expiresMs,
                        updatedAtMillis = nowMs
                    )
                    items[availableIndex] = claimedItem
                    waitingQueue.removeAll { it.userId in variants }

                    val patch = buildTaskUpdatePatch(
                        items = items,
                        waitingQueue = waitingQueue,
                        currentStatus = snap.getString("status") ?: "active",
                        currentActive = snap.getBoolean("active") ?: true,
                        forcePaused = snap.getBoolean("forcePaused") == true || snap.getString("pauseMode")?.equals("force", ignoreCase = true) == true,
                        pauseMode = snap.getString("pauseMode").orEmpty(),
                        nowMs = nowMs
                    )
                    tx.update(taskRef, patch)
                    try { tx.update(offerRef, patch) } catch (_: Exception) {}

                    return@runTransaction ClaimResult.Success(claimedItem, claimDurationMs)
                }
            }

            // Step C: Pool has 0 available comments -> add to WAITING LIST queue
            if (items.isPoolPermanentlyExhausted()) {
                throw IllegalStateException("No comments left — All comments for this task have been completed or reserved.")
            }

            if (waitingQueue.none { it.userId == userId }) {
                waitingQueue.add(WaitingQueueEntry(userId = userId, joinedAtMillis = nowMs))
            }
            val queuePosition = waitingQueue.indexOfFirst { it.userId == userId } + 1
            val totalWaiting = waitingQueue.size

            val patch = buildTaskUpdatePatch(items, waitingQueue, snap.getString("status") ?: "active", snap.getBoolean("active") ?: true)
            tx.update(taskRef, patch)
            try { tx.update(offerRef, patch) } catch (_: Exception) {}

            ClaimResult.WaitingList(position = queuePosition, totalWaiting = totalWaiting)
        }.await()
    }

    suspend fun claimAvailableComment(
        taskId: String,
        userId: String,
        claimDurationMs: Long = DEFAULT_CLAIM_DURATION_MS
    ): Result<TaskCommentItem> {
        val res = claimCommentDetailed(taskId, userId, claimDurationMs)
        return res.mapCatching { claimRes ->
            when (claimRes) {
                is ClaimResult.Success -> claimRes.comment
                is ClaimResult.WaitingList -> throw IllegalStateException("No comment available right now (In waiting list position #${claimRes.position})")
            }
        }
    }

    suspend fun claimCommentsUnified(
        taskId: String,
        userId: String,
        count: Int,
        isBulkMode: Boolean = false,
        claimDurationMs: Long = DEFAULT_CLAIM_DURATION_MS
    ): Result<List<TaskCommentItem>> = runCatching {
        val taskRef = firestore.collection("tasks").document(taskId)
        val offerRef = firestore.collection("offers").document(taskId)
        val nowMs = System.currentTimeMillis()
        val expiresMs = if (isBulkMode) 0L else (nowMs + claimDurationMs)

        firestore.runTransaction { tx ->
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

            val durationMins = snap.getLong("durationMinutes") ?: 15L
            val durationMs = if (isBulkMode) 0L else (durationMins * 60_000L)
            val expiresMs = if (isBulkMode) 0L else (nowMs + durationMs)

            val rawItems = parseCommentItemsFromSnap(snap, taskId, nowMs)
            val rawWaitingQueue = parseWaitingQueueFromSnap(snap)

            val (items, waitingQueue, _) = runLazyExpiryAndAutoPass(rawItems, rawWaitingQueue, nowMs, durationMs)

            val variants = buildUserIdVariants(userId)

            // Re-use user's existing active non-expired claims
            val existingClaims = items.filter { item ->
                item.assignedUser in variants &&
                !item.status.equals("submitted", ignoreCase = true) &&
                item.submittedAtMillis == 0L &&
                !item.isAvailableForPool(nowMs)
            }.toMutableList()

            val needed = (count - existingClaims.size).coerceAtLeast(0)

            if (needed > 0) {
                val candidatePool = items.filter { it.isAvailableForPool(nowMs) && it.assignedUser.isBlank() }
                if (candidatePool.isEmpty()) {
                    if (existingClaims.isEmpty()) {
                        throw IllegalStateException("No comments left — All comments for this task have been completed or reserved.")
                    }
                } else {
                    val preferredPool = candidatePool.filter { it.lastTimedOutUser !in variants }
                    val mutablePool = (if (preferredPool.size >= needed) preferredPool else candidatePool).toMutableList()

                    val allocableCount = minOf(needed, mutablePool.size)
                    val statusToSet = if (isBulkMode) "reserved_bulk" else "reserved"
                    val modeToSet = if (isBulkMode) "bulk" else "normal"

                    for (i in 0 until allocableCount) {
                        val pickIndex = (((userId.hashCode().toLong() and 0x7fffffffL) + nowMs + i) % mutablePool.size).toInt()
                        val chosenItem = mutablePool.removeAt(pickIndex)
                        val actualIndex = items.indexOfFirst { it.id == chosenItem.id }
                        if (actualIndex >= 0) {
                            val claimedItem = items[actualIndex].copy(
                                status = statusToSet,
                                assignedUser = userId,
                                assignedMode = modeToSet,
                                claimedAtMillis = nowMs,
                                claimExpiresAtMillis = expiresMs,
                                updatedAtMillis = nowMs
                            )
                            items[actualIndex] = claimedItem
                            existingClaims.add(claimedItem)
                        }
                    }
                    waitingQueue.removeAll { it.userId in variants }
                }
            }

            val patch = buildTaskUpdatePatch(
                items = items,
                waitingQueue = waitingQueue,
                currentStatus = snap.getString("status") ?: "active",
                currentActive = snap.getBoolean("active") ?: true,
                forcePaused = snap.getBoolean("forcePaused") == true || snap.getString("pauseMode")?.equals("force", ignoreCase = true) == true,
                pauseMode = snap.getString("pauseMode").orEmpty(),
                nowMs = nowMs
            )
            tx.update(taskRef, patch)
            try { tx.update(offerRef, patch) } catch (_: Exception) {}

            existingClaims
        }.await()
    }

    suspend fun releaseCommentIfUnsubmitted(
        taskId: String,
        commentId: String,
        userId: String,
        commentText: String = ""
    ): Result<Unit> = runCatching {
        val taskRef = firestore.collection("tasks").document(taskId)
        val offerRef = firestore.collection("offers").document(taskId)
        val nowMs = System.currentTimeMillis()

        firestore.runTransaction { tx ->
            val snap = tx.get(taskRef)
            if (!snap.exists()) return@runTransaction

            val durationMins = snap.getLong("durationMinutes") ?: 15L
            val durationMs = durationMins * 60_000L

            val rawItems = parseCommentItemsFromSnap(snap, taskId, nowMs)
            val rawWaitingQueue = parseWaitingQueueFromSnap(snap)

            val (items, waitingQueue, _) = runLazyExpiryAndAutoPass(rawItems, rawWaitingQueue, nowMs, durationMs)

            val variants = buildUserIdVariants(userId)

            var matchIdx = -1
            if (commentId.isNotBlank()) {
                matchIdx = items.indexOfFirst {
                    it.id == commentId &&
                    it.assignedUser in variants &&
                    !it.status.equals("submitted", ignoreCase = true) &&
                    it.submittedAtMillis == 0L
                }
            }
            if (matchIdx < 0 && commentText.isNotBlank()) {
                matchIdx = items.indexOfLast {
                    it.commentText.trim().equals(commentText.trim(), ignoreCase = true) &&
                    it.assignedUser in variants &&
                    !it.status.equals("submitted", ignoreCase = true) &&
                    it.submittedAtMillis == 0L
                }
            }
            if (matchIdx < 0 && commentId.isBlank() && commentText.isBlank()) {
                matchIdx = items.indexOfFirst {
                    it.assignedUser in variants &&
                    !it.status.equals("submitted", ignoreCase = true) &&
                    it.submittedAtMillis == 0L
                }
            }

            if (matchIdx >= 0) {
                val targetItem = items[matchIdx]
                val expiredUserId = targetItem.assignedUser.ifBlank { userId }
                if (waitingQueue.isNotEmpty()) {
                    val nextUser = waitingQueue.removeAt(0)
                    items[matchIdx] = targetItem.copy(
                        status = "claimed",
                        assignedUser = nextUser.userId,
                        assignedMode = "normal",
                        claimedAtMillis = nowMs,
                        claimExpiresAtMillis = nowMs + durationMs,
                        updatedAtMillis = nowMs
                    )
                } else {
                    items.removeAt(matchIdx)
                    val resetItem = targetItem.copy(
                        status = "available",
                        assignedUser = "",
                        assignedMode = "",
                        claimedAtMillis = 0L,
                        claimExpiresAtMillis = 0L,
                        lastTimedOutUser = expiredUserId,
                        updatedAtMillis = nowMs
                    )
                    items.add(resetItem)
                }
            }

            val patch = buildTaskUpdatePatch(
                items = items,
                waitingQueue = waitingQueue,
                currentStatus = snap.getString("status") ?: "active",
                currentActive = snap.getBoolean("active") ?: true,
                forcePaused = snap.getBoolean("forcePaused") == true || snap.getString("pauseMode")?.equals("force", ignoreCase = true) == true,
                pauseMode = snap.getString("pauseMode").orEmpty(),
                nowMs = nowMs
            )
            tx.update(taskRef, patch)
            try { tx.update(offerRef, patch) } catch (_: Exception) {}
        }.await()
    }

    suspend fun markCommentSubmitted(
        taskId: String,
        commentId: String,
        commentText: String = "",
        userId: String
    ): Result<Unit> = runCatching {
        val taskRef = firestore.collection("tasks").document(taskId)
        val offerRef = firestore.collection("offers").document(taskId)
        val nowMs = System.currentTimeMillis()

        firestore.runTransaction { tx ->
            val snap = tx.get(taskRef)
            if (!snap.exists()) return@runTransaction

            val durationMins = snap.getLong("durationMinutes") ?: 15L
            val durationMs = durationMins * 60_000L

            val rawItems = parseCommentItemsFromSnap(snap, taskId, nowMs)
            val rawWaitingQueue = parseWaitingQueueFromSnap(snap)

            val (items, waitingQueue, _) = runLazyExpiryAndAutoPass(rawItems, rawWaitingQueue, nowMs, durationMs)

            val variants = buildUserIdVariants(userId)

            var matchIdx = -1
            if (commentId.isNotBlank()) {
                matchIdx = items.indexOfFirst { it.id == commentId && !it.status.equals("submitted", ignoreCase = true) }
            }
            if (matchIdx < 0 && commentText.isNotBlank()) {
                matchIdx = items.indexOfFirst {
                    it.commentText.trim().equals(commentText.trim(), ignoreCase = true) &&
                    it.assignedUser in variants &&
                    !it.status.equals("submitted", ignoreCase = true)
                }
            }

            if (matchIdx >= 0) {
                val target = items[matchIdx]
                items[matchIdx] = target.copy(
                    status = "submitted",
                    assignedUser = userId,
                    claimExpiresAtMillis = 0L,
                    submittedAtMillis = nowMs,
                    updatedAtMillis = nowMs
                )
            }

            val patch = buildTaskUpdatePatch(
                items = items,
                waitingQueue = waitingQueue,
                currentStatus = snap.getString("status") ?: "active",
                currentActive = snap.getBoolean("active") ?: true,
                forcePaused = snap.getBoolean("forcePaused") == true || snap.getString("pauseMode")?.equals("force", ignoreCase = true) == true,
                pauseMode = snap.getString("pauseMode").orEmpty(),
                nowMs = nowMs
            )
            tx.update(taskRef, patch)
            try { tx.update(offerRef, patch) } catch (_: Exception) {}
        }.await()
    }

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
        val offerRef = firestore.collection("offers").document(taskId)
        val submissionRef = firestore.collection("submissions").document()
        val nowMs = System.currentTimeMillis()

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

            val durationMins = snap.getLong("durationMinutes") ?: 15L
            val durationMs = durationMins * 60_000L

            val rawItems = parseCommentItemsFromSnap(snap, taskId, nowMs)
            val rawWaitingQueue = parseWaitingQueueFromSnap(snap)

            val (items, waitingQueue, _) = runLazyExpiryAndAutoPass(rawItems, rawWaitingQueue, nowMs, durationMs)

            var targetIdx = items.indexOfFirst { claimedComment.id.isNotBlank() && it.id == claimedComment.id }
            if (targetIdx < 0) {
                targetIdx = items.indexOfFirst { it.commentText.equals(claimedComment.commentText, ignoreCase = true) && it.assignedUser == userId }
            }
            if (targetIdx < 0) {
                throw IllegalStateException("This comment is no longer assigned to you. Please claim a new comment.")
            }

            val target = items[targetIdx]
            if (target.status.equals("submitted", ignoreCase = true) || target.submittedAtMillis > 0L) {
                throw IllegalStateException("This comment was already used. Please claim a new comment.")
            }
            if (target.assignedUser.isNotBlank() && target.assignedUser != userId) {
                throw IllegalStateException("Your 15-minute timer expired and this comment was passed to another user. Please claim a new comment.")
            }
            if (target.isClaimExpired(nowMs)) {
                throw IllegalStateException("Your 15-minute timer expired. Please claim a new comment.")
            }

            items[targetIdx] = target.copy(
                status = "submitted",
                assignedUser = userId,
                submittedAtMillis = nowMs,
                updatedAtMillis = nowMs
            )

            val patch = buildTaskUpdatePatch(
                items = items,
                waitingQueue = waitingQueue,
                currentStatus = snap.getString("status") ?: "active",
                currentActive = snap.getBoolean("active") ?: true,
                forcePaused = snap.getBoolean("forcePaused") == true || snap.getString("pauseMode")?.equals("force", ignoreCase = true) == true,
                pauseMode = snap.getString("pauseMode").orEmpty(),
                nowMs = nowMs
            )

            tx.update(taskRef, patch)
            try { tx.update(offerRef, patch) } catch (_: Exception) {}

            tx.set(submissionRef, submissionData)
        }.await()

        runCatching {
            firestore.collection("users").document(userId).collection("submissions").document(submissionRef.id).set(submissionData).await()
        }

        submissionRef.id
    }
}
