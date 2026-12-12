package com.taskgullak.app.data.model

import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.PropertyName
import com.google.firebase.firestore.ServerTimestamp
import com.taskgullak.app.util.PriceResolver

fun findUserCustomPrice(pricesList: List<Map<String, Any?>>, userUid: String, userEmail: String): Double? {
    if (pricesList.isEmpty()) return null
    val canonUid = userUid.trim().lowercase()
    val canonEmail = userEmail.trim().lowercase()
    for (entry in pricesList) {
        val uid = entry["uid"]?.toString().orEmpty().trim().lowercase()
        val email = entry["email"]?.toString().orEmpty().trim().lowercase()
        val priceVal = (entry["price"] as? Number)?.toDouble() ?: (entry["rewardInr"] as? Number)?.toDouble()
        if (priceVal != null && priceVal > 0.0) {
            if ((canonUid.isNotBlank() && uid == canonUid) || (canonEmail.isNotBlank() && email == canonEmail)) {
                return priceVal
            }
        }
    }
    return null
}

@IgnoreExtraProperties
data class UserProfile(
    val id: String = "",
    val userId: String = "",
    val fullName: String = "",
    val email: String = "",
    val walletBalance: Long = 0L,
    val completedTasksCount: Long = 0L,
    val pendingRewards: Long = 0L,
    val emailVerified: Boolean = false,
    @get:PropertyName("isBanned") @set:PropertyName("isBanned") @field:PropertyName("isBanned")
    var isBanned: Boolean = false,
    val banReason: String = "",
    val avatarId: String = "",
    val bannerId: String = "",
    val username: String = "",
    val bio: String = "",
    val upiId: String = "",
    @get:PropertyName("isDeleted") @set:PropertyName("isDeleted") @field:PropertyName("isDeleted")
    var isDeleted: Boolean = false,
    val accountStatus: String = "active",
    val firstWithdrawalBonusClaimed: Boolean = false,
    val maintenanceLocked: Boolean = false,
    val referralCode: String = "",
    val referredByCode: String = "",
    val referredByUserId: String = "",
    val referralCommissionRatePercent: Long = 5L,
    val referralCommissionEarned: Long = 0L,
    val totalReferralBonusEarned: Long = 0L,
    val totalLifetimeCommissionEarned: Long = 0L,
    val commissionGeneratedForReferrer: Long = 0L,
    val lastCreditedCompletedTasksCount: Long = 0L,
    val lastCompletedTaskReward: Long = 50L,
    val dailyStreakDays: Long = 1L,
    val lastStreakDate: String = "",
    val bulkMode: Boolean = false,
    val bulkStatus: String = "none", // none | pending | approved | active | rejected | banned
    val bulkDeviceCount: Int = 0,
    val bulkApprovedLimit: Int = 0,
    val bulkRewardInr: Double? = null,
    val dailyTasksCompletedCount: Long = 0L,
    val lastTaskCompletedDate: String = "",
    @ServerTimestamp val lastTaskCompletedTimestamp: Timestamp? = null,
    val dismissedNotificationIds: List<String> = emptyList(),
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    val isBulkActive: Boolean
        get() {
            val st = bulkStatus.trim().lowercase()
            if (st in listOf("revoked", "rejected", "banned", "none", "normal", "exit")) return false
            return bulkMode || st == "approved" || st == "active"
        }

    val normalizedBulkStatus: String
        get() = if (isBulkActive) "approved" else bulkStatus.lowercase()

    fun getEffectiveDailyCompletedCount(nowMillis: Long = System.currentTimeMillis()): Long {
        val lastTs = lastTaskCompletedTimestamp?.toDate()?.time ?: 0L
        val twentyFourHoursMs = 24L * 60L * 60L * 1000L
        if (lastTs > 0L && (nowMillis - lastTs) >= twentyFourHoursMs) {
            return 0L
        }
        return dailyTasksCompletedCount.coerceAtLeast(0L)
    }

    fun canCompleteTaskToday(nowMillis: Long = System.currentTimeMillis()): Boolean {
        return getEffectiveDailyCompletedCount(nowMillis) < 5L
    }

    fun getDailyLimitResetRemainingSeconds(nowMillis: Long = System.currentTimeMillis()): Long {
        val lastTs = lastTaskCompletedTimestamp?.toDate()?.time ?: 0L
        if (lastTs <= 0L) return 0L
        val twentyFourHoursMs = 24L * 60L * 60L * 1000L
        val resetAtMs = lastTs + twentyFourHoursMs
        val remainingMs = resetAtMs - nowMillis
        return (remainingMs / 1000L).coerceAtLeast(0L)
    }
}

@IgnoreExtraProperties
data class MaintenanceConfig(
    val id: String = "",
    val enabled: Boolean = false,
    val maintenanceMode: Boolean = false,
    val active: Boolean = false,
    val message: String = "Our team is currently working on system upgrades and improvements to bring you a better experience. Everything will be back to normal shortly.",
    val testerUserIds: List<String> = emptyList(),
    val testerEmails: List<String> = emptyList()
) {
    val isMaintenanceActive: Boolean
        get() = enabled || maintenanceMode || active

    /** Testers added in the Admin Panel (Maintenance > Testers) keep using the normal app while maintenance is ON. */
    fun isTester(uid: String?, email: String?, profileUserId: String? = null): Boolean {
        val mail = email.orEmpty().trim().lowercase()
        // legacy login docs are "user_<full e-mail>"; the old code used only the part before "@",
        // which made john@yahoo.com match a tester john@gmail.com. Always use the FULL e-mail.
        val legacyId = if (mail.contains("@")) "user_$mail" else ""
        val mine = listOf(uid.orEmpty().trim(), profileUserId.orEmpty().trim(), legacyId).filter { it.isNotEmpty() }
        if (mail.isNotEmpty() && testerEmails.any { it.trim().lowercase() == mail }) return true
        return mine.any { id -> testerUserIds.any { it.trim().equals(id, ignoreCase = true) } }
    }
}

@IgnoreExtraProperties
data class ReferralCommissionEvent(
    val id: String = "",
    val referrerUserId: String = "",
    val referrerCode: String = "",
    val referredUserId: String = "",
    val referredUserName: String = "",
    val referredUserEmail: String = "",
    val completedTasksCountSnapshot: Long = 1L,
    val taskRewardAmount: Long = 50L,
    val commissionPercent: Long = 5L,
    val commissionAmount: Long = 1L,
    val taskTitle: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null
)

data class AiTaskVerificationResult(
    val completionPercentage: Int,
    val matchedTaskName: String,
    val status: String, // "approved" or "rejected"
    val originalRewardInr: Long,
    val creditedRewardInr: Long,
    val aiVerdict: String, // "ABOVE_95_FULL_100", "90_PERCENT_40_CREDIT", "85_PERCENT_15_CREDIT", "80_PERCENT_10_CREDIT", "BELOW_80_REJECTED"
    val adminNote: String,
    val aiSummary: String
)

@IgnoreExtraProperties
data class TaskSubmission(
    val id: String = "",
    val userId: String = "",
    val userName: String = "",
    val userEmail: String = "",
    val taskId: String = "",
    val taskTitle: String = "",
    val category: String = "",
    val rewardAmount: Long = 0L,
    val originalRewardAmount: Long = 0L,
    val proofText: String = "",
    val screenshotBase64: String = "",
    val referenceScreenshotUrl: String = "",
    val status: String = "pending",
    val adminNote: String = "",
    val aiVerified: Boolean = false,
    val aiCompletionPercent: Long = 0L,
    val aiVerdict: String = "",
    val aiSummary: String = "",
    val matchedTaskName: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@IgnoreExtraProperties
data class AdminTask(
    val id: String = "",
    val title: String = "",
    val subtitle: String = "Install App and Rate",
    val category: String = "Task",
    val rewardInr: Long = 5L,
    val price: Long = 0L,
    val reward: Long = 0L,
    val durationMinutes: Long = 15L,
    val timeLimit: Long = 0L,
    val instructions: List<String> = emptyList(),
    val proofRequirement: String = "Upload a clear screenshot showing the completed task as proof.",
    val active: Boolean = true,
    val appName: String = "",
    val iconUrl: String = "",
    val logoUrl: String = "",
    val appIcon: String = "",
    val imageUrl: String = "",
    val storeUrl: String = "",
    val appLink: String = "",
    val link: String = "",
    val referenceScreenshotUrl: String = "",
    val sampleScreenshotUrl: String = "",
    val exampleScreenshotUrl: String = "",
    val sampleProofUrl: String = "",
    val referenceImage: String = "",
    val referenceScreenshotBase64: String = "",
    val exampleScreenshotBase64: String = "",
    val rating: String = "4.5",
    val ratingCountLabel: String = "12.8K",
    val installsLabel: String = "10K+ Installs",
    val targetCount: Long = 100L,
    val completedCount: Long = 0L,
    val assignedComment: String = "",
    val comment: String = "",
    val downloads: String = "",
    val appId: String = "",
    val blockedUserIds: List<String> = emptyList(),
    val waitingUserIds: List<String> = emptyList(),
    val waitingQueue: List<Map<String, Any?>> = emptyList(),
    val commentItems: List<Map<String, Any?>> = emptyList(),
    val noCommentsLeft: Boolean = false,
    val commentsList: List<String> = emptyList(),
    @get:PropertyName("comments")
    val comments: List<String> = emptyList(),
    @get:PropertyName("isBulk") @set:PropertyName("isBulk")
    var isBulk: Boolean = false,
    @get:PropertyName("modeType") @set:PropertyName("modeType")
    var modeType: String = "NORMAL", // NORMAL, BULK, BOTH
    @get:PropertyName("mode_type") @set:PropertyName("mode_type")
    var mode_type: String? = null,
    @get:PropertyName("bulkMinQuantity") @set:PropertyName("bulkMinQuantity")
    var bulkMinQuantity: Int = 1,
    @get:PropertyName("bulk_min_quantity") @set:PropertyName("bulk_min_quantity")
    var bulk_min_quantity: Int? = null,
    @get:PropertyName("bulkMaxQuantity") @set:PropertyName("bulkMaxQuantity")
    var bulkMaxQuantity: Int = 5,
    @get:PropertyName("bulk_max_quantity") @set:PropertyName("bulk_max_quantity")
    var bulk_max_quantity: Int? = null,
    val totalQuantity: Int = 50,
    val usedQuantity: Int = 0,
    val remainingQuantity: Int = 50,
    val status: String = "active", // active, paused, archived, exhausted
    val timerEnabled: Boolean = true,
    @get:PropertyName("forcePaused") @set:PropertyName("forcePaused")
    var forcePaused: Boolean = false,
    @get:PropertyName("pauseMode") @set:PropertyName("pauseMode")
    var pauseMode: String = "",
    val isTestMode: Boolean = false,
    val isBulkTestMode: Boolean = false,
    val isBothTestMode: Boolean = false,
    val bulkRestricted: Boolean = false,
    val bulkWorkerIds: List<String> = emptyList(),
    // TEST MODE: only these Gmail addresses / user IDs (added in the Admin Panel) may see a test task
    val testerEmails: List<String> = emptyList(),
    val testerUserIds: List<String> = emptyList(),
    val bulkRewardInr: Double? = null,
    val bulkWorkerPrices: List<Map<String, Any?>> = emptyList(),
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    /** Test tasks are visible ONLY to the testers chosen in the Admin Panel. Normal tasks are visible to everybody. */
    fun canBeSeenBy(email: String?, uid: String?): Boolean =
        isTestTaskAllowedFor(isTestMode || isBulkTestMode, testerEmails, testerUserIds, email, uid)

    fun toAvailableTask(isBulkUser: Boolean = false, userUid: String = "", userEmail: String = ""): AvailableTask {
        val baseReward = when {
            rewardInr > 0L -> rewardInr.toInt()
            price > 0L -> price.toInt()
            reward > 0L -> reward.toInt()
            else -> 5
        }
        val customPrice = findUserCustomPrice(bulkWorkerPrices, userUid, userEmail)
        val effectiveReward = PriceResolver.resolve(
            isBulkUser = isBulkUser,
            taskRewardInr = baseReward.toDouble(),
            taskBulkRewardInr = bulkRewardInr,
            userBulkRewardInr = customPrice
        ).toInt().coerceAtLeast(1)
        val effectiveDuration = when {
            durationMinutes > 0L -> durationMinutes.toInt()
            timeLimit > 0L -> timeLimit.toInt()
            else -> 15
        }
        val resolvedAppName = appName.ifBlank { title.ifBlank { "App Name" } }
        val resolvedStoreUrl = storeUrl.ifBlank { appLink.ifBlank { link } }

        var extractedPfp = ""
        var extractedExampleProof = ""
        val cleanInstructions = mutableListOf<String>()

        val rawInstructions = if (instructions.isNotEmpty()) instructions else listOf(
            "Install the app",
            "Open and use for a few minutes",
            "Give 5 Star Rating & post the assigned comment",
            "Take a Screenshot of the completed task"
        )

        rawInstructions.forEach { line ->
            val trimmed = line.trim()
            when {
                trimmed.startsWith("[TASK_PFP]:") -> {
                    extractedPfp = trimmed.removePrefix("[TASK_PFP]:").trim()
                }
                trimmed.contains("[TASK_PFP]:") -> {
                    val pfpPart = trimmed.substringAfter("[TASK_PFP]:").trim()
                    extractedPfp = pfpPart
                    val textBefore = trimmed.substringBefore("[TASK_PFP]:").trim()
                    if (textBefore.isNotBlank()) cleanInstructions.add(textBefore)
                }
                trimmed.startsWith("[EXAMPLE_PROOF]:") -> {
                    extractedExampleProof = trimmed.removePrefix("[EXAMPLE_PROOF]:").trim()
                }
                trimmed.startsWith("[SAMPLE_PROOF]:") -> {
                    extractedExampleProof = trimmed.removePrefix("[SAMPLE_PROOF]:").trim()
                }
                trimmed.startsWith("[EXAMPLE]:") -> {
                    extractedExampleProof = trimmed.removePrefix("[EXAMPLE]:").trim()
                }
                else -> {
                    cleanInstructions.add(line)
                }
            }
        }

        val resolvedIconUrl = sanitizeIconUrl(
            iconUrl
                .ifBlank { extractedPfp }
                .ifBlank { logoUrl }
                .ifBlank { appIcon }
                .ifBlank { imageUrl }
                .ifBlank { deriveIconUrlFromLink(resolvedStoreUrl) }
        )

        val resolvedReferenceScreenshot = referenceScreenshotUrl
            .ifBlank { extractedExampleProof }
            .ifBlank { sampleScreenshotUrl }
            .ifBlank { exampleScreenshotUrl }
            .ifBlank { sampleProofUrl }
            .ifBlank { referenceImage }
            .ifBlank { referenceScreenshotBase64 }
            .ifBlank { exampleScreenshotBase64 }

        val resolvedComments = comments
            .ifEmpty { commentsList }
        val resolvedComment = assignedComment
            .ifBlank { comment }
            .ifBlank { resolvedComments.firstOrNull().orEmpty() }

        val resolvedDownloads = downloads.ifBlank { installsLabel }.ifBlank { "10K+ Installs" }
        val formattedInstalls = resolvedDownloads
            .replace("Downloads", "Installs", ignoreCase = true)
            .let { if (it.contains("Installs", ignoreCase = true)) it else "$it Installs" }

        val effectiveModeType = when {
            modeType.uppercase().contains("BOTH") -> "BOTH"
            modeType.uppercase().contains("BULK") -> "BULK"
            else -> "NORMAL"
        }
        val isBulkFlag = (effectiveModeType == "BULK")
        val effectiveBulkMin = (bulk_min_quantity ?: bulkMinQuantity).coerceAtLeast(1)
        val effectiveBulkMax = (bulk_max_quantity ?: bulkMaxQuantity).coerceAtLeast(effectiveBulkMin)

        val parsedCommentItems = commentItems.mapNotNull { item ->
            val map = item as? Map<*, *> ?: return@mapNotNull null
            TaskCommentItem(
                id = map["id"]?.toString().orEmpty(),
                appTitle = map["appTitle"]?.toString().orEmpty().ifBlank { resolvedAppName },
                appId = map["appId"]?.toString().orEmpty().ifBlank { appId },
                taskId = id,
                commentText = map["commentText"]?.toString().orEmpty(),
                language = map["language"]?.toString().orEmpty().ifBlank { "English" },
                status = map["status"]?.toString().orEmpty().ifBlank { "available" },
                assignedUser = map["assignedUser"]?.toString().orEmpty(),
                assignedMode = map["assignedMode"]?.toString().orEmpty(),
                claimedAtMillis = (map["claimedAtMillis"] as? Number)?.toLong() ?: 0L,
                claimExpiresAtMillis = (map["claimExpiresAtMillis"] as? Number)?.toLong() ?: 0L,
                submittedAtMillis = (map["submittedAtMillis"] as? Number)?.toLong() ?: 0L,
                updatedAtMillis = (map["updatedAtMillis"] as? Number)?.toLong() ?: 0L,
                lastTimedOutUser = map["lastTimedOutUser"]?.toString().orEmpty()
            )
        }
        val nowMs = System.currentTimeMillis()
        val totalComments = parsedCommentItems.size.coerceAtLeast(resolvedComments.size)
        val availableComments = if (parsedCommentItems.isNotEmpty()) {
            parsedCommentItems.count { it.isAvailableForPool(nowMs) }
        } else {
            resolvedComments.size
        }

        val hasItems = parsedCommentItems.isNotEmpty()
        val occupiedCommentsFromItems = (totalComments - availableComments).coerceAtLeast(0)
        val effectiveUsedQty = if (hasItems) occupiedCommentsFromItems else usedQuantity.coerceAtLeast(0)
        val effectiveRemQty = if (hasItems) availableComments else remainingQuantity.coerceAtLeast(0)

        val submittedCommentsFromItems = parsedCommentItems.count { item ->
            val st = item.status.lowercase()
            st in listOf("submitted", "pending", "in_review", "under_review", "approved", "verified", "completed") || item.submittedAtMillis > 0L
        }
        val realCompletedCount = if (hasItems) effectiveUsedQty else maxOf(completedCount.toInt(), submittedCommentsFromItems)

        val parsedWaitingQueue = waitingQueue.mapNotNull { map ->
            val uId = map["userId"]?.toString().orEmpty()
            if (uId.isBlank()) return@mapNotNull null
            WaitingQueueEntry(
                userId = uId,
                joinedAtMillis = (map["joinedAtMillis"] as? Number)?.toLong() ?: 0L
            )
        }
        val effectiveWaitingQueue = if (parsedWaitingQueue.isNotEmpty()) {
            parsedWaitingQueue
        } else {
            waitingUserIds.map { uId -> WaitingQueueEntry(userId = uId, joinedAtMillis = 0L) }
        }

        val effectiveTimerEnabled = if (isBulkUser || isBulkFlag || isBulkTestMode) false else timerEnabled

        return AvailableTask(
            id = id.ifBlank { "task_${resolvedAppName.lowercase().replace(Regex("[^a-z0-9]+"), "_")}" },
            title = title.ifBlank { resolvedAppName },
            subtitle = subtitle.ifBlank { "Install App and Rate" },
            category = category.ifBlank { "Task" },
            rewardInr = effectiveReward.coerceAtLeast(1),
            durationMinutes = effectiveDuration.coerceAtLeast(1),
            instructions = cleanInstructions,
            proofRequirement = proofRequirement
                .replace("admin panel", "verification team", ignoreCase = true)
                .replace("within the timer", "after completing the steps", ignoreCase = true)
                .ifBlank {
                    "Upload a clear screenshot showing the completed task as proof."
                },
            appName = resolvedAppName,
            iconUrl = resolvedIconUrl,
            storeUrl = resolvedStoreUrl,
            referenceScreenshotUrl = resolvedReferenceScreenshot,
            rating = (rating.toDoubleOrNull() ?: 4.5).let { if (it > 0.0) it else 4.5 },
            ratingCountLabel = ratingCountLabel.ifBlank { "12.8K" },
            installsLabel = formattedInstalls,
            targetCount = targetCount.toInt().coerceAtLeast(1),
            completedCount = realCompletedCount,
            assignedComment = resolvedComment,
            commentsList = resolvedComments,
            isBulk = isBulkFlag,
            modeType = effectiveModeType,
            bulkMinQuantity = effectiveBulkMin,
            bulkMaxQuantity = effectiveBulkMax,
            totalQuantity = totalQuantity.coerceAtLeast(1),
            usedQuantity = effectiveUsedQty,
            remainingQuantity = effectiveRemQty,
            status = status.ifBlank { "active" },
            timerEnabled = effectiveTimerEnabled,
            totalCommentsCount = totalComments,
            availableCommentsCount = availableComments,
            blockedUserIds = blockedUserIds,
            waitingUserIds = waitingUserIds,
            waitingQueue = effectiveWaitingQueue,
            commentItems = parsedCommentItems,
            noCommentsLeft = parsedCommentItems.isAllSubmitted(),
            forcePaused = forcePaused || pauseMode.equals("force", ignoreCase = true),
            pauseMode = pauseMode.ifBlank { if (forcePaused) "force" else "" },
            isTestMode = isTestMode || isBulkTestMode || isBothTestMode,
            isBulkTestMode = isBulkTestMode,
            isBothTestMode = isBothTestMode,
            bulkRestricted = bulkRestricted,
            bulkWorkerIds = bulkWorkerIds,
            testerEmails = testerEmails,
            testerUserIds = testerUserIds
        )
    }

    companion object {
        fun sanitizeIconUrl(url: String): String {
            val trimmed = url.trim()
            if (trimmed.contains("s2/favicons?domain=play.google", ignoreCase = true) ||
                trimmed.contains("s2/favicons?domain=google.com", ignoreCase = true)
            ) {
                return ""
            }
            return trimmed
        }

        fun deriveIconUrlFromLink(rawUrl: String): String {
            val trimmed = rawUrl.trim()
            if (trimmed.isBlank()) return ""
            // If it's already a direct image link, return it directly
            if (trimmed.endsWith(".png", ignoreCase = true) ||
                trimmed.endsWith(".jpg", ignoreCase = true) ||
                trimmed.endsWith(".jpeg", ignoreCase = true) ||
                trimmed.endsWith(".webp", ignoreCase = true) ||
                trimmed.contains("googleusercontent.com", ignoreCase = true) ||
                trimmed.contains("imgur.com", ignoreCase = true)
            ) {
                return trimmed
            }
            // Do NOT return play.google.com favicon as it is the generic Play Store triangular logo!
            return try {
                val uri = java.net.URI(if (trimmed.startsWith("http")) trimmed else "https://$trimmed")
                val host = uri.host?.lowercase().orEmpty()
                if (host.isBlank() || host.contains("play.google") || host.contains("google.com")) {
                    ""
                } else {
                    "https://www.google.com/s2/favicons?domain=$host&sz=128"
                }
            } catch (_: Exception) {
                ""
            }
        }
    }
}

/** Reads the admin-panel timer fields of a broadcast / notification document. */
fun parseBroadcastDurationMinutes(data: Map<String, Any?>): Long =
    (data["durationMinutes"] as? Number)?.toLong() ?: 0L

fun parseBroadcastExpiresAtMillis(data: Map<String, Any?>): Long =
    (data["expiresAtMillis"] as? Number)?.toLong()
        ?: (data["expiresAt"] as? Timestamp)?.toDate()?.time
        ?: 0L

@IgnoreExtraProperties
data class BroadcastNotification(
    val id: String = "",
    val title: String = "",
    val message: String = "",
    val type: String = "broadcast",
    val targetUserId: String = "all",
    val targetMode: String = "",
    val blockedUserIds: List<String> = emptyList(),
    val excludedUserIds: List<String> = emptyList(),
    val allowedUserIds: List<String> = emptyList(),
    val testerUserIds: List<String> = emptyList(),
    val testerEmails: List<String> = emptyList(),
    val testerOnly: Boolean = false,
    val excludeBulkUsers: Boolean = false,
    val excludeNormalUsers: Boolean = false,
    val isBulkNotification: Boolean = false,
    val taskId: String = "",
    val active: Boolean = true,
    val durationMinutes: Long = 0L,
    val expiresAtMillis: Long = 0L,
    @ServerTimestamp val createdAt: Timestamp? = null,
    /** true = Test-Mode / selected-tester notice. */
    val testNotice: Boolean = false
) {
    /** Admin timer: the notification stays visible only until its expiry; no timer = stays until the admin deletes it. */
    fun isExpired(nowMillis: Long = System.currentTimeMillis()): Boolean {
        if (expiresAtMillis > 0L) return nowMillis >= expiresAtMillis
        if (durationMinutes <= 0L) return false
        val createdMs = createdAt?.toDate()?.time ?: 0L
        if (createdMs <= 0L) return false
        return nowMillis >= (createdMs + (durationMinutes * 60 * 1000L))
    }
}

@IgnoreExtraProperties
data class WalletTransaction(
    val id: String = "",
    val userId: String = "",
    val amount: Long = 0L,
    val type: String = "admin_credit", // admin_credit, admin_deduct, task_reward, withdrawal, referral_commission
    val note: String = "",
    val status: String = "completed", // pending, approved, processing, paid, completed, rejected
    val payoutMethod: String = "",
    val upiId: String = "",
    val utrNumber: String = "",
    val withdrawalId: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

data class AvailableTask(
    val id: String,
    val title: String,
    val subtitle: String,
    val category: String,
    val rewardInr: Int,
    val durationMinutes: Int,
    val instructions: List<String>,
    val proofRequirement: String,
    val appName: String = "",
    val iconUrl: String = "",
    val storeUrl: String = "",
    val referenceScreenshotUrl: String = "",
    val rating: Double = 4.5,
    val ratingCountLabel: String = "12.8K",
    val installsLabel: String = "10K+ Installs",
    val targetCount: Int = 100,
    val completedCount: Int = 0,
    val assignedComment: String = "Great app! Very easy to use and helpful features. Highly recommended! 👍",
    val commentsList: List<String> = emptyList(),
    val isBulk: Boolean = false,
    val modeType: String = "NORMAL",
    val bulkMinQuantity: Int = 1,
    val bulkMaxQuantity: Int = 5,
    val totalQuantity: Int = 50,
    val usedQuantity: Int = 0,
    val remainingQuantity: Int = 50,
    val status: String = "active",
    val timerEnabled: Boolean = true,
    val totalCommentsCount: Int = 0,
    val availableCommentsCount: Int = 0,
    val blockedUserIds: List<String> = emptyList(),
    val waitingUserIds: List<String> = emptyList(),
    val waitingQueue: List<WaitingQueueEntry> = emptyList(),
    val commentItems: List<TaskCommentItem> = emptyList(),
    val noCommentsLeft: Boolean = false,
    val reservedBulkCount: Int = 0,
    val submittedBulkCount: Int = 0,
    val forcePaused: Boolean = false,
    val pauseMode: String = "",
    val isTestMode: Boolean = false,
    val isBulkTestMode: Boolean = false,
    val isBothTestMode: Boolean = false,
    val bulkRestricted: Boolean = false,
    val bulkWorkerIds: List<String> = emptyList(),
    val testerEmails: List<String> = emptyList(),
    val testerUserIds: List<String> = emptyList()
) {
    /** Test tasks are visible ONLY to the testers chosen in the Admin Panel. Normal tasks are visible to everybody. */
    fun canBeSeenBy(email: String?, uid: String?): Boolean =
        isTestTaskAllowedFor(isTestMode, testerEmails, testerUserIds, email, uid)
}

val DEFAULT_AVAILABLE_TASKS = emptyList<AvailableTask>()

@IgnoreExtraProperties
data class SupportTicket(
    val id: String = "",
    val ticketId: String = "",
    val userId: String = "",
    val userName: String = "",
    val userEmail: String = "",
    val walletIdCode: String = "",
    val message: String = "",
    val status: String = "open", // open, replied, closed
    val teamReply: String = "",
    val adminReply: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    val displayReply: String
        get() = teamReply.ifBlank { adminReply }
}

@IgnoreExtraProperties
data class SupportBotMessage(
    val id: String = "",
    val userId: String = "",
    val sender: String = "bot", // "user", "bot", "admin"
    val text: String = "",
    val actionType: String = "", // "none", "confirm_remove_referral", "confirm_toggle_notifications", "confirm_raise_ticket"
    val actionData: String = "",
    val actionExecuted: Boolean = false,
    @ServerTimestamp val createdAt: Timestamp? = null
)

@IgnoreExtraProperties
data class BulkModRequest(
    val id: String = "",
    val userId: String = "",
    val userName: String = "",
    val userEmail: String = "",
    val reason: String = "",
    val deviceCount: Int = 1,
    val approvedLimit: Int = 1,
    val status: String = "pending", // pending, approved, rejected, banned
    val adminNote: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@IgnoreExtraProperties
data class BulkCommentAllocation(
    val id: String = "",
    val userId: String = "",
    val offerId: String = "",
    val commentId: String = "",
    val commentText: String = "",
    val deviceIndex: Int = 1,
    val status: String = "taken", // taken, submitted, returned
    @ServerTimestamp val takenAt: Timestamp? = null,
    @ServerTimestamp val returnedAt: Timestamp? = null
)

@IgnoreExtraProperties
data class WaitingQueueEntry(
    val userId: String = "",
    val joinedAtMillis: Long = 0L
) {
    fun toFirestoreMap(): Map<String, Any> = mapOf(
        "userId" to userId,
        "joinedAtMillis" to joinedAtMillis
    )
}

sealed class ClaimResult {
    data class Success(val comment: TaskCommentItem, val remainingMillis: Long) : ClaimResult()
    data class WaitingList(val position: Int, val totalWaiting: Int) : ClaimResult()
}

fun buildUserIdVariants(userId: String, email: String = ""): Set<String> {
    val uid = userId.trim()
    val mail = email.trim().lowercase()
    val shortSlug = if (mail.contains("@")) mail.substringBefore("@").replace(".", "_") else ""
    val fullSlug = if (mail.isNotBlank()) mail.replace(Regex("[^a-z0-9]"), "_") else ""
    return setOf(
        uid,
        uid.lowercase(),
        if (uid.isNotBlank()) "user_$uid" else "",
        if (uid.isNotBlank()) "user_${uid.lowercase()}" else "",
        mail,
        shortSlug,
        if (shortSlug.isNotBlank()) "user_$shortSlug" else "",
        fullSlug,
        if (fullSlug.isNotBlank()) "user_$fullSlug" else ""
    ).filter { it.isNotBlank() }.toSet()
}

@IgnoreExtraProperties
data class TaskCommentItem(
    val id: String = "",
    val appTitle: String = "",
    val appId: String = "",
    val taskId: String = "",
    val commentText: String = "",
    val language: String = "English",
    val status: String = "available", // "available", "reserved_bulk", "claimed", "submitted"
    val assignedUser: String = "",
    val assignedMode: String = "",   // "bulk" or "normal"
    val claimedAtMillis: Long = 0L,
    val claimExpiresAtMillis: Long = 0L,
    val submittedAtMillis: Long = 0L,
    val updatedAtMillis: Long = 0L,
    val lastTimedOutUser: String = ""
) {
    fun isClaimExpired(nowMillis: Long = System.currentTimeMillis(), defaultDurationMs: Long = 15 * 60 * 1000L): Boolean {
        val st = status.lowercase()
        if (st == "submitted" || submittedAtMillis > 0L) return false
        val isClaimedOrReserved = st in listOf("claimed", "reserved", "assigned", "reserved_bulk", "taken")
        if (!isClaimedOrReserved) return false
        val expiry = if (claimExpiresAtMillis > 0L) {
            claimExpiresAtMillis
        } else if (claimedAtMillis > 0L) {
            claimedAtMillis + defaultDurationMs
        } else {
            0L
        }
        return expiry > 0L && nowMillis >= expiry
    }

    fun isAvailableForPool(nowMs: Long = System.currentTimeMillis()): Boolean {
        val st = status.lowercase()
        if (st == "submitted" || submittedAtMillis > 0L) return false
        if (st == "available") return true
        return isClaimExpired(nowMs)
    }

    fun isClaimedByUser(userId: String, userEmail: String = "", nowMillis: Long = System.currentTimeMillis()): Boolean {
        if (userId.isBlank() && userEmail.isBlank()) return false
        val variants = buildUserIdVariants(userId, userEmail)
        if (assignedUser.isBlank() || assignedUser !in variants) return false
        val st = status.lowercase()
        if (st == "submitted" || st == "reserved_bulk" || st == "taken" || submittedAtMillis > 0L) return false
        val isClaimed = st == "claimed" || st == "reserved" || st == "assigned"
        return isClaimed && !isClaimExpired(nowMillis)
    }

    fun isReservedForBulkUser(userId: String, userEmail: String = ""): Boolean {
        if (userId.isBlank() && userEmail.isBlank()) return false
        val variants = buildUserIdVariants(userId, userEmail)
        if (assignedUser.isBlank() || assignedUser !in variants) return false
        val st = status.lowercase()
        val mode = assignedMode.lowercase()
        if (st == "submitted" || submittedAtMillis > 0L) return false
        return st == "reserved_bulk" || st == "taken" || mode == "bulk"
    }

    fun toFirestoreMap(): Map<String, Any> = mapOf(
        "id" to id,
        "appTitle" to appTitle,
        "appId" to appId,
        "taskId" to taskId,
        "commentText" to commentText,
        "language" to language,
        "status" to status,
        "assignedUser" to assignedUser,
        "assignedMode" to assignedMode,
        "claimedAtMillis" to claimedAtMillis,
        "claimExpiresAtMillis" to claimExpiresAtMillis,
        "submittedAtMillis" to submittedAtMillis,
        "updatedAtMillis" to updatedAtMillis,
        "lastTimedOutUser" to lastTimedOutUser
    )
}

/**
 * TEST MODE flags written by the Admin Panel on a task document (tasks/{id}):
 *   testerOnly / isNormalTest / isBulkTest / isTestMode ..., testerEmails (Gmail list), testerUserIds.
 */
data class TaskTestAccess(
    val isTestMode: Boolean = false,
    val isBulkTestMode: Boolean = false,
    val testerEmails: List<String> = emptyList(),
    val testerUserIds: List<String> = emptyList()
)

fun parseTaskTestAccess(data: Map<String, Any?>): TaskTestAccess {
    val bulkTest = (data["isBulkTestMode"] as? Boolean) == true ||
        (data["bulkTestMode"] as? Boolean) == true ||
        (data["isBulkTest"] as? Boolean) == true ||
        (data["adminIsBulkTest"] as? Boolean) == true
    val normalTest = (data["isNormalTest"] as? Boolean) == true ||
        (data["adminIsNormalTest"] as? Boolean) == true
    val bothTest = (data["isBothTest"] as? Boolean) == true ||
        (data["adminIsBothTest"] as? Boolean) == true
    val testerOnly = (data["testerOnly"] as? Boolean) == true ||
        (data["adminTesterOnly"] as? Boolean) == true
    val explicit = (data["isTestMode"] as? Boolean) == true ||
        (data["testMode"] as? Boolean) == true ||
        (data["isTest"] as? Boolean) == true
    val testerType = (data["testerType"] as? String).orEmpty().trim().lowercase()
    val isTest = bulkTest || normalTest || bothTest || testerOnly || explicit || testerType == "normal" || testerType == "bulk" || testerType == "both"

    val emailsFromDoc = (
        (data["testerEmails"] as? List<*>) ?:
        (data["testEmails"] as? List<*>) ?:
        (data["allowedEmails"] as? List<*>)
    )?.mapNotNull { it?.toString()?.trim()?.lowercase()?.takeIf { s -> s.isNotEmpty() } }?.distinct().orEmpty()

    val idsFromDoc = (
        (data["testerUserIds"] as? List<*>) ?:
        (data["allowedUserIds"] as? List<*>)
    )?.mapNotNull { it?.toString()?.trim()?.takeIf { s -> s.isNotEmpty() } }?.distinct().orEmpty()

    return TaskTestAccess(
        isTestMode = isTest,
        isBulkTestMode = bulkTest,
        testerEmails = emailsFromDoc,
        testerUserIds = idsFromDoc
    )
}

/**
 * A task that is NOT in test mode is allowed for everybody.
 * A task in test mode is allowed ONLY if the user's Gmail (or user id) is in the tester list of that task.
 * Empty tester list = nobody sees it. No hard-coded emails: only the Gmails added in the Admin Panel count.
 */
fun isTestTaskAllowedFor(
    isTestMode: Boolean,
    testerEmails: List<String>,
    testerUserIds: List<String>,
    email: String?,
    uid: String?
): Boolean {
    if (!isTestMode) return true
    val rawMail = email.orEmpty().trim().lowercase()
    val normalizedMail = if (rawMail.endsWith("@googlemail.com")) {
        rawMail.replace("@googlemail.com", "@gmail.com")
    } else rawMail
    val canonicalMail = if (normalizedMail.endsWith("@gmail.com")) {
        val username = normalizedMail.substringBefore("@").replace(".", "")
        "$username@gmail.com"
    } else normalizedMail

    val idVariants = buildUserIdVariants(uid.orEmpty().trim(), rawMail).map { it.lowercase() }

    val normalizedTesterEmails = testerEmails.map { m ->
        val clean = m.trim().lowercase()
        val norm = if (clean.endsWith("@googlemail.com")) clean.replace("@googlemail.com", "@gmail.com") else clean
        if (norm.endsWith("@gmail.com")) {
            val user = norm.substringBefore("@").replace(".", "")
            "$user@gmail.com"
        } else norm
    }
    val normalizedTesterIds = testerUserIds.map { it.trim().lowercase() }

    val emailMatch = rawMail.isNotBlank() && (
        rawMail in normalizedTesterEmails ||
        normalizedMail in normalizedTesterEmails ||
        canonicalMail in normalizedTesterEmails
    )
    val idMatch = idVariants.any { it in normalizedTesterIds }

    return emailMatch || idMatch
}

fun List<TaskCommentItem>.getActiveClaimsForUser(
    userId: String,
    userEmail: String = "",
    nowMs: Long = System.currentTimeMillis()
): List<TaskCommentItem> {
    if (userId.isBlank() && userEmail.isBlank()) return emptyList()
    val variants = buildUserIdVariants(userId, userEmail)
    return filter { item ->
        item.assignedUser in variants && !item.isAvailableForPool(nowMs) && !item.status.equals("submitted", ignoreCase = true) && item.submittedAtMillis == 0L
    }
}

/**
 * Returns true if any item has status == "available" OR (status == "claimed" && assignedMode != "bulk" && claimExpiresAtMillis > nowMs).
 */
fun List<TaskCommentItem>.hasAvailableOrNormalTimerRunning(nowMs: Long = System.currentTimeMillis()): Boolean {
    if (isEmpty()) return false
    return any { item ->
        val st = item.status.lowercase()
        st == "available" || (st == "claimed" && !item.assignedMode.equals("bulk", ignoreCase = true) && item.claimExpiresAtMillis > nowMs)
    }
}

/**
 * Returns true when isNotEmpty() and every item has status == "submitted" || status == "reserved_bulk"
 * (meaning 0 "available" comments in pool AND 0 Normal user 15m timers running).
 */
fun List<TaskCommentItem>.isAllReservedBulkOrSubmitted(): Boolean {
    if (isEmpty()) return false
    return all { item ->
        val st = item.status.lowercase()
        st == "submitted" || st == "reserved_bulk" || st == "taken" || item.submittedAtMillis > 0L
    }
}

/**
 * Returns true when every item in commentItems has status "submitted" OR "reserved_bulk",
 * meaning there are 0 "available" comments and 0 Normal "claimed" timers that could ever expire.
 */
fun List<TaskCommentItem>.isPoolPermanentlyExhausted(): Boolean {
    return isAllSubmitted()
}

/**
 * Returns true when every item in commentItems has status "submitted".
 */
fun List<TaskCommentItem>.isAllSubmitted(): Boolean {
    if (isEmpty()) return false
    return all { item ->
        val st = item.status.lowercase()
        st == "submitted" || item.submittedAtMillis > 0L
    }
}

/**
 * Picks up to `count` FREE comments. One comment = one user, for Normal AND Bulk users:
 *  - never a comment that is reserved / taken / submitted,
 *  - never a text that is already reserved / taken / submitted by someone (same text twice in the pool),
 *  - never two identical texts in one pick.
 */
fun pickFreeCommentIndices(items: List<TaskCommentItem>, nowMillis: Long, count: Int): List<Int> {
    if (count <= 0) return emptyList()
    val blocked = HashSet<String>()
    for (item in items) {
        if (!item.isAvailableForPool(nowMillis) && item.commentText.isNotBlank()) blocked.add(item.commentText.trim().lowercase())
    }
    val picked = mutableListOf<Int>()
    for (i in items.indices) {
        if (picked.size >= count) break
        val item = items[i]
        if (!item.isAvailableForPool(nowMillis)) continue
        val key = item.commentText.trim().lowercase()
        if (key.isBlank() || blocked.contains(key)) continue
        blocked.add(key)
        picked.add(i)
    }
    return picked
}

@IgnoreExtraProperties
data class BulkTaskAppeal(
    val id: String = "",
    val userId: String = "",
    val userName: String = "",
    val userEmail: String = "",
    val taskId: String = "",
    val taskTitle: String = "",
    val requestType: String = "price_increase", // price_increase, increase_limit, decrease_limit, exit_bulk_mode
    val requestedDeviceCount: Int = 1,
    val requestedRewardInr: Long = 0L,
    val reason: String = "",
    val status: String = "pending", // pending, approved, rejected
    val adminNote: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@IgnoreExtraProperties
data class UserOfferTask(
    val id: String = "",
    val appId: String = "",
    val title: String = "",
    val storeUrl: String = "",
    val iconUrl: String = "",
    val referenceScreenshotUrl: String = "",
    val rewardInr: Int = 0,
    val durationMinutes: Int = 15,
    val appRating: String = "",     // Only shown when non-blank (real fetched value)
    val appDownloads: String = "",  // Only shown when non-blank (real fetched value)
    val instructions: List<String> = emptyList(),
    val active: Boolean = true,
    val blockedUserIds: List<String> = emptyList(),
    val commentItems: List<TaskCommentItem> = emptyList(),
    @get:PropertyName("modeType") @set:PropertyName("modeType")
    var modeType: String = "NORMAL", // NORMAL, BULK, BOTH
    @get:PropertyName("mode_type") @set:PropertyName("mode_type")
    var mode_type: String? = null,
    @get:PropertyName("bulkMinQuantity") @set:PropertyName("bulkMinQuantity")
    var bulkMinQuantity: Int = 1,
    @get:PropertyName("bulk_min_quantity") @set:PropertyName("bulk_min_quantity")
    var bulk_min_quantity: Int? = null,
    @get:PropertyName("bulkMaxQuantity") @set:PropertyName("bulkMaxQuantity")
    var bulkMaxQuantity: Int = 5,
    @get:PropertyName("bulk_max_quantity") @set:PropertyName("bulk_max_quantity")
    var bulk_max_quantity: Int? = null,
    val totalQuantity: Int = 50,
    val usedQuantity: Int = 0,
    val remainingQuantity: Int = 50,
    val status: String = "active", // active, paused, archived, exhausted
    val timerEnabled: Boolean = true,
    val noCommentsLeft: Boolean = false,
    val isTestMode: Boolean = false,
    val isBulkTestMode: Boolean = false,
    val bulkRewardInr: Double? = null
) {
    val availableCommentsCount: Int
        get() = if (commentItems.isNotEmpty()) commentItems.count { it.isAvailableForPool() } else 1

    val effectiveModeType: String
        get() = (mode_type ?: modeType).ifBlank { "NORMAL" }.uppercase()

    val effectiveBulkMin: Int
        get() = (bulk_min_quantity ?: bulkMinQuantity).coerceAtLeast(1)

    val effectiveBulkMax: Int
        get() = (bulk_max_quantity ?: bulkMaxQuantity).coerceAtLeast(effectiveBulkMin)

    /**
     * Point 5 & Point 8:
     * - Checks if the user is blocked specifically from this app/task (`blockedUserIds`).
     * - Checks completion strictly by `taskId` (`completedTaskIds`), so multiple tasks
     *   for the same app remain independently available unless the user completed THIS specific taskId.
     * - Automatically hides task if remainingQuantity <= 0 or status is exhausted/paused/archived.
     */
    fun isVisibleToUser(currentUserId: String, completedTaskIds: Set<String>): Boolean {
        if (!active || status.equals("exhausted", ignoreCase = true) || status.equals("archived", ignoreCase = true) || status.equals("paused", ignoreCase = true)) return false
        if (remainingQuantity <= 0 && totalQuantity > 0) return false
        if (currentUserId.isNotBlank() && blockedUserIds.contains(currentUserId)) return false
        if (completedTaskIds.contains(id)) return false
        return true
    }

    /**
     * Strips any raw http/https URL lines from instructions so raw links are never exposed.
     */
    val cleanInstructions: List<String>
        get() = instructions
            .filterNot { it.startsWith("[TASK_PFP]:") || it.startsWith("[EXAMPLE_PROOF]:") }
            .map { line ->
                // Remove raw URLs if present in legacy task instructions
                line.replace(Regex("https?://\\S+"), "the button below").trim()
            }
            .filter { it.isNotEmpty() }
}

