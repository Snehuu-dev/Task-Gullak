package com.taskgullak.app.data.repository

import android.content.Context
import android.util.Log
import com.taskgullak.app.R
import com.taskgullak.app.data.model.pickFreeCommentIndices
import com.taskgullak.app.data.model.AdminTask
import com.taskgullak.app.data.model.parseTaskTestAccess
import com.taskgullak.app.data.model.AiTaskVerificationResult
import com.taskgullak.app.data.model.AvailableTask
import com.taskgullak.app.data.model.BroadcastNotification
import com.taskgullak.app.data.model.BulkCommentAllocation
import com.taskgullak.app.data.model.BulkModRequest
import com.taskgullak.app.data.model.MaintenanceConfig
import com.taskgullak.app.data.model.ReferralCommissionEvent
import com.taskgullak.app.data.model.SupportBotMessage
import com.taskgullak.app.data.model.SupportTicket
import com.taskgullak.app.data.model.TaskCommentItem
import com.taskgullak.app.data.model.TaskSubmission
import com.taskgullak.app.data.model.UserProfile
import com.taskgullak.app.data.model.WalletTransaction
import com.taskgullak.app.data.remote.OperationType
import com.taskgullak.app.data.remote.handleFirestoreError
import com.google.firebase.Firebase
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Query
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.onEach
import kotlinx.coroutines.tasks.await
import kotlin.math.roundToLong

private fun resolveRepositoryFirestore(context: Context): FirebaseFirestore {
    val databaseId = try {
        context.applicationContext.getString(R.string.firestore_database_id).trim()
    } catch (_: Exception) {
        "(default)"
    }
    return if (databaseId.isBlank() || databaseId == "(default)") {
        FirebaseFirestore.getInstance()
    } else {
        FirebaseFirestore.getInstance(databaseId)
    }
}

class TaskGullakRepository(
    private val db: FirebaseFirestore,
    private val appContext: Context? = null
) {
    constructor(context: Context) : this(resolveRepositoryFirestore(context), context.applicationContext)

    private val auth = FirebaseAuth.getInstance()

    private fun requireUserId(explicitUserId: String? = null): String {
        val candidate = explicitUserId?.trim().orEmpty()
        if (candidate.isNotBlank()) return candidate
        val authUid = auth.currentUser?.uid?.takeIf { it.isNotBlank() }
        if (authUid != null) return authUid
        if (appContext != null) {
            val savedUid = com.taskgullak.app.data.remote.FirebaseEmailDispatchService.resolveActiveFirestoreUserId(appContext)
            if (!savedUid.isNullOrBlank()) return savedUid
            val savedEmail = com.taskgullak.app.data.remote.FirebaseEmailDispatchService.getSavedUserEmail(appContext).trim().lowercase()
            if (savedEmail.isNotBlank()) {
                val derived = com.taskgullak.app.data.remote.FirebaseEmailDispatchService.deriveFirestoreUserIdFromEmail(savedEmail)
                if (derived.isNotBlank()) return derived
            }
        }
        return "usr_guest_${System.currentTimeMillis()}"
    }

    /**
     * Calculates the percentage-based referral commission (default 5%) from a referred user's
     * completed task reward without deducting anything from the referred user's reward.
     */
    fun calculateReferralCommissionAmount(
        taskRewardAmount: Long,
        commissionRatePercent: Double = DEFAULT_REFERRAL_COMMISSION_PERCENT
    ): Long {
        if (taskRewardAmount <= 0L || commissionRatePercent <= 0.0) return 0L
        val rawCommission = (taskRewardAmount.toDouble() * (commissionRatePercent / 100.0)).roundToLong()
        return rawCommission.coerceAtLeast(1L)
    }

    fun observeUserProfile(userId: String): Flow<UserProfile?> {
        if (userId.isBlank()) return kotlinx.coroutines.flow.flowOf(null)
        val path = "users/$userId"

        val altUserId = if (userId.startsWith("user_")) {
            userId.removePrefix("user_")
        } else {
            "user_$userId"
        }

        val userFlow: Flow<DocumentSnapshot?> = db.collection("users").document(userId).snapshots()
            .map<DocumentSnapshot, DocumentSnapshot?> { it }
            .catch { emit(null) }

        val altUserFlow: Flow<DocumentSnapshot?> = db.collection("users").document(altUserId).snapshots()
            .map<DocumentSnapshot, DocumentSnapshot?> { it }
            .catch { emit(null) }

        val userDocCombinedFlow: Flow<Pair<DocumentSnapshot?, DocumentSnapshot?>> = combine(userFlow, altUserFlow) { primary, alt ->
            Pair(primary, alt)
        }

        val currentUserEmail = auth.currentUser?.email.orEmpty().ifBlank {
            if (appContext != null) com.taskgullak.app.data.remote.FirebaseEmailDispatchService.getSavedUserEmail(appContext) else ""
        }.trim().lowercase()

        val bulkModFlow: Flow<List<DocumentSnapshot>> = combine(
            db.collection("bulk_mod_requests").whereEqualTo("userId", userId).snapshots().map { it.documents }.catch { emit(emptyList()) },
            db.collection("bulk_mod_requests").whereEqualTo("userId", altUserId).snapshots().map { it.documents }.catch { emit(emptyList()) },
            if (currentUserEmail.isNotBlank()) {
                db.collection("bulk_mod_requests").whereEqualTo("userEmail", currentUserEmail).snapshots().map { it.documents }.catch { emit(emptyList()) }
            } else {
                kotlinx.coroutines.flow.flowOf(emptyList())
            }
        ) { a, b, c -> (a + b + c).distinctBy { it.id } }

        val bulkReqFlow: Flow<List<DocumentSnapshot>> = combine(
            db.collection("bulkRequests").whereEqualTo("userId", userId).snapshots().map { it.documents }.catch { emit(emptyList()) },
            db.collection("bulkRequests").whereEqualTo("userId", altUserId).snapshots().map { it.documents }.catch { emit(emptyList()) },
            if (currentUserEmail.isNotBlank()) {
                db.collection("bulkRequests").whereEqualTo("userEmail", currentUserEmail).snapshots().map { it.documents }.catch { emit(emptyList()) }
            } else {
                kotlinx.coroutines.flow.flowOf(emptyList())
            }
        ) { a, b, c -> (a + b + c).distinctBy { it.id } }

        val bulkAppealsFlow: Flow<List<DocumentSnapshot>> = combine(
            db.collection("bulk_task_appeals").whereEqualTo("userId", userId).snapshots().map { it.documents }.catch { emit(emptyList()) },
            db.collection("bulk_task_appeals").whereEqualTo("userId", altUserId).snapshots().map { it.documents }.catch { emit(emptyList()) },
            if (currentUserEmail.isNotBlank()) {
                db.collection("bulk_task_appeals").whereEqualTo("userEmail", currentUserEmail).snapshots().map { it.documents }.catch { emit(emptyList()) }
            } else {
                kotlinx.coroutines.flow.flowOf(emptyList())
            }
        ) { a, b, c -> (a + b + c).distinctBy { it.id } }

        val supportTicketsFlow: Flow<List<DocumentSnapshot>> = combine(
            db.collection("support_tickets").whereEqualTo("userId", userId).snapshots().map { it.documents }.catch { emit(emptyList()) },
            db.collection("support_tickets").whereEqualTo("userId", altUserId).snapshots().map { it.documents }.catch { emit(emptyList()) },
            if (currentUserEmail.isNotBlank()) {
                db.collection("support_tickets").whereEqualTo("userEmail", currentUserEmail).snapshots().map { it.documents }.catch { emit(emptyList()) }
            } else {
                kotlinx.coroutines.flow.flowOf(emptyList())
            }
        ) { a, b, c -> (a + b + c).distinctBy { it.id } }

        return combine(userDocCombinedFlow, bulkModFlow, bulkReqFlow, bulkAppealsFlow, supportTicketsFlow) { userPair, modDocs, bulkDocs, appealDocs, ticketDocs ->
            val (snapshot, altSnapshot) = userPair
            val activeSnap = if (snapshot != null && snapshot.exists()) snapshot else altSnapshot
            if (activeSnap != null && activeSnap.exists()) {
                val model = activeSnap.toObject(
                    UserProfile::class.java,
                    DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                )
                val bannedFlag = (snapshot?.getBoolean("isBanned") == true) || (altSnapshot?.getBoolean("isBanned") == true)
                val deletedFlag = (snapshot?.getBoolean("isDeleted") == true) || (altSnapshot?.getBoolean("isDeleted") == true)
                val statusVal = activeSnap.getString("accountStatus").orEmpty()
                val avatarIdVal = activeSnap.getString("avatarId").orEmpty()
                val upiIdVal = activeSnap.getString("upiId").orEmpty()
                val maintLocked = (snapshot?.getBoolean("maintenanceLocked") == true) || (altSnapshot?.getBoolean("maintenanceLocked") == true)

                val isBulkActiveFlag = (snapshot?.getBoolean("isBulkActive") == true) || (altSnapshot?.getBoolean("isBulkActive") == true)
                val bulkModeFlag = (snapshot?.getBoolean("bulkMode") == true) || (altSnapshot?.getBoolean("bulkMode") == true)
                val isBulkFlag = (snapshot?.getBoolean("isBulk") == true) || (altSnapshot?.getBoolean("isBulk") == true)
                val bulkStatusStr = (
                    snapshot?.getString("bulkStatus")?.takeIf { it.isNotBlank() }
                        ?: altSnapshot?.getString("bulkStatus")
                ).orEmpty().trim().lowercase()

                val isExplicitlyRevokedOrRejected = bulkStatusStr in listOf("revoked", "rejected", "banned", "normal", "none", "exit")

                // The USER DOCUMENT is the only source of truth for Bulk Mode.
                // Old request / appeal / ticket documents (approved, closed, resolved...) must NEVER switch Bulk Mode back on,
                // otherwise a user who was deleted / rejected / reset by the admin gets re-activated automatically.
                val isBulkActiveCombined = when {
                    isExplicitlyRevokedOrRejected -> false
                    bulkStatusStr in listOf("approved", "active", "accepted") -> true
                    bulkStatusStr == "pending" || bulkStatusStr == "requested" -> false
                    // very old documents without any status: trust the flags written on the user document itself
                    bulkStatusStr.isBlank() -> bulkModeFlag || isBulkActiveFlag
                    else -> false
                }

                val normalizedBulk = when {
                    isBulkActiveCombined -> "accepted"
                    isExplicitlyRevokedOrRejected -> bulkStatusStr
                    bulkStatusStr.isNotBlank() -> bulkStatusStr
                    else -> "none"
                }

                if (isBulkActiveCombined && (!bulkModeFlag || (bulkStatusStr != "accepted" && bulkStatusStr != "approved") || !isBulkActiveFlag)) {
                    val updateMap = mapOf(
                        "bulkMode" to true,
                        "bulkStatus" to "accepted",
                        "isBulkActive" to true,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                    runCatching {
                        db.collection("users").document(userId).set(updateMap, com.google.firebase.firestore.SetOptions.merge())
                    }
                    runCatching {
                        db.collection("users").document(altUserId).set(updateMap, com.google.firebase.firestore.SetOptions.merge())
                    }
                    if (currentUserEmail.isNotBlank()) {
                        val emailUid = com.taskgullak.app.data.remote.FirebaseEmailDispatchService.deriveFirestoreUserIdFromEmail(currentUserEmail)
                        if (emailUid.isNotBlank() && emailUid != userId && emailUid != altUserId) {
                            runCatching {
                                db.collection("users").document(emailUid).set(updateMap, com.google.firebase.firestore.SetOptions.merge())
                            }
                        }
                    }
                } else if (!isBulkActiveCombined && (bulkModeFlag || isBulkActiveFlag)) {
                    val cleanMap = mapOf(
                        "bulkMode" to false,
                        "isBulkActive" to false,
                        "bulkStatus" to normalizedBulk,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                    runCatching {
                        db.collection("users").document(userId).set(cleanMap, com.google.firebase.firestore.SetOptions.merge())
                    }
                    runCatching {
                        db.collection("users").document(altUserId).set(cleanMap, com.google.firebase.firestore.SetOptions.merge())
                    }
                }

                val rawDailyCount = activeSnap.getLong("dailyTasksCompletedCount") ?: 0L
                val lastCompletedTs = activeSnap.getTimestamp("lastTaskCompletedTimestamp")
                val nowMs = System.currentTimeMillis()
                val lastTsMs = lastCompletedTs?.toDate()?.time ?: 0L
                val twentyFourHoursMs = 24L * 60L * 60L * 1000L
                val effectiveDaily = if (lastTsMs > 0L && (nowMs - lastTsMs) >= twentyFourHoursMs) 0L else rawDailyCount

                model?.copy(
                    isBanned = bannedFlag,
                    isDeleted = deletedFlag || statusVal.equals("deleted", ignoreCase = true),
                    accountStatus = statusVal.ifBlank { model.accountStatus },
                    avatarId = avatarIdVal.ifBlank { model.avatarId },
                    upiId = upiIdVal.ifBlank { model.upiId },
                    maintenanceLocked = maintLocked,
                    bulkMode = isBulkActiveCombined,
                    bulkStatus = normalizedBulk,
                    dailyTasksCompletedCount = effectiveDaily,
                    lastTaskCompletedTimestamp = if (effectiveDaily == 0L && rawDailyCount > 0L) null else lastCompletedTs
                )
            } else {
                null
            }
        }
            .onEach { profile ->
                // Real-time listener on the Firestore user document:
                // When this user's completedTasksCount increases and they were referred by someone,
                // automatically calculate and credit the percentage-based commission to the referrer's wallet.
                if (profile != null &&
                    profile.completedTasksCount > profile.lastCreditedCompletedTasksCount &&
                    (profile.referredByUserId.isNotBlank() || profile.referredByCode.isNotBlank())
                ) {
                    runCatching {
                        processReferredUserTaskCompletions(
                            referredProfile = profile,
                            explicitReferrerUserId = profile.referredByUserId.takeIf { it.isNotBlank() }
                        )
                    }
                }
            }
            .catch { error ->
                if (error is Exception) {
                    handleFirestoreError(error, OperationType.GET, path)
                }
                throw error
            }
    }

    /**
     * Real-time Firestore listener on `/users` documents of referred users (matched by `referredByUserId`
     * or `referredByCode`) that tracks successful task completions and credits a percentage-based
     * commission to the referrer's wallet in real-time.
     */
    fun observeReferredUsersAndCreditCommission(
        referrerUserId: String,
        referrerCode: String,
        commissionRatePercent: Double = DEFAULT_REFERRAL_COMMISSION_PERCENT
    ): Flow<List<UserProfile>> {
        val path = "users"
        val cleanCode = referrerCode.trim().uppercase()

        val byCodeFlow = if (cleanCode.isNotBlank()) {
            db.collection("users").whereEqualTo("referredByCode", cleanCode).snapshots()
                .map { snap -> snap.documents.mapNotNull { it.toObject(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)?.copy(id = it.id, userId = it.getString("userId") ?: it.id) } }
                .catch { emit(emptyList()) }
        } else {
            kotlinx.coroutines.flow.flowOf(emptyList())
        }

        val byUidFlow = if (referrerUserId.isNotBlank()) {
            db.collection("users").whereEqualTo("referredByUserId", referrerUserId).snapshots()
                .map { snap -> snap.documents.mapNotNull { it.toObject(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)?.copy(id = it.id, userId = it.getString("userId") ?: it.id) } }
                .catch { emit(emptyList()) }
        } else {
            kotlinx.coroutines.flow.flowOf(emptyList())
        }

        val byReferredByFlow = if (cleanCode.isNotBlank()) {
            db.collection("users").whereEqualTo("referredBy", cleanCode).snapshots()
                .map { snap -> snap.documents.mapNotNull { it.toObject(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)?.copy(id = it.id, userId = it.getString("userId") ?: it.id) } }
                .catch { emit(emptyList()) }
        } else {
            kotlinx.coroutines.flow.flowOf(emptyList())
        }

        return combine(byCodeFlow, byUidFlow, byReferredByFlow) { list1, list2, list3 ->
            val map = LinkedHashMap<String, UserProfile>()
            (list1 + list2 + list3).forEach { user ->
                if (user.id != referrerUserId && user.userId != referrerUserId) {
                    map[user.id] = user
                }
            }
            map.values.toList()
        }.catch { error ->
            if (error is Exception) {
                handleFirestoreError(error, OperationType.LIST, path)
            }
            emit(emptyList())
        }
    }

    /**
     * Processes any newly completed tasks on a referred user's Firestore `/users/{referredUserId}` document
     * Note: Referral commission and first withdrawal bonuses are credited ONLY when a referred user's withdrawal
     * is approved by Admin. Task completions do not grant instant referral commissions.
     */
    suspend fun processReferredUserTaskCompletions(
        referredProfile: UserProfile,
        explicitReferrerUserId: String? = null,
        commissionRatePercent: Double = DEFAULT_REFERRAL_COMMISSION_PERCENT
    ): Result<Long> {
        return Result.success(0L)
    }

    private suspend fun resolveReferrerUserIdByCode(referralCode: String): String? {
        val clean = referralCode.trim().uppercase()
        if (clean.isBlank()) return null
        return try {
            val snap = db.collection("users")
                .whereEqualTo("referralCode", clean)
                .limit(1)
                .get()
                .await()
            val directDoc = snap.documents.firstOrNull()
            if (directDoc != null) {
                return directDoc.getString("userId")?.takeIf { it.isNotBlank() } ?: directDoc.id
            }

            // Fallback: Scan Firestore users to match derived referral code from email
            val allUsersSnap = db.collection("users").get().await()
            for (doc in allUsersSnap.documents) {
                val userEmail = doc.getString("email").orEmpty()
                val userUid = doc.getString("userId")?.takeIf { it.isNotBlank() } ?: doc.id
                val codeFromEmail = deriveReferralCodeFromEmail(userEmail, userUid)
                if (codeFromEmail.equals(clean, ignoreCase = true)) {
                    // Backfill referralCode on the referrer's document so future direct queries succeed
                    runCatching {
                        db.collection("users").document(userUid).update("referralCode", codeFromEmail).await()
                    }
                    return userUid
                }
            }
            null
        } catch (_: Exception) {
            null
        }
    }

    /**
     * Atomically calculates and credits a percentage-based commission to the referrer's Firestore
     * `/users/{referrerUserId}` wallet (`walletBalance` and `referralCommissionEarned`) and records
     * both a `/referral_commissions/{id}` event and a `/users/{referrerUserId}/transactions/{id}` entry.
     * Nothing is deducted from the referred user's wallet or task reward.
     */
    suspend fun creditReferrerWalletForReferredTaskCompletion(
        referrerUserId: String,
        referrerCode: String = "",
        referredUserId: String,
        referredUserName: String,
        referredUserEmail: String = "",
        completedTasksCountSnapshot: Long,
        taskRewardAmount: Long,
        commissionRatePercent: Double = DEFAULT_REFERRAL_COMMISSION_PERCENT,
        taskTitle: String = "Completed Task"
    ): Result<Long> {
        if (referrerUserId.isBlank() || referredUserId.isBlank() || referrerUserId == referredUserId) {
            return Result.success(0L)
        }
        val commissionAmount = calculateReferralCommissionAmount(taskRewardAmount, commissionRatePercent)
        if (commissionAmount <= 0L) return Result.success(0L)

        val deterministicEventId = "comm_${referrerUserId}_${referredUserId}_${completedTasksCountSnapshot}"
            .replace(Regex("[^a-zA-Z0-9_\\-]"), "_")
            .take(120)

        val commissionDocRef = db.collection("referral_commissions").document(deterministicEventId)
        val referrerDocRef = db.collection("users").document(referrerUserId)

        return try {
            val existingCommission = commissionDocRef.get().await()
            if (existingCommission.exists()) {
                // Already credited this exact task completion snapshot
                return Result.success(0L)
            }

            // 1. Record idempotent commission event
            val commissionPayload = mapOf(
                "referrerUserId" to referrerUserId,
                "referrerCode" to referrerCode.trim().uppercase().take(32),
                "referredUserId" to referredUserId,
                "referredUserName" to referredUserName.trim().take(100).ifBlank { "Gullak Friend" },
                "referredUserEmail" to referredUserEmail.trim().take(150),
                "completedTasksCountSnapshot" to completedTasksCountSnapshot,
                "taskRewardAmount" to taskRewardAmount,
                "commissionPercent" to commissionRatePercent.roundToLong().coerceIn(1L, 100L),
                "commissionAmount" to commissionAmount,
                "taskTitle" to taskTitle.trim().take(120).ifBlank { "Completed Task" },
                "createdAt" to FieldValue.serverTimestamp()
            )
            commissionDocRef.set(commissionPayload).await()

            // 2. Credit referrer's Firestore /users/{referrerUserId} wallet directly by document ID
            val referrerSnap = referrerDocRef.get().await()
            if (referrerSnap.exists()) {
                val currentWallet = referrerSnap.getLong("walletBalance") ?: 0L
                val currentCommissionEarned = referrerSnap.getLong("referralCommissionEarned") ?: 0L
                referrerDocRef.update(
                    mapOf(
                        "walletBalance" to (currentWallet + commissionAmount),
                        "referralCommissionEarned" to (currentCommissionEarned + commissionAmount),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()

                // Also update commissionGeneratedForReferrer on referred user's doc
                runCatching {
                    db.collection("users").document(referredUserId).update(
                        "commissionGeneratedForReferrer", FieldValue.increment(commissionAmount)
                    ).await()
                }

                // 3. Log WalletTransaction under /users/{referrerUserId}/transactions
                val txRef = referrerDocRef.collection("transactions").document()
                val noteText = "${commissionRatePercent.roundToLong()}% Referral Commission: " +
                    "${referredUserName.ifBlank { "Friend" }} completed $taskTitle (+₹$commissionAmount)"
                txRef.set(
                    mapOf(
                        "userId" to referrerUserId,
                        "amount" to commissionAmount,
                        "type" to "referral_commission",
                        "note" to noteText.take(280),
                        "createdAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            }

            Result.success(commissionAmount)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, referrerDocRef.path)
            Result.failure(e)
        }
    }

    suspend fun creditReferrerOnReferredUserLogin(
        referredUserId: String,
        referredUserName: String,
        referredUserEmail: String = "",
        referredByCode: String = "",
        referrerUserId: String = "",
        loginBonusInr: Long = DEFAULT_REFERRAL_LOGIN_BONUS_INR,
        loginEventKey: String = ""
    ): Result<Long> {
        val cleanCode = referredByCode.trim().uppercase()
        val cleanReferrerId = referrerUserId.trim()
        val cleanReferredId = referredUserId.trim()

        if (cleanReferredId.isNotBlank()) {
            runCatching {
                val resolvedReferrerUid = when {
                    cleanReferrerId.isNotBlank() -> cleanReferrerId
                    cleanCode.isNotBlank() -> resolveReferrerUserIdByCode(cleanCode)
                    else -> null
                }
                if (resolvedReferrerUid != null && resolvedReferrerUid != cleanReferredId) {
                    val referredRef = db.collection("users").document(cleanReferredId)
                    val referredSnap = referredRef.get().await()
                    if (referredSnap.exists()) {
                        val updates = mutableMapOf<String, Any>(
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                        if (referredSnap.getString("referredByUserId").isNullOrBlank()) {
                            updates["referredByUserId"] = resolvedReferrerUid
                        }
                        if (referredSnap.getString("referredByCode").isNullOrBlank() && cleanCode.isNotBlank()) {
                            updates["referredByCode"] = cleanCode
                        }
                        if (updates.size > 1) {
                            referredRef.update(updates).await()
                        }
                    }
                }
            }
        }
        // Zero instant joining bonus credited to wallet on signup/login.
        // Bonuses (₹5+₹5) and 1% lifetime commission are credited ONLY on approved withdrawals.
        return Result.success(0L)
    }

    suspend fun requestWithdrawal(
        amount: Long,
        payoutMethod: String,
        payoutDetails: String,
        explicitUserId: String? = null
    ): Result<String> {
        val uid = requireUserId(explicitUserId)
        val cleanDetails = payoutDetails.trim().take(120)
        val cleanMethod = payoutMethod.trim().ifBlank { "UPI Transfer" }.take(60)
        if (amount < MIN_WITHDRAWAL_AMOUNT_INR) {
            return Result.failure(
                IllegalArgumentException("Minimum withdrawal amount is ₹$MIN_WITHDRAWAL_AMOUNT_INR.")
            )
        }
        if (cleanDetails.length < 3) {
            return Result.failure(IllegalArgumentException("Enter valid $cleanMethod details."))
        }
        val userRef = db.collection("users").document(uid)
        return try {
            val snap = userRef.get().await()
            if (!snap.exists()) {
                return Result.failure(IllegalStateException("User wallet profile not found."))
            }
            val currentBalance = snap.getLong("walletBalance") ?: 0L
            if (currentBalance < MIN_WITHDRAWAL_AMOUNT_INR) {
                return Result.failure(
                    IllegalArgumentException("Minimum withdrawal amount is ₹$MIN_WITHDRAWAL_AMOUNT_INR (Available: ₹$currentBalance).")
                )
            }
            if (amount > currentBalance) {
                return Result.failure(
                    IllegalArgumentException("Maximum withdrawal amount is ₹$currentBalance (Available: ₹$currentBalance).")
                )
            }
            val newBalance = (currentBalance - amount).coerceAtLeast(0L)
            val userUpdates = mutableMapOf<String, Any>(
                "walletBalance" to newBalance,
                "upiId" to cleanDetails,
                "updatedAt" to FieldValue.serverTimestamp()
            )
            userRef.update(userUpdates).await()

            val txRef = userRef.collection("transactions").document()
            val noteText = "Withdrawal via $cleanMethod ($cleanDetails) (-₹$amount)"
            txRef.set(
                mapOf(
                    "userId" to uid,
                    "amount" to amount,
                    "type" to "withdrawal",
                    "note" to noteText.take(280),
                    "status" to "pending",
                    "payoutMethod" to cleanMethod,
                    "upiId" to cleanDetails,
                    "withdrawalId" to txRef.id,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()

            // Mirror to root /withdrawals/{id} so the Admin Panel can list, approve, mark processing, or mark paid
            runCatching {
                val userName = snap.getString("fullName").orEmpty().ifBlank { "Task Gullak User" }
                val userEmail = snap.getString("email").orEmpty()
                db.collection("withdrawals").document(txRef.id).set(
                    mapOf(
                        "withdrawalId" to txRef.id,
                        "userId" to uid,
                        "userName" to userName.take(100),
                        "userEmail" to userEmail.take(150),
                        "amount" to amount,
                        "payoutMethod" to cleanMethod,
                        "upiId" to cleanDetails,
                        "status" to "pending",
                        "note" to noteText.take(280),
                        "createdAt" to FieldValue.serverTimestamp(),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            }

            Result.success(txRef.id)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, userRef.path)
            Result.failure(e)
        }
    }

    suspend fun updateUserUpiId(
        upiId: String,
        explicitUserId: String? = null
    ): Result<Unit> {
        val uid = requireUserId(explicitUserId)
        val docRef = db.collection("users").document(uid)
        val cleanUpi = upiId.trim().take(120)
        return try {
            docRef.update(
                mapOf(
                    "upiId" to cleanUpi,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docRef.path)
            Result.failure(e)
        }
    }

    fun observeRootUserWithdrawals(userId: String): Flow<List<WalletTransaction>> {
        val path = "withdrawals"
        return db.collection("withdrawals")
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { querySnapshot ->
                querySnapshot.documents.mapNotNull { doc ->
                    val amount = doc.getLong("amount") ?: 0L
                    val status = doc.getString("status").orEmpty().ifBlank { "pending" }
                    val method = doc.getString("payoutMethod").orEmpty().ifBlank { "UPI Transfer" }
                    val upi = doc.getString("upiId").orEmpty()
                    val utr = doc.getString("utrNumber").orEmpty()
                        .ifBlank { doc.getString("utr").orEmpty() }
                        .ifBlank { doc.getString("utrNo").orEmpty() }
                    val note = doc.getString("note").orEmpty()
                        .ifBlank { "Withdrawal via $method ($upi) (-₹$amount)" }
                    WalletTransaction(
                        id = doc.id,
                        userId = userId,
                        amount = amount,
                        type = "withdrawal",
                        note = note,
                        status = status,
                        payoutMethod = method,
                        upiId = upi,
                        utrNumber = utr,
                        withdrawalId = doc.id,
                        createdAt = doc.getTimestamp("createdAt"),
                        updatedAt = doc.getTimestamp("updatedAt")
                    )
                }
            }
            .catch { error ->
                if (error is Exception) {
                    handleFirestoreError(error, OperationType.LIST, path)
                }
                emit(emptyList())
            }
    }

    fun observeMaintenanceConfig(): Flow<MaintenanceConfig> {
        val appConfigFlow = db.collection("app_config").document("maintenance")
            .snapshots()
            .map { snap -> parseMaintenanceSnapshot(snap) }
            .catch { emit(MaintenanceConfig()) }
        val appSettingsFlow = db.collection("app_settings").document("maintenance")
            .snapshots()
            .map { snap -> parseMaintenanceSnapshot(snap) }
            .catch { emit(MaintenanceConfig()) }
        val broadcastBannerFlow = db.collection("broadcasts").document("system_maintenance_banner")
            .snapshots()
            .map { snap -> parseMaintenanceSnapshot(snap) }
            .catch { emit(MaintenanceConfig()) }

        return combine(appConfigFlow, appSettingsFlow, broadcastBannerFlow) { cfg1, cfg2, cfg3 ->
            // The tester list always comes from the Admin Panel banner document, whichever config switched maintenance on.
            val chosen = when {
                cfg3.isMaintenanceActive -> cfg3
                cfg1.isMaintenanceActive -> cfg1
                cfg2.isMaintenanceActive -> cfg2
                else -> cfg1
            }
            chosen.copy(testerUserIds = cfg3.testerUserIds, testerEmails = cfg3.testerEmails)
        }
    }

    private fun parseMaintenanceSnapshot(snap: DocumentSnapshot): MaintenanceConfig {
        if (!snap.exists()) return MaintenanceConfig()
        val enabled = (snap.getBoolean("enabled") ?: false) ||
            (snap.getBoolean("maintenanceMode") ?: false) ||
            (snap.getBoolean("active") ?: false) ||
            (snap.getBoolean("isMaintenance") ?: false)
        val msg = snap.getString("message")
            ?: snap.getString("maintenanceMessage")
            ?: "Our team is currently working on system upgrades and improvements to bring you a better experience. Everything will be back to normal shortly."
        return MaintenanceConfig(
            id = snap.id,
            enabled = enabled,
            maintenanceMode = enabled,
            active = enabled,
            message = msg.ifBlank {
                "Our team is currently working on system upgrades and improvements to bring you a better experience. Everything will be back to normal shortly."
            },
            testerUserIds = (snap.get("testerUserIds") as? List<*>)?.mapNotNull { (it as? String)?.trim()?.takeIf { s -> s.isNotEmpty() } } ?: emptyList(),
            testerEmails = (snap.get("testerEmails") as? List<*>)?.mapNotNull { (it as? String)?.trim()?.takeIf { s -> s.isNotEmpty() } } ?: emptyList()
        )
    }

    fun observeUserSubmissions(userId: String): Flow<List<TaskSubmission>> {
        val path = "users/$userId/submissions"
        return db.collection("users")
            .document(userId)
            .collection("submissions")
            .snapshots()
            .map { querySnapshot ->
                querySnapshot.documents.mapNotNull { doc ->
                    runCatching {
                        val data = doc.data ?: return@mapNotNull null
                        TaskSubmission(
                            id = (data["id"] as? String)?.ifBlank { null } ?: doc.id,
                            userId = (data["userId"] as? String) ?: userId,
                            userName = (data["userName"] as? String) ?: "",
                            userEmail = (data["userEmail"] as? String) ?: "",
                            taskId = (data["taskId"] as? String) ?: "",
                            taskTitle = (data["taskTitle"] as? String) ?: "",
                            category = (data["category"] as? String) ?: "Task",
                            rewardAmount = ((data["rewardAmount"] as? Number) ?: (data["reward"] as? Number))?.toLong() ?: 0L,
                            proofText = (data["proofText"] as? String) ?: "",
                            screenshotBase64 = (data["screenshotBase64"] as? String) ?: "",
                            status = (data["status"] as? String) ?: "pending",
                            adminNote = (data["adminNote"] as? String) ?: "",
                            createdAt = doc.getTimestamp("createdAt"),
                            updatedAt = doc.getTimestamp("updatedAt")
                        )
                    }.getOrNull()
                }
            }
            .catch { error ->
                Log.w("TaskGullakRepository", "Subcollection submissions read note ($path): ${error.message}")
                emit(emptyList())
            }
    }

    fun observeRootUserSubmissions(userId: String): Flow<List<TaskSubmission>> {
        val path = "submissions"
        return db.collection("submissions")
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { querySnapshot ->
                querySnapshot.documents.mapNotNull { doc ->
                    runCatching {
                        val data = doc.data ?: return@mapNotNull null
                        TaskSubmission(
                            id = (data["id"] as? String)?.ifBlank { null } ?: doc.id,
                            userId = (data["userId"] as? String) ?: userId,
                            userName = (data["userName"] as? String) ?: "",
                            userEmail = (data["userEmail"] as? String) ?: "",
                            taskId = (data["taskId"] as? String) ?: "",
                            taskTitle = (data["taskTitle"] as? String) ?: "",
                            category = (data["category"] as? String) ?: "Task",
                            rewardAmount = ((data["rewardAmount"] as? Number) ?: (data["reward"] as? Number))?.toLong() ?: 0L,
                            proofText = (data["proofText"] as? String) ?: "",
                            screenshotBase64 = (data["screenshotBase64"] as? String) ?: "",
                            status = (data["status"] as? String) ?: "pending",
                            adminNote = (data["adminNote"] as? String) ?: "",
                            createdAt = doc.getTimestamp("createdAt"),
                            updatedAt = doc.getTimestamp("updatedAt")
                        )
                    }.getOrNull()
                }
            }
            .catch { error ->
                Log.w("TaskGullakRepository", "Root submissions read note ($path): ${error.message}")
                emit(emptyList())
            }
    }

    fun observeActiveTasks(): Flow<List<AdminTask>> {
        val path = "tasks"
        return db.collection("tasks")
            .snapshots()
            .map { querySnapshot ->
                querySnapshot.documents.mapNotNull { doc ->
                    val data = doc.data ?: return@mapNotNull null
                    val isActive = (data["active"] as? Boolean) ?: (data["isActive"] as? Boolean) ?: true
                    val statusStr = doc.getString("status")?.lowercase().orEmpty()
                    val totalQty = ((data["totalQuantity"] as? Number) ?: (data["total_quantity"] as? Number))?.toInt() ?: 50
                    val usedQty = ((data["usedQuantity"] as? Number) ?: (data["used_quantity"] as? Number))?.toInt() ?: 0
                    val remQty = ((data["remainingQuantity"] as? Number) ?: (data["remaining_quantity"] as? Number))?.toInt() ?: (totalQty - usedQty)

                    val isExplicitlyInactive = statusStr == "inactive" || statusStr == "archived" || statusStr == "draft"

                    if (isExplicitlyInactive) {
                        null
                    } else {
                        val rawModeStr = (data["modeType"] as? String)?.ifBlank { null }
                            ?: (data["mode_type"] as? String)?.ifBlank { null }
                            ?: (data["taskMode"] as? String)?.ifBlank { null }
                            ?: (data["mode"] as? String)?.ifBlank { null }
                            ?: (data["type"] as? String)?.ifBlank { null }
                            ?: when {
                                data["bulkEnabled"] == true && data["normalEnabled"] == true -> "BOTH"
                                data["bulkEnabled"] == true || data["isBulk"] == true -> "BULK"
                                else -> "NORMAL"
                            }
                        val rawMode = rawModeStr.uppercase()
                        val isBulkFlag = if (rawMode == "TEST") false else ((data["isBulk"] as? Boolean) ?: rawMode.contains("BULK") || rawMode.contains("BOTH"))
                        val minQty = ((data["bulkMinQuantity"] as? Number) ?: (data["bulk_min_quantity"] as? Number))?.toInt() ?: 1
                        val maxQty = ((data["bulkMaxQuantity"] as? Number) ?: (data["bulk_max_quantity"] as? Number))?.toInt() ?: 5
                        val timerEnabled = if (rawMode.contains("BULK")) false else ((data["timerEnabled"] as? Boolean) ?: (data["timer_enabled"] as? Boolean) ?: true)

                        // TEST MODE (Admin Panel): test flags + the Gmail / user-id tester list of this task
                        val testAccess = parseTaskTestAccess(data)
                        val isBulkTestFlag = testAccess.isBulkTestMode
                        val isTestFlag = testAccess.isTestMode

                        AdminTask(
                            id = doc.id,
                            title = (data["title"] as? String)?.ifBlank { null } ?: (data["appName"] as? String) ?: "",
                            storeUrl = (data["storeUrl"] as? String)?.ifBlank { null } ?: (data["actionUrl"] as? String)?.ifBlank { null } ?: (data["subtitle"] as? String) ?: "",
                            appId = (data["appId"] as? String)?.ifBlank { null } ?: (data["packageName"] as? String) ?: "",
                            iconUrl = (data["iconUrl"] as? String)?.ifBlank { null } ?: (data["appIcon"] as? String)?.ifBlank { null } ?: (data["taskPfpBase64"] as? String) ?: "",
                            rating = (data["appRating"] as? String)?.ifBlank { null } ?: data["rating"]?.toString() ?: "",
                            downloads = (data["appDownloads"] as? String)?.ifBlank { null } ?: (data["downloads"] as? String)?.ifBlank { null } ?: (data["installs"] as? String) ?: "",
                            rewardInr = ((data["rewardInr"] as? Number) ?: (data["rewardAmount"] as? Number) ?: (data["reward"] as? Number))?.toLong() ?: 0L,
                            durationMinutes = ((data["durationMinutes"] as? Number) ?: (data["timerMinutes"] as? Number))?.toLong() ?: 15L,
                            instructions = (data["instructions"] as? List<*>)?.mapNotNull { it?.toString() } ?: emptyList(),
                            comments = (data["comments"] as? List<*>)?.mapNotNull { it?.toString()?.trim()?.takeIf { s -> s.isNotEmpty() } } ?: emptyList(),
                            commentItems = (data["commentItems"] as? List<*>)?.mapNotNull { it as? Map<String, Any?> } ?: emptyList(),
                            blockedUserIds = (data["blockedUserIds"] as? List<*>)?.mapNotNull { it?.toString() } ?: emptyList(),
                            isBulk = isBulkFlag || isBulkTestFlag,
                            modeType = if (isBulkTestFlag && !rawMode.contains("BOTH")) "BULK" else rawMode.uppercase(),   // Normal + Bulk Test (BOTH) must stay BOTH, else normal testers never see it
                            bulkMinQuantity = minQty,
                            bulkMaxQuantity = maxQty,
                            targetCount = totalQty.toLong(),
                            completedCount = ((data["completedCount"] as? Number) ?: (data["completed_count"] as? Number))?.toLong() ?: usedQty.toLong(),
                            usedQuantity = usedQty,
                            remainingQuantity = remQty,
                            status = if (statusStr.isNotBlank()) statusStr else "active",
                            timerEnabled = timerEnabled,
                            isTestMode = isTestFlag,
                            isBulkTestMode = isBulkTestFlag,
                            testerEmails = testAccess.testerEmails,
                            testerUserIds = testAccess.testerUserIds,
                            active = true
                        )
                    }
                }
            }
            .catch { error ->
                Log.w("TaskGullakRepository", "Active tasks read note ($path): ${error.message}")
                emit(emptyList())
            }
    }

    fun observeActiveBroadcasts(explicitUserId: String? = null): Flow<List<BroadcastNotification>> {
        val uid = auth.currentUser?.uid ?: explicitUserId.orEmpty()

        val parseDoc: (DocumentSnapshot) -> BroadcastNotification? = { doc ->
            if (doc.exists()) {
                val data = doc.data
                if (data != null) {
                    val isActive = (data["active"] as? Boolean) ?: (data["isActive"] as? Boolean) ?: true
                    if (isActive) {
                        val target = (data["targetUserId"] as? String)
                            ?: (data["targetUser"] as? String)
                            ?: (data["userId"] as? String)
                            ?: "all"
                        val blocked = (data["blockedUserIds"] as? List<*>)?.mapNotNull { it?.toString()?.trim() }.orEmpty()
                        val excluded = (data["excludedUserIds"] as? List<*>)?.mapNotNull { it?.toString()?.trim() }.orEmpty()
                        val allowed = (data["allowedUserIds"] as? List<*>)?.mapNotNull { it?.toString()?.trim() }.orEmpty()
                        val testerIds = (data["testerUserIds"] as? List<*>)?.mapNotNull { it?.toString()?.trim() }.orEmpty()
                        val testerMails = (data["testerEmails"] as? List<*>)?.mapNotNull { it?.toString()?.trim()?.lowercase() }.orEmpty()
                        val testerOnly = (data["testerOnly"] as? Boolean) ?: (data["isTestMode"] as? Boolean) ?: (data["testNotice"] as? Boolean) ?: false
                        val excludeBulk = (data["excludeBulkUsers"] as? Boolean) ?: (data["excludeBulk"] as? Boolean) ?: false
                        val tId = (data["taskId"] as? String)?.ifBlank { null } ?: (data["offerId"] as? String)?.ifBlank { "" }.orEmpty()

                        BroadcastNotification(
                            id = (data["id"] as? String)?.ifBlank { null } ?: doc.id,
                            title = (data["title"] as? String) ?: "",
                            message = (data["message"] as? String) ?: (data["body"] as? String) ?: (data["description"] as? String) ?: "",
                            type = (data["type"] as? String) ?: "broadcast",
                            targetUserId = target,
                            blockedUserIds = blocked,
                            excludedUserIds = excluded,
                            allowedUserIds = allowed,
                            testerUserIds = testerIds,
                            testerEmails = testerMails,
                            testerOnly = testerOnly,
                            excludeBulkUsers = excludeBulk,
                            taskId = tId,
                            active = true,
                            durationMinutes = com.taskgullak.app.data.model.parseBroadcastDurationMinutes(data),
                            expiresAtMillis = com.taskgullak.app.data.model.parseBroadcastExpiresAtMillis(data),
                            createdAt = doc.getTimestamp("createdAt"),
                            testNotice = testerOnly
                        )
                    } else null
                } else null
            } else null
        }

        val broadcastsFlow = db.collection("broadcasts").snapshots().map { snap ->
            snap.documents.mapNotNull { parseDoc(it) }
        }.catch { emit(emptyList()) }

        val notificationsFlow = db.collection("notifications").snapshots().map { snap ->
            snap.documents.mapNotNull { parseDoc(it) }
        }.catch { emit(emptyList()) }

        val userNotifsFlow = if (uid.isNotBlank()) {
            db.collection("users").document(uid).collection("notifications").snapshots().map { snap ->
                snap.documents.mapNotNull { parseDoc(it) }
            }.catch { emit(emptyList()) }
        } else {
            kotlinx.coroutines.flow.flowOf(emptyList())
        }

        val topLevelUserNotifsFlow = if (uid.isNotBlank()) {
            db.collection("user_notifications")
                .whereEqualTo("userId", uid)
                .snapshots()
                .map { snap ->
                    snap.documents.mapNotNull { doc ->
                        val title = doc.getString("title") ?: "Bulk Mode Notification"
                        val message = doc.getString("message") ?: ""
                        val type = doc.getString("type") ?: "bulk_mode_approved"
                        val createdAt = doc.getTimestamp("createdAt")
                        BroadcastNotification(
                            id = doc.id,
                            title = title,
                            message = message,
                            type = type,
                            targetUserId = uid,
                            active = true,
                            createdAt = createdAt
                        )
                    }
                }.catch { emit(emptyList()) }
        } else {
            kotlinx.coroutines.flow.flowOf(emptyList())
        }

        val isUserBulkActive = appContext?.let { com.taskgullak.app.util.TaskGullakNotificationHelper.isBulkModeOn(it) } ?: false
        return combine(broadcastsFlow, notificationsFlow, userNotifsFlow, topLevelUserNotifsFlow) { list1, list2, list3, list4 ->
            (list1 + list2 + list3 + list4)
                .filter { notif ->
                    notif.active &&
                    !notif.isExpired() &&
                    (appContext == null || com.taskgullak.app.util.TaskGullakNotificationHelper.isBroadcastAllowedForUser(appContext, notif, isUserBulkActive))
                }
                .distinctBy { notif ->
                    if (notif.type == "new_task" && notif.taskId.isNotBlank()) "task_live_${notif.taskId}" else notif.id
                }
                .sortedByDescending { it.createdAt?.toDate()?.time ?: 0L }
        }.catch { error ->
            Log.w("TaskGullakRepository", "Active broadcasts combine read note: ${error.message}")
            emit(emptyList())
        }
    }

    fun observeUserTransactions(userId: String): Flow<List<WalletTransaction>> {
        val path = "users/$userId/transactions"
        return db.collection("users")
            .document(userId)
            .collection("transactions")
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { querySnapshot ->
                querySnapshot.documents.mapNotNull { doc ->
                    runCatching {
                        val data = doc.data ?: return@mapNotNull null
                        WalletTransaction(
                            id = (data["id"] as? String)?.ifBlank { null } ?: doc.id,
                            userId = (data["userId"] as? String) ?: userId,
                            amount = ((data["amount"] as? Number))?.toLong() ?: 0L,
                            type = (data["type"] as? String) ?: "admin_credit",
                            note = (data["note"] as? String) ?: "",
                            status = (data["status"] as? String) ?: "completed",
                            upiId = (data["upiId"] as? String) ?: "",
                            createdAt = doc.getTimestamp("createdAt"),
                            updatedAt = doc.getTimestamp("updatedAt")
                        )
                    }.getOrNull()
                }
            }
            .catch { error ->
                Log.w("TaskGullakRepository", "User transactions read note ($path): ${error.message}")
                emit(emptyList())
            }
    }

    suspend fun ensureOrCreateProfile(
        fullName: String,
        email: String,
        emailVerified: Boolean,
        explicitUserId: String? = null,
        avatarId: String = "",
        referralCode: String = "",
        referredByCode: String = "",
        referredByUserId: String = "",
        creditReferrerOnLogin: Boolean = false,
        loginEventKey: String = ""
    ): Result<UserProfile> {
        val uid = requireUserId(explicitUserId)
        val docRef = db.collection("users").document(uid)
        val safeName = fullName.trim().ifBlank { "Task Gullak Member" }.take(100)
        val safeEmail = email.trim().ifBlank { "member@taskgullak.app" }.take(150)
        val safeAvatar = avatarId.trim().take(64)
        val safeReferralCode = referralCode.trim().uppercase().ifBlank {
            deriveReferralCodeFromEmail(safeEmail, uid)
        }.take(32)
        val safeReferredByCode = referredByCode.trim().uppercase().take(32)
        val safeReferredByUserId = referredByUserId.trim().take(128)
        return try {
            val existing = docRef.get().await()
            if (existing.exists()) {
                val existingEmail = existing.getString("email").orEmpty()
                val existingName = existing.getString("fullName").orEmpty()
                val existingAvatar = existing.getString("avatarId").orEmpty()
                val existingRefCode = existing.getString("referralCode").orEmpty()
                val existingReferredBy = existing.getString("referredByCode").orEmpty()
                val existingReferredByUid = existing.getString("referredByUserId").orEmpty()
                val updates = mutableMapOf<String, Any>()
                if ((existingEmail.isBlank() || existingEmail == "member@taskgullak.app") && safeEmail != "member@taskgullak.app") {
                    updates["email"] = safeEmail
                    updates["emailVerified"] = emailVerified
                }
                if (existingName.isBlank() && safeName.isNotBlank()) {
                    updates["fullName"] = safeName
                }
                if (existingAvatar.isBlank() && safeAvatar.isNotBlank()) {
                    updates["avatarId"] = safeAvatar
                }
                if (safeReferralCode.isNotBlank() && existingRefCode != safeReferralCode) {
                    updates["referralCode"] = safeReferralCode
                }
                if (safeReferredByCode.isNotBlank() && existingReferredBy != safeReferredByCode) {
                    updates["referredByCode"] = safeReferredByCode
                }
                if (safeReferredByUserId.isNotBlank() && existingReferredByUid != safeReferredByUserId) {
                    updates["referredByUserId"] = safeReferredByUserId
                }
                if (updates.isNotEmpty()) {
                    updates["updatedAt"] = FieldValue.serverTimestamp()
                    runCatching { docRef.update(updates).await() }
                }
                val effectiveReferredByCode = safeReferredByCode.ifBlank { existingReferredBy }
                val effectiveReferredByUid = safeReferredByUserId.ifBlank { existingReferredByUid }
                if ((creditReferrerOnLogin || safeReferredByCode.isNotBlank() || safeReferredByUserId.isNotBlank()) &&
                    (effectiveReferredByCode.isNotBlank() || effectiveReferredByUid.isNotBlank())
                ) {
                    creditReferrerOnReferredUserLogin(
                        referredUserId = uid,
                        referredUserName = existingName.ifBlank { safeName },
                        referredUserEmail = existingEmail.ifBlank { safeEmail },
                        referredByCode = effectiveReferredByCode,
                        referrerUserId = effectiveReferredByUid,
                        loginBonusInr = DEFAULT_REFERRAL_LOGIN_BONUS_INR,
                        loginEventKey = loginEventKey.ifBlank { "initial_login_$uid" }
                    )
                }
                val profile = existing.toObject(
                    UserProfile::class.java,
                    DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                ) ?: UserProfile(
                    id = uid,
                    userId = uid,
                    fullName = safeName,
                    email = safeEmail,
                    emailVerified = emailVerified,
                    avatarId = existingAvatar.ifBlank { safeAvatar },
                    referralCode = existingRefCode.ifBlank { safeReferralCode },
                    referredByCode = effectiveReferredByCode,
                    referredByUserId = effectiveReferredByUid
                )
                val bannedFlag = existing.getBoolean("isBanned") ?: false
                Result.success(
                    profile.copy(
                        isBanned = bannedFlag,
                        avatarId = existingAvatar.ifBlank { safeAvatar },
                        referralCode = existingRefCode.ifBlank { safeReferralCode },
                        referredByCode = effectiveReferredByCode,
                        referredByUserId = effectiveReferredByUid
                    )
                )
            } else {
                val userByEmailSnap = if (safeEmail.isNotBlank()) {
                    runCatching { db.collection("users").whereEqualTo("email", safeEmail).limit(1).get().await() }.getOrNull()
                } else null

                val existingByEmailDoc = userByEmailSnap?.documents?.firstOrNull()
                if (existingByEmailDoc != null && existingByEmailDoc.exists()) {
                    val existingRefCode = existingByEmailDoc.getString("referralCode").orEmpty()
                    val existingName = existingByEmailDoc.getString("fullName").orEmpty()

                    val mergePayload = mutableMapOf<String, Any>(
                        "userId" to uid,
                        "email" to safeEmail,
                        "emailVerified" to true,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                    if (existingName.isBlank() && safeName.isNotBlank()) {
                        mergePayload["fullName"] = safeName
                    }
                    if (existingRefCode.isBlank() && safeReferralCode.isNotBlank()) {
                        mergePayload["referralCode"] = safeReferralCode
                    }

                    existingByEmailDoc.reference.set(mergePayload, com.google.firebase.firestore.SetOptions.merge()).await()
                    docRef.set(mergePayload, com.google.firebase.firestore.SetOptions.merge()).await()

                    val profile = existingByEmailDoc.toObject(
                        UserProfile::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ) ?: UserProfile(
                        id = existingByEmailDoc.id,
                        userId = uid,
                        fullName = safeName,
                        email = safeEmail,
                        emailVerified = true
                    )
                    return Result.success(profile)
                }

                val payload = mutableMapOf<String, Any>(
                    "userId" to uid,
                    "fullName" to safeName,
                    "email" to safeEmail,
                    "walletBalance" to 0L,
                    "completedTasksCount" to 0L,
                    "pendingRewards" to 0L,
                    "emailVerified" to emailVerified,
                    "isBanned" to false,
                    "banReason" to "",
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                if (safeAvatar.isNotBlank()) {
                    payload["avatarId"] = safeAvatar
                }
                if (safeReferralCode.isNotBlank()) {
                    payload["referralCode"] = safeReferralCode
                }
                if (safeReferredByCode.isNotBlank()) {
                    payload["referredByCode"] = safeReferredByCode
                }
                if (safeReferredByUserId.isNotBlank()) {
                    payload["referredByUserId"] = safeReferredByUserId
                }
                docRef.set(payload).await()
                if (safeReferredByCode.isNotBlank() || safeReferredByUserId.isNotBlank()) {
                    creditReferrerOnReferredUserLogin(
                        referredUserId = uid,
                        referredUserName = safeName,
                        referredUserEmail = safeEmail,
                        referredByCode = safeReferredByCode,
                        referrerUserId = safeReferredByUserId,
                        loginBonusInr = DEFAULT_REFERRAL_LOGIN_BONUS_INR,
                        loginEventKey = loginEventKey.ifBlank { "initial_login_$uid" }
                    )
                }
                val created = docRef.get().await().toObject(
                    UserProfile::class.java,
                    DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                ) ?: UserProfile(
                    id = uid,
                    userId = uid,
                    fullName = safeName,
                    email = safeEmail,
                    emailVerified = emailVerified,
                    avatarId = safeAvatar,
                    referralCode = safeReferralCode,
                    referredByCode = safeReferredByCode,
                    referredByUserId = safeReferredByUserId
                )
                Result.success(created)
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docRef.path)
            Result.failure(e)
        }
    }

    suspend fun updateUserAvatar(
        avatarId: String,
        explicitUserId: String? = null
    ): Result<Unit> {
        val uid = requireUserId(explicitUserId)
        val docRef = db.collection("users").document(uid)
        val safeAvatar = avatarId.trim().take(64)
        return try {
            docRef.update(
                mapOf(
                    "avatarId" to safeAvatar,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docRef.path)
            Result.failure(e)
        }
    }

    suspend fun updateUserName(
        fullName: String,
        explicitUserId: String? = null
    ): Result<Unit> {
        val uid = requireUserId(explicitUserId)
        val docRef = db.collection("users").document(uid)
        val safeName = fullName.trim().take(50)
        require(safeName.length in 2..50) { "Name must be between 2 and 50 characters." }
        return try {
            docRef.update(
                mapOf(
                    "fullName" to safeName,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docRef.path)
            Result.failure(e)
        }
    }

    suspend fun getProfileByUserId(userId: String): Result<UserProfile?> {
        val docRef = db.collection("users").document(userId)
        return try {
            val snapshot = docRef.get().await()
            val profile = snapshot.toObject(
                UserProfile::class.java,
                DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
            )
            val bannedFlag = snapshot.getBoolean("isBanned") ?: false
            val avatarIdVal = snapshot.getString("avatarId").orEmpty()
            Result.success(
                profile?.copy(
                    isBanned = bannedFlag,
                    avatarId = avatarIdVal.ifBlank { profile.avatarId }
                )
            )
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.GET, docRef.path)
            Result.failure(e)
        }
    }

    suspend fun updateUserBioAndCustomization(
        bannerId: String,
        username: String,
        bio: String,
        explicitUserId: String? = null
    ): Result<Unit> {
        val uid = requireUserId(explicitUserId)
        val docRef = db.collection("users").document(uid)
        return try {
            docRef.update(
                mapOf(
                    "bannerId" to bannerId.trim().take(64),
                    "username" to username.trim().take(64),
                    "bio" to bio.trim().take(300),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docRef.path)
            Result.failure(e)
        }
    }

    suspend fun submitTaskProof(
        taskId: String,
        taskTitle: String,
        category: String,
        rewardAmount: Long,
        proofText: String,
        userName: String = "",
        userEmail: String = "",
        screenshotBase64: String = "",
        referenceScreenshotUrl: String = "",
        autoVerify: Boolean = false,
        aiVerification: AiTaskVerificationResult? = null,
        explicitUserId: String? = null
    ): Result<String> {
        val uid = requireUserId(explicitUserId)
        val submissionsRef = db.collection("users").document(uid).collection("submissions")
        val docRef = submissionsRef.document()
        val rootSubmissionRef = db.collection("submissions").document(docRef.id)

        val effectiveStatus = when {
            aiVerification != null -> aiVerification.status
            autoVerify -> "verified"
            else -> "pending"
        }
        val effectiveRewardAmount = when {
            aiVerification != null -> aiVerification.creditedRewardInr.coerceIn(0L, 100000L)
            else -> rewardAmount.coerceIn(1L, 100000L)
        }

        return try {
            val payload = mutableMapOf<String, Any>(
                "userId" to uid,
                "taskId" to taskId.take(64).ifBlank { "task_default" },
                "taskTitle" to taskTitle.take(120).ifBlank { "Task" },
                "category" to category.take(60).ifBlank { "General" },
                "rewardAmount" to effectiveRewardAmount,
                "originalRewardAmount" to rewardAmount.coerceIn(1L, 100000L),
                "proofText" to proofText.trim().take(2000).ifBlank { "Screenshot proof uploaded" },
                "status" to effectiveStatus,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            if (userName.isNotBlank()) {
                payload["userName"] = userName.trim().take(100)
            }
            if (userEmail.isNotBlank()) {
                payload["userEmail"] = userEmail.trim().take(150)
            }
            if (screenshotBase64.isNotBlank()) {
                payload["screenshotBase64"] = screenshotBase64.take(700000)
            }
            if (referenceScreenshotUrl.isNotBlank()) {
                payload["referenceScreenshotUrl"] = referenceScreenshotUrl.take(700000)
            }
            if (aiVerification != null) {
                payload["aiVerified"] = true
                payload["aiCompletionPercent"] = aiVerification.completionPercentage.coerceIn(0, 100).toLong()
                payload["aiVerdict"] = aiVerification.aiVerdict.take(100)
                payload["aiSummary"] = aiVerification.aiSummary.take(900)
                payload["matchedTaskName"] = aiVerification.matchedTaskName.take(180)
                payload["adminNote"] = aiVerification.adminNote.take(900)
            }

            var hasWritten = false
            try {
                rootSubmissionRef.set(payload).await()
                hasWritten = true
            } catch (e: Exception) {
                Log.w("TaskGullakRepository", "Root submission write notice: ${e.message}")
            }
            try {
                docRef.set(payload).await()
                hasWritten = true
            } catch (e: Exception) {
                Log.w("TaskGullakRepository", "User subcollection submission write notice: ${e.message}")
            }
            if (!hasWritten) {
                throw IllegalStateException("Failed to record task submission to Firestore.")
            }

            // Update task completedCount, commentItems, and auto-pause when comments/stock are exhausted
            runCatching {
                val taskDocRef = db.collection("tasks").document(taskId)
                val taskSnap = taskDocRef.get().await()
                if (taskSnap.exists()) {
                    val appTitle = taskSnap.getString("title").orEmpty().ifBlank { taskSnap.getString("appName").orEmpty() }
                    val appId = taskSnap.getString("appId").orEmpty()
                    val rawCommentsList = (taskSnap.get("comments") as? List<*>)
                        ?.mapNotNull { it?.toString()?.trim()?.takeIf { s -> s.isNotEmpty() } }
                        .orEmpty()
                    val assignedCommentStr = taskSnap.getString("assignedComment").orEmpty().ifBlank { taskSnap.getString("comment").orEmpty() }

                    val effectiveComments = if (rawCommentsList.isNotEmpty()) {
                        rawCommentsList
                    } else if (assignedCommentStr.isNotBlank()) {
                        listOf(assignedCommentStr)
                    } else {
                        emptyList()
                    }

                    var rawItems = (taskSnap.get("commentItems") as? List<*>)?.mapNotNull { item ->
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
                            updatedAtMillis = (map["updatedAtMillis"] as? Number)?.toLong() ?: 0L
                        )
                    }.orEmpty()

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
                                updatedAtMillis = System.currentTimeMillis()
                            )
                        }
                    }

                    var hasUpdatedComments = false
                    val updatedItems = rawItems.map { item ->
                        if ((item.assignedUser == uid && item.status.equals("reserved", ignoreCase = true)) || (item.commentText == proofText && !item.status.equals("submitted", ignoreCase = true))) {
                            hasUpdatedComments = true
                            item.copy(
                                status = "submitted",
                                submittedAtMillis = System.currentTimeMillis(),
                                updatedAtMillis = System.currentTimeMillis()
                            )
                        } else {
                            item
                        }
                    }

                    val nowMs = System.currentTimeMillis()
                    val remainingAvailable = updatedItems.count { it.isAvailableForPool(nowMs) }
                    val currentTaskDone = taskSnap.getLong("completedCount") ?: 0L
                    val totalQty = ((taskSnap.get("totalQuantity") as? Number) ?: (taskSnap.get("total_quantity") as? Number))?.toInt() ?: rawItems.size.coerceAtLeast(1)
                    val usedQty = ((taskSnap.get("usedQuantity") as? Number) ?: (taskSnap.get("used_quantity") as? Number))?.toInt() ?: 0
                    val newUsed = (usedQty + 1).coerceAtMost(totalQty)
                    val newRem = (totalQty - newUsed).coerceAtLeast(0)

                    val isExhaustedOrNoComments = newRem <= 0 || (rawItems.isNotEmpty() && remainingAvailable <= 0)
                    val newStatus = if (isExhaustedOrNoComments) "paused" else (taskSnap.getString("status") ?: "active")
                    val newActive = if (isExhaustedOrNoComments) false else (taskSnap.getBoolean("active") ?: true)

                    val taskUpdates = mutableMapOf<String, Any>(
                        "completedCount" to (currentTaskDone + 1L),
                        "usedQuantity" to newUsed,
                        "used_quantity" to newUsed,
                        "remainingQuantity" to newRem,
                        "remaining_quantity" to newRem,
                        "status" to newStatus,
                        "active" to newActive,
                        "isActive" to newActive,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                    if (hasUpdatedComments) {
                        taskUpdates["commentItems"] = updatedItems.map { it.toFirestoreMap() }
                    }

                    taskDocRef.update(taskUpdates).await()
                    try {
                        db.collection("offers").document(taskId).update(taskUpdates).await()
                    } catch (_: Exception) {}
                }
            }

            val userRef = db.collection("users").document(uid)
            val userSnap = userRef.get().await()
            if (userSnap.exists()) {
                val currentBalance = userSnap.getLong("walletBalance") ?: 0L
                val currentCompleted = userSnap.getLong("completedTasksCount") ?: 0L
                val currentPending = userSnap.getLong("pendingRewards") ?: 0L
                val rawDailyCount = userSnap.getLong("dailyTasksCompletedCount") ?: 0L
                val lastCompletedTs = userSnap.getTimestamp("lastTaskCompletedTimestamp")
                val nowMs = System.currentTimeMillis()
                val lastTsMs = lastCompletedTs?.toDate()?.time ?: 0L
                val twentyFourHoursMs = 24L * 60L * 60L * 1000L
                val currentEffectiveDaily = if (lastTsMs > 0L && (nowMs - lastTsMs) >= twentyFourHoursMs) 0L else rawDailyCount
                val newDailyCount = currentEffectiveDaily + 1L

                val dailyFields = mapOf(
                    "dailyTasksCompletedCount" to newDailyCount,
                    "lastTaskCompletedTimestamp" to FieldValue.serverTimestamp()
                )

                val updates = when {
                    aiVerification != null && effectiveStatus == "approved" && effectiveRewardAmount > 0L -> {
                        mapOf(
                            "walletBalance" to (currentBalance + effectiveRewardAmount),
                            "completedTasksCount" to (currentCompleted + 1L),
                            "lastCompletedTaskReward" to effectiveRewardAmount,
                            "updatedAt" to FieldValue.serverTimestamp()
                        ) + dailyFields
                    }
                    aiVerification != null && effectiveStatus == "rejected" -> {
                        mapOf(
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    }
                    autoVerify -> {
                        mapOf(
                            "walletBalance" to (currentBalance + rewardAmount),
                            "completedTasksCount" to (currentCompleted + 1L),
                            "lastCompletedTaskReward" to rewardAmount,
                            "updatedAt" to FieldValue.serverTimestamp()
                        ) + dailyFields
                    }
                    else -> {
                        mapOf(
                            "pendingRewards" to (currentPending + rewardAmount),
                            "lastCompletedTaskReward" to rewardAmount,
                            "updatedAt" to FieldValue.serverTimestamp()
                        ) + dailyFields
                    }
                }
                userRef.update(updates).await()

                // Trigger 5% lifetime referral commission to referrer on task completion
                if ((effectiveStatus == "approved" || autoVerify) && (effectiveRewardAmount > 0L || rewardAmount > 0L)) {
                    runCatching {
                        val updatedUserSnap = userRef.get().await()
                        val updatedProfile = updatedUserSnap.toObject(UserProfile::class.java)?.copy(id = uid, userId = uid)
                        if (updatedProfile != null && (updatedProfile.referredByCode.isNotBlank() || updatedProfile.referredByUserId.isNotBlank())) {
                            processReferredUserTaskCompletions(
                                referredProfile = updatedProfile,
                                explicitReferrerUserId = updatedProfile.referredByUserId.takeIf { it.isNotBlank() }
                            )
                        }
                    }
                }

                // Record a WalletTransaction when verification credits reward
                if (aiVerification != null && effectiveStatus == "approved" && effectiveRewardAmount > 0L) {
                    runCatching {
                        val txRef = userRef.collection("transactions").document()
                        val pct = aiVerification.completionPercentage
                        val tierCreditPct = when {
                            pct > 95 -> 100
                            pct >= 90 -> 40
                            pct >= 85 -> 15
                            else -> 10
                        }
                        val txNote = if (pct > 95) {
                            "Verified ($pct% match): $taskTitle (+₹$effectiveRewardAmount full reward)"
                        } else {
                            "Quality Review ($pct% match • $tierCreditPct% credit): $taskTitle (+₹$effectiveRewardAmount)"
                        }
                        txRef.set(
                            mapOf(
                                "userId" to uid,
                                "amount" to effectiveRewardAmount,
                                "type" to "task_reward",
                                "note" to txNote.take(280),
                                "createdAt" to FieldValue.serverTimestamp()
                            )
                        ).await()
                    }
                }
            }
            Result.success(docRef.id)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, docRef.path)
            Result.failure(e)
        }
    }

    suspend fun submitSupportTicket(
        message: String,
        explicitUserId: String? = null
    ): Result<String> {
        val uid = requireUserId(explicitUserId)
        val cleanMsg = message.trim().take(1000)
        if (cleanMsg.isBlank()) {
            return Result.failure(IllegalArgumentException("Please write a support ticket message."))
        }
        return try {
            var userName = ""
            var userEmail = ""
            val userRef = db.collection("users").document(uid)
            val userSnap = runCatching { userRef.get().await() }.getOrNull()
            if (userSnap != null && userSnap.exists()) {
                userName = userSnap.getString("fullName").orEmpty().ifBlank { userSnap.getString("username").orEmpty() }
                userEmail = userSnap.getString("email").orEmpty()
            }
            if (appContext != null) {
                if (userName.isBlank()) {
                    userName = com.taskgullak.app.data.remote.FirebaseEmailDispatchService.getSavedUserName(appContext)
                }
                if (userEmail.isBlank()) {
                    userEmail = com.taskgullak.app.data.remote.FirebaseEmailDispatchService.getSavedUserEmail(appContext)
                }
            }
            if (userName.isBlank()) userName = auth.currentUser?.displayName.orEmpty().ifBlank { "Task Gullak Member" }
            if (userEmail.isBlank()) userEmail = auth.currentUser?.email.orEmpty().ifBlank { "member@taskgullak.app" }

            val walletIdCode = "TG-${uid.take(8).uppercase()}"

            val ticketRef = db.collection("support_tickets").document()
            val ticketData = mapOf(
                "id" to ticketRef.id,
                "ticketId" to ticketRef.id,
                "userId" to uid,
                "userName" to userName,
                "userEmail" to userEmail,
                "walletIdCode" to walletIdCode,
                "message" to cleanMsg,
                "status" to "open",
                "teamReply" to "",
                "adminReply" to "",
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            try {
                ticketRef.set(ticketData).await()
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                Log.w("TaskGullakRepo", "Firestore await failed, trying direct set", e)
                ticketRef.set(ticketData)
            }
            Log.d("TaskGullakRepo", "Successfully submitted support ticket ${ticketRef.id} for user $uid")
            Result.success(ticketRef.id)
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.e("TaskGullakRepo", "Error submitting support ticket", e)
            Result.failure(e)
        }
    }

    fun observeUserSupportTickets(explicitUserId: String? = null): Flow<List<SupportTicket>> {
        val uid = auth.currentUser?.uid ?: explicitUserId.orEmpty()
        if (uid.isBlank()) return kotlinx.coroutines.flow.flowOf(emptyList())
        return db.collection("support_tickets")
            .whereEqualTo("userId", uid)
            .snapshots()
            .map { snapshot ->
                snapshot.documents.mapNotNull { doc ->
                    doc.toObject(SupportTicket::class.java)?.copy(id = doc.id)
                }.sortedByDescending { it.createdAt }
            }
            .catch { e ->
                Log.e("TaskGullakRepo", "Error observing support tickets", e)
                emit(emptyList())
            }
    }

    suspend fun removeReferralCodeForUser(userId: String): Result<Unit> {
        val uid = requireUserId(userId)
        return try {
            db.collection("users").document(uid).update(
                mapOf(
                    "referredByCode" to "",
                    "referredByUserId" to "",
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun logSupportBotChatMessage(userId: String, message: Map<String, Any>): Result<Unit> {
        val uid = requireUserId(userId)
        return try {
            val chatRef = db.collection("support_bot_chats")
                .document(uid)
                .collection("messages")
                .document()
            chatRef.set(message + ("userId" to uid)).await()
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    fun observeSupportBotChatMessages(userId: String): Flow<List<SupportBotMessage>> {
        val uid = requireUserId(userId)
        val cutoffMillis = System.currentTimeMillis() - 86_400_000L
        return db.collection("support_bot_chats")
            .document(uid)
            .collection("messages")
            .orderBy("createdAt", Query.Direction.ASCENDING)
            .snapshots()
            .map { snap ->
                snap.documents.mapNotNull { doc ->
                    val msg = doc.toObject(SupportBotMessage::class.java)?.copy(id = doc.id)
                    val time = msg?.createdAt?.toDate()?.time ?: System.currentTimeMillis()
                    if (time >= cutoffMillis) msg else null
                }
            }
            .catch { emit(emptyList()) }
    }

    fun observeLiveReferralSummary(explicitUserId: String? = null): Flow<com.taskgullak.app.data.remote.ReferralSummaryState> {
        val uid = auth.currentUser?.uid ?: explicitUserId.orEmpty()
        if (uid.isBlank()) {
            return kotlinx.coroutines.flow.flowOf(com.taskgullak.app.data.remote.ReferralSummaryState(referralCode = "", referralLink = ""))
        }
        val userFlow = db.collection("users").document(uid).snapshots()
        val friendsByUidFlow = db.collection("users").whereEqualTo("referredByUserId", uid).snapshots()
        val commsFlow = db.collection("users").document(uid).collection("transactions").whereEqualTo("type", "referral_commission").snapshots()

        return combine(userFlow, friendsByUidFlow, commsFlow) { userSnap, friendsSnap, commsSnap ->
            val myCode = userSnap.getString("referralCode").orEmpty()
            val referredBy = userSnap.getString("referredByCode").orEmpty()
            val bonusEarned = (userSnap.getLong("totalReferralBonusEarned") ?: 0L).toDouble()
            val lifetimeEarned = (userSnap.getLong("totalLifetimeCommissionEarned") ?: userSnap.getLong("referralCommissionEarned") ?: 0L).toDouble()
            val link = "${com.taskgullak.app.data.remote.FirebaseEmailDispatchService.REFERRAL_DOMAIN_BASE}$myCode"

            // Map total commission transactions by referred friend name/email/ID
            val commsMap = mutableMapOf<String, Double>()
            commsSnap.documents.forEach { doc ->
                val amt = (doc.getLong("amount") ?: 0L).toDouble()
                val note = doc.getString("note").orEmpty()
                val referredId = doc.getString("referredUserId").orEmpty()
                if (referredId.isNotBlank()) {
                    commsMap[referredId] = (commsMap[referredId] ?: 0.0) + amt
                } else if (note.contains(":")) {
                    val namePart = note.substringAfter(":").substringBefore("completed").trim()
                    if (namePart.isNotBlank()) {
                        commsMap[namePart.lowercase()] = (commsMap[namePart.lowercase()] ?: 0.0) + amt
                    }
                }
            }

            val friendsList = friendsSnap.documents.mapNotNull { fDoc ->
                val fName = fDoc.getString("fullName").orEmpty().ifBlank { fDoc.getString("username").orEmpty().ifBlank { "Gullak Member" } }
                val fEmail = fDoc.getString("email").orEmpty()
                val fCode = fDoc.getString("referredByCode").orEmpty()
                val fTasks = (fDoc.getLong("completedTasksCount") ?: 0L).toInt()

                val commFromDoc = (fDoc.getDouble("commissionGeneratedForReferrer") ?: fDoc.getLong("commissionGeneratedForReferrer")?.toDouble()) ?: 0.0
                val commFromTx = commsMap[fDoc.id] ?: commsMap[fName.lowercase()] ?: commsMap[fEmail.lowercase()] ?: 0.0
                val commCalculated = (fTasks * 10.0 * 0.01) // 1% of task reward
                val finalComm = maxOf(commFromDoc, commFromTx, commCalculated)

                com.taskgullak.app.data.remote.ReferralFriendRecord(
                    name = fName,
                    email = fEmail,
                    joinedAtLabel = if (fCode.isNotBlank()) "Joined via $fCode" else "Joined Member",
                    tasksCompleted = fTasks,
                    lifetimeCommissionEarned = finalComm
                )
            }.sortedByDescending { it.tasksCompleted }

            com.taskgullak.app.data.remote.ReferralSummaryState(
                referralCode = myCode,
                referralLink = link,
                perReferralBonus = 5,
                friendBonusAfterFirstWithdraw = 5,
                lifetimeCommissionPercent = 1,
                totalReferredFriends = friendsList.size,
                totalReferralBonusEarned = bonusEarned,
                totalLifetimeCommissionEarned = if (lifetimeEarned > 0.0) lifetimeEarned else friendsList.sumOf { it.lifetimeCommissionEarned },
                referredByCode = referredBy,
                referredFriends = friendsList
            )
        }.catch { e ->
            Log.e("TaskGullakRepo", "Error observing referral summary", e)
            emit(com.taskgullak.app.data.remote.ReferralSummaryState(referralCode = "", referralLink = ""))
        }
    }

    suspend fun cancelBulkModRequest(explicitUserId: String? = null): Result<String> {
        val uid = runCatching { requireUserId(explicitUserId) }.getOrDefault(explicitUserId.orEmpty())
        if (uid.isBlank()) return Result.failure(IllegalStateException("User not logged in"))

        val userRef = db.collection("users").document(uid)
        runCatching {
            userRef.set(mapOf("bulkStatus" to "none", "updatedAt" to FieldValue.serverTimestamp()), com.google.firebase.firestore.SetOptions.merge()).await()
        }

        runCatching {
            val pm = db.collection("bulk_mod_requests").whereEqualTo("userId", uid).whereIn("status", listOf("pending", "requested")).get().await()
            pm.documents.forEach { it.reference.delete().await() }
            val pq = db.collection("bulkRequests").whereEqualTo("userId", uid).whereIn("status", listOf("pending", "requested")).get().await()
            pq.documents.forEach { it.reference.delete().await() }
            db.collection("support_tickets").document("bulk_$uid").delete().await()
        }
        return Result.success("Bulk Mode request cancelled.")
    }

    suspend fun updateBulkModRequest(reason: String, deviceCount: Int, explicitUserId: String? = null): Result<String> {
        val uid = runCatching { requireUserId(explicitUserId) }.getOrDefault(explicitUserId.orEmpty())
        if (uid.isBlank()) return Result.failure(IllegalStateException("User not logged in"))
        val safeDeviceCount = deviceCount.coerceIn(1, 100)
        
        runCatching {
            db.collection("users").document(uid).set(mapOf("bulkDeviceCount" to safeDeviceCount, "updatedAt" to FieldValue.serverTimestamp()), com.google.firebase.firestore.SetOptions.merge()).await()
            
            val pm = db.collection("bulk_mod_requests").whereEqualTo("userId", uid).whereIn("status", listOf("pending", "requested")).get().await()
            pm.documents.forEach { it.reference.update(mapOf("reason" to reason, "deviceCount" to safeDeviceCount, "approvedLimit" to safeDeviceCount, "updatedAt" to FieldValue.serverTimestamp())).await() }
            
            val pq = db.collection("bulkRequests").whereEqualTo("userId", uid).whereIn("status", listOf("pending", "requested")).get().await()
            pq.documents.forEach { it.reference.update(mapOf("note" to reason, "reason" to reason, "requestData.requestedCount" to safeDeviceCount, "requestData.deviceCount" to safeDeviceCount, "updatedAt" to FieldValue.serverTimestamp())).await() }
            
            db.collection("support_tickets").document("bulk_$uid").update(mapOf("message" to "🔥 [BULK MODE APPLICATION — $safeDeviceCount Devices]\nReason: $reason", "updatedAt" to FieldValue.serverTimestamp())).await()
        }
        return Result.success("Request updated.")
    }

    suspend fun submitBulkModRequest(
        reason: String,
        deviceCount: Int,
        explicitUserId: String? = null
    ): Result<String> {
        val uid = runCatching { requireUserId(explicitUserId) }.getOrDefault(explicitUserId.orEmpty())
        if (uid.isBlank()) {
            return Result.failure(IllegalStateException("User not logged in"))
        }

        val cleanReason = reason.trim().take(1000)
        val safeDeviceCount = deviceCount.coerceIn(1, 100)
        if (cleanReason.isBlank()) {
            return Result.failure(IllegalArgumentException("Please specify why you need Bulk Mod status."))
        }

        val currentUser = auth.currentUser
        val userRef = db.collection("users").document(uid)

        val userName = currentUser?.displayName?.takeIf { it.isNotBlank() }
            ?: runCatching { userRef.get().await().getString("fullName") }.getOrNull()?.takeIf { it.isNotBlank() }
            ?: "Task Gullak Member"

        val userEmail = currentUser?.email?.takeIf { it.isNotBlank() }
            ?: runCatching { userRef.get().await().getString("email") }.getOrNull()?.takeIf { it.isNotBlank() }
            ?: "member@taskgullak.app"

        val reqRef = db.collection("bulk_mod_requests").document()
        val payload = mapOf(
            "id" to reqRef.id,
            "userId" to uid,
            "userName" to userName,
            "userEmail" to userEmail,
            "reason" to cleanReason,
            "deviceCount" to safeDeviceCount,
            "approvedLimit" to safeDeviceCount,
            "status" to "pending",
            "adminNote" to "",
            "createdAt" to FieldValue.serverTimestamp(),
            "updatedAt" to FieldValue.serverTimestamp()
        )

        val modResult = runCatching { reqRef.set(payload).await() }

        runCatching {
            userRef.set(
                mapOf(
                    "bulkStatus" to "pending",
                    "bulkDeviceCount" to safeDeviceCount,
                    "updatedAt" to FieldValue.serverTimestamp()
                ),
                com.google.firebase.firestore.SetOptions.merge()
            ).await()
        }

        runCatching {
            val ticketRef = db.collection("support_tickets").document("bulk_$uid")
            ticketRef.set(
                mapOf(
                    "ticketId" to ticketRef.id,
                    "userId" to uid,
                    "userName" to userName,
                    "userEmail" to userEmail,
                    "walletIdCode" to "TG-${uid.take(8).uppercase()}",
                    "message" to "🔥 [BULK MODE APPLICATION — $safeDeviceCount Devices]\nReason: $cleanReason",
                    "status" to "open",
                    "type" to "bulk_application",
                    "deviceCount" to safeDeviceCount,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
        }

        return Result.success(reqRef.id)
    }

    fun observeUserBulkModRequest(explicitUserId: String? = null): Flow<BulkModRequest?> {
        val uid = auth.currentUser?.uid ?: explicitUserId.orEmpty()
        if (uid.isBlank()) return kotlinx.coroutines.flow.flowOf(null)

        val currentUserEmail = auth.currentUser?.email.orEmpty().ifBlank {
            if (appContext != null) com.taskgullak.app.data.remote.FirebaseEmailDispatchService.getSavedUserEmail(appContext) else ""
        }.trim().lowercase()

        val userDocFlow = db.collection("users").document(uid).snapshots()
        val modReqFlow = if (currentUserEmail.isNotBlank()) {
            combine(
                db.collection("bulk_mod_requests").whereEqualTo("userId", uid).snapshots().map { it.documents }.catch { emit(emptyList()) },
                db.collection("bulk_mod_requests").whereEqualTo("userEmail", currentUserEmail).snapshots().map { it.documents }.catch { emit(emptyList()) }
            ) { a, b -> (a + b).distinctBy { it.id } }
        } else {
            db.collection("bulk_mod_requests").whereEqualTo("userId", uid).snapshots().map { it.documents }.catch { emit(emptyList()) }
        }

        val bulkReqFlow = if (currentUserEmail.isNotBlank()) {
            combine(
                db.collection("bulkRequests").whereEqualTo("userId", uid).snapshots().map { it.documents }.catch { emit(emptyList()) },
                db.collection("bulkRequests").whereEqualTo("userEmail", currentUserEmail).snapshots().map { it.documents }.catch { emit(emptyList()) }
            ) { a, b -> (a + b).distinctBy { it.id } }
        } else {
            db.collection("bulkRequests").whereEqualTo("userId", uid).snapshots().map { it.documents }.catch { emit(emptyList()) }
        }

        return combine(userDocFlow, modReqFlow, bulkReqFlow) { doc, modDocs, bulkDocs ->
            // User document missing (account not in Firebase) or reset by admin -> start fresh: Normal Mode + apply form.
            if (doc == null || !doc.exists()) return@combine null
            val isBulkMode = doc.getBoolean("bulkMode") == true
            val rawBulkStatus = doc.getString("bulkStatus").orEmpty().trim().lowercase()
            val docBulkStatus = rawBulkStatus.ifBlank { if (isBulkMode) "active" else "none" }

            // Only the user document decides. Old request documents never re-activate Bulk Mode.
            val isApproved = docBulkStatus == "approved" || docBulkStatus == "active" || docBulkStatus == "accepted"

            val finalStatus = when {
                isApproved -> "approved"
                docBulkStatus == "pending" || docBulkStatus == "requested" -> "pending"
                else -> docBulkStatus
            }

            val deviceCount = doc?.getLong("bulkDeviceCount")?.toInt() ?: 2

            if (finalStatus == "none" && !isApproved) null
            else BulkModRequest(
                id = doc?.id ?: uid,
                userId = uid,
                userName = doc?.getString("fullName") ?: "",
                userEmail = doc?.getString("email") ?: "",
                deviceCount = deviceCount,
                approvedLimit = deviceCount,
                status = finalStatus,
                createdAt = doc?.getTimestamp("createdAt")
            )
        }.catch { emit(null) }
    }

    fun observeBulkAllocations(offerId: String, explicitUserId: String? = null): Flow<List<BulkCommentAllocation>> {
        val uid = requireUserId(explicitUserId)
        if (uid.isBlank() || offerId.isBlank()) return kotlinx.coroutines.flow.flowOf(emptyList())
        val variants = com.taskgullak.app.data.model.buildUserIdVariants(uid).toList()
        return db.collection("bulk_comment_allocations")
            .whereEqualTo("offerId", offerId)
            .snapshots()
            .map { snap ->
                snap.documents.mapNotNull { doc ->
                    val docUid = doc.getString("userId").orEmpty()
                    if (docUid !in variants) return@mapNotNull null
                    val st = doc.getString("status").orEmpty().ifBlank { "taken" }.lowercase()
                    if (st == "submitted" || st == "returned" || st == "released" || st == "cancelled") return@mapNotNull null
                    BulkCommentAllocation(
                        id = doc.id,
                        userId = docUid,
                        offerId = doc.getString("offerId").orEmpty().ifBlank { offerId },
                        commentId = doc.getString("commentId").orEmpty(),
                        commentText = doc.getString("commentText").orEmpty(),
                        deviceIndex = (doc.getLong("deviceIndex") ?: 1L).toInt(),
                        status = st,
                        takenAt = doc.getTimestamp("takenAt") ?: doc.getTimestamp("allocatedAt"),
                        returnedAt = doc.getTimestamp("returnedAt")
                    )
                }.sortedBy { it.deviceIndex }
            }
            .catch { emit(emptyList()) }
    }

    fun observeAllUserBulkAllocations(explicitUserId: String? = null): Flow<List<BulkCommentAllocation>> {
        val uid = requireUserId(explicitUserId)
        if (uid.isBlank()) return kotlinx.coroutines.flow.flowOf(emptyList())
        val variants = com.taskgullak.app.data.model.buildUserIdVariants(uid).take(10)
        return db.collection("bulk_comment_allocations")
            .whereIn("userId", variants.ifEmpty { listOf(uid) })
            .snapshots()
            .map { snap ->
                snap.documents.mapNotNull { doc ->
                    val st = doc.getString("status").orEmpty().ifBlank { "taken" }.lowercase()
                    if (st == "submitted" || st == "returned" || st == "released" || st == "cancelled") return@mapNotNull null
                    BulkCommentAllocation(
                        id = doc.id,
                        userId = doc.getString("userId").orEmpty(),
                        offerId = doc.getString("offerId").orEmpty(),
                        commentId = doc.getString("commentId").orEmpty(),
                        commentText = doc.getString("commentText").orEmpty(),
                        deviceIndex = (doc.getLong("deviceIndex") ?: 1L).toInt(),
                        status = st,
                        takenAt = doc.getTimestamp("takenAt") ?: doc.getTimestamp("allocatedAt"),
                        returnedAt = doc.getTimestamp("returnedAt")
                    )
                }.sortedBy { it.deviceIndex }
            }
            .catch { emit(emptyList()) }
    }

    suspend fun returnBulkComment(allocationId: String): Result<Unit> {
        if (allocationId.isBlank()) return Result.success(Unit)
        return try {
            val allocRef = db.collection("bulk_comment_allocations").document(allocationId)
            val allocSnap = allocRef.get().await()
            if (allocSnap.exists()) {
                val commentId = allocSnap.getString("commentId").orEmpty()
                allocRef.update(
                    mapOf(
                        "status" to "returned",
                        "returnedAt" to FieldValue.serverTimestamp()
                    )
                ).await()

                if (commentId.isNotBlank()) {
                    runCatching {
                        db.collection("task_comments").document(commentId).update(
                            mapOf(
                                "status" to "available",
                                "assignedUser" to ""
                            )
                        ).await()
                    }
                }
            }
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun allocateBulkCommentsForTask(
        task: AvailableTask,
        count: Int,
        explicitUserId: String? = null
    ): Result<List<BulkCommentAllocation>> {
        val uid = runCatching { requireUserId(explicitUserId) }.getOrDefault(explicitUserId.orEmpty())
        if (uid.isBlank()) return Result.failure(IllegalStateException("User not logged in"))

        val userRef = db.collection("users").document(uid)
        val userSnap = userRef.get().await()
        if (userSnap.exists()) {
            val rawDailyCount = userSnap.getLong("dailyTasksCompletedCount") ?: 0L
            val lastCompletedTs = userSnap.getTimestamp("lastTaskCompletedTimestamp")
            val nowMs = System.currentTimeMillis()
            val lastTsMs = lastCompletedTs?.toDate()?.time ?: 0L
            val twentyFourHoursMs = 24L * 60L * 60L * 1000L
            val effectiveDaily = if (lastTsMs > 0L && (nowMs - lastTsMs) >= twentyFourHoursMs) 0L else rawDailyCount
            if (effectiveDaily >= 5L) {
                return Result.failure(IllegalStateException("Daily Limit Reached (Max 5 tasks per day). Please try again tomorrow!"))
            }
        }
        
        val safeCount = count.coerceAtLeast(1)
        val taskDocRef = db.collection("tasks").document(task.id)
        val offerDocRef = db.collection("offers").document(task.id)
        val allocatedComments = mutableListOf<String>()
        val allocatedIds = mutableListOf<String>()

        try {
            db.runTransaction { tx ->
                allocatedComments.clear()
                allocatedIds.clear()
                val snap = tx.get(taskDocRef)
                if (!snap.exists()) throw IllegalStateException("Task does not exist")
                val totalQty = ((snap.get("totalQuantity") as? Number) ?: (snap.get("total_quantity") as? Number))?.toInt() ?: task.totalQuantity
                val usedQty = ((snap.get("usedQuantity") as? Number) ?: (snap.get("used_quantity") as? Number))?.toInt() ?: task.usedQuantity
                val currentRem = ((snap.get("remainingQuantity") as? Number) ?: (snap.get("remaining_quantity") as? Number))?.toInt() ?: (totalQty - usedQty)

                val nowMs = System.currentTimeMillis()
                val durationMins = snap.getLong("durationMinutes") ?: 15L
                val durationMs = durationMins * 60_000L

                val rawItems = TaskCommentClaimRepository.parseCommentItemsFromSnap(snap, task.id, nowMs)
                val rawWaitingQueue = TaskCommentClaimRepository.parseWaitingQueueFromSnap(snap)

                // 1. Run Lazy Expiry & Auto-Pass inside Transaction
                val (items, waitingQueue, _) = TaskCommentClaimRepository.runLazyExpiryAndAutoPass(rawItems, rawWaitingQueue, nowMs, durationMs)

                // 2. Filter available comments (status == "available")
                val pickedIndices = pickFreeCommentIndices(items, nowMs, minOf(safeCount, currentRem.coerceAtLeast(0)))
                if (pickedIndices.isEmpty()) {
                    throw IllegalStateException("No comments available right now")
                }
                val allocableCount = pickedIndices.size

                for (idx in pickedIndices) {
                    val orig = items[idx]
                    val updated = orig.copy(
                        status = "reserved_bulk",
                        assignedUser = uid,
                        assignedMode = "bulk",
                        claimedAtMillis = nowMs,
                        claimExpiresAtMillis = 0L, // Bulk: no timer
                        updatedAtMillis = nowMs
                    )
                    items[idx] = updated
                    allocatedComments.add(updated.commentText)
                    allocatedIds.add(updated.id)
                }

                val patch = TaskCommentClaimRepository.buildTaskUpdatePatch(
                    items = items,
                    waitingQueue = waitingQueue,
                    currentStatus = snap.getString("status") ?: "active",
                    currentActive = snap.getBoolean("active") ?: true,
                    forcePaused = snap.getBoolean("forcePaused") == true || snap.getString("pauseMode")?.equals("force", ignoreCase = true) == true,
                    pauseMode = snap.getString("pauseMode").orEmpty(),
                    nowMs = nowMs
                )
                tx.update(taskDocRef, patch)
                try { tx.update(offerDocRef, patch) } catch (ignored: Exception) {}
                true
            }.await()
        } catch (e: Exception) {
            val msg = e.message.orEmpty()
            if (msg.contains("No more comments left") || msg.contains("Stock exhausted") || (msg.contains("Only ") && msg.contains("remaining"))) {
                return Result.failure(IllegalStateException("No more comments left"))
            }
            return Result.failure(e)
        }

        val allocations = mutableListOf<BulkCommentAllocation>()
        val batch = db.batch()

        for (i in 1..allocatedComments.size) {
            val commentText = allocatedComments[i - 1]
            val commentId = allocatedIds.getOrElse(i - 1) { "" }
            val allocDoc = db.collection("bulk_comment_allocations").document()
            val payload = mapOf(
                "id" to allocDoc.id,
                "userId" to uid,
                "offerId" to task.id,
                "taskTitle" to task.title,
                "commentId" to commentId,
                "commentText" to commentText,
                "deviceIndex" to i,
                "status" to "taken",
                "allocatedAt" to FieldValue.serverTimestamp()
            )
            batch.set(allocDoc, payload)
            allocations.add(
                BulkCommentAllocation(
                    id = allocDoc.id,
                    userId = uid,
                    offerId = task.id,
                    commentId = commentId,
                    commentText = commentText,
                    deviceIndex = i
                )
            )
        }
        return try {
            batch.commit().await()
            Result.success(allocations)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun returnBulkCommentAllocation(
        allocation: BulkCommentAllocation,
        task: AvailableTask,
        explicitUserId: String? = null
    ): Result<Unit> = runCatching {
        val uid = runCatching { requireUserId(explicitUserId) }.getOrDefault(explicitUserId.orEmpty())
        if (uid.isBlank()) throw IllegalStateException("User not logged in")
        val variants = com.taskgullak.app.data.model.buildUserIdVariants(uid)

        // 1. Transactionally return ONLY the selected comment to available pool in Firestore first
        val taskDocRef = db.collection("tasks").document(task.id)
        val offerDocRef = db.collection("offers").document(task.id)
        val nowMs = System.currentTimeMillis()
        var releasedCommentId = allocation.commentId

        db.runTransaction { tx ->
            val snap = tx.get(taskDocRef)
            if (!snap.exists()) return@runTransaction true

            val durationMins = snap.getLong("durationMinutes") ?: 15L
            val durationMs = durationMins * 60_000L

            val rawItems = TaskCommentClaimRepository.parseCommentItemsFromSnap(snap, task.id, nowMs)
            val rawWaitingQueue = TaskCommentClaimRepository.parseWaitingQueueFromSnap(snap)

            val (items, waitingQueue, _) = TaskCommentClaimRepository.runLazyExpiryAndAutoPass(rawItems, rawWaitingQueue, nowMs, durationMs)

            val notSubmitted = { c: TaskCommentItem -> !c.status.equals("submitted", ignoreCase = true) && c.submittedAtMillis == 0L }
            var matchIdx = -1
            if (allocation.commentId.isNotBlank()) {
                matchIdx = items.indexOfFirst { it.id == allocation.commentId && it.assignedUser in variants && notSubmitted(it) }
            }
            if (matchIdx < 0) {
                matchIdx = items.indexOfLast {
                    it.commentText.trim().equals(allocation.commentText.trim(), ignoreCase = true) &&
                    (it.status.equals("reserved_bulk", ignoreCase = true) || it.status.equals("taken", ignoreCase = true)) &&
                    it.assignedUser in variants &&
                    notSubmitted(it)
                }
            }

            if (matchIdx >= 0) {
                releasedCommentId = items[matchIdx].id
                items[matchIdx] = items[matchIdx].copy(
                    status = "available",
                    assignedUser = "",
                    assignedMode = "",
                    claimedAtMillis = 0L,
                    claimExpiresAtMillis = 0L,
                    updatedAtMillis = nowMs
                )
            }

            val patch = TaskCommentClaimRepository.buildTaskUpdatePatch(
                items = items,
                waitingQueue = waitingQueue,
                currentStatus = snap.getString("status") ?: "active",
                currentActive = snap.getBoolean("active") ?: true,
                forcePaused = snap.getBoolean("forcePaused") == true || snap.getString("pauseMode")?.equals("force", ignoreCase = true) == true,
                pauseMode = snap.getString("pauseMode").orEmpty(),
                nowMs = nowMs
            )

            tx.update(taskDocRef, patch)
            try { tx.update(offerDocRef, patch) } catch (_: Exception) {}
            true
        }.await()

        // 2. Delete ONLY the returned allocation document from bulk_comment_allocations
        if (allocation.id.isNotBlank() && !allocation.id.startsWith("alloc_")) {
            runCatching {
                db.collection("bulk_comment_allocations").document(allocation.id).delete().await()
            }
        }
        runCatching {
            val docs = db.collection("bulk_comment_allocations")
                .whereEqualTo("offerId", task.id)
                .get().await()
            var deletedMatchingSlot = false
            for (doc in docs.documents) {
                val docUid = doc.getString("userId").orEmpty()
                if (docUid !in variants) continue
                val cId = doc.getString("commentId").orEmpty()
                val cTxt = doc.getString("commentText").orEmpty()
                val devIdx = (doc.getLong("deviceIndex") ?: -1L).toInt()
                val matchesById = (doc.id == allocation.id) || (releasedCommentId.isNotBlank() && cId == releasedCommentId)
                val matchesBySlotAndText = !deletedMatchingSlot &&
                    releasedCommentId.isBlank() &&
                    (devIdx == allocation.deviceIndex || cTxt.trim().equals(allocation.commentText.trim(), ignoreCase = true))
                if (matchesById || matchesBySlotAndText) {
                    deletedMatchingSlot = true
                    doc.reference.delete().await()
                }
            }
        }
    }

    suspend fun submitBulkTaskProofs(
        task: AvailableTask,
        allocations: List<BulkCommentAllocation>,
        deviceScreenshots: Map<Int, String>,
        explicitUserId: String? = null
    ): Result<Int> {
        val uid = runCatching { requireUserId(explicitUserId) }.getOrDefault(explicitUserId.orEmpty())
        if (uid.isBlank()) return Result.failure(IllegalStateException("User not logged in"))
        if (allocations.isEmpty()) return Result.failure(IllegalArgumentException("No allocations specified"))

        var userFullName = ""
        var userEmail = ""
        runCatching {
            val userSnap = db.collection("users").document(uid).get().await()
            if (userSnap.exists()) {
                userFullName = userSnap.getString("fullName") ?: userSnap.getString("username") ?: ""
                userEmail = userSnap.getString("email") ?: ""
            }
        }

        val batch = db.batch()
        var submittedCount = 0

        for (alloc in allocations) {
            val screenshotBase64 = deviceScreenshots[alloc.deviceIndex].orEmpty()
            val subRef = db.collection("submissions").document()
            val proofTextValue = "Bulk Execution Device #${alloc.deviceIndex}: ${alloc.commentText}"
            val subPayload = mapOf(
                "id" to subRef.id,
                "userId" to uid,
                "userName" to userFullName,
                "userEmail" to userEmail,
                "taskId" to task.id,
                "taskTitle" to "${task.title} (Device #${alloc.deviceIndex})",
                "category" to task.category.ifBlank { "Task" },
                "rewardAmount" to task.rewardInr,
                "originalRewardAmount" to task.rewardInr,
                "proofText" to proofTextValue,
                "proofMessage" to proofTextValue,
                "commentText" to alloc.commentText,
                "commentId" to alloc.commentId,
                "screenshotBase64" to screenshotBase64,
                "status" to "pending",
                "isBulk" to true,
                "deviceIndex" to alloc.deviceIndex,
                "totalReservedCount" to allocations.size,
                "bulkProgressText" to "${alloc.deviceIndex}/${allocations.size}",
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            batch.set(subRef, subPayload)

            val allocRef = db.collection("bulk_comment_allocations").document(alloc.id)
            batch.update(allocRef, mapOf("status" to "submitted", "submittedAt" to FieldValue.serverTimestamp()))
            submittedCount++
        }

        return try {
            batch.commit().await()
            // lock the submitted comments for ever (status "submitted") so nobody else can get them and the Admin Panel shows them as Completed
            runCatching {
                val taskRef = db.collection("tasks").document(task.id)
                val offerRef = db.collection("offers").document(task.id)
                db.runTransaction { tx ->
                    val snap = tx.get(taskRef)
                    if (!snap.exists()) return@runTransaction false
                    val nowMs = System.currentTimeMillis()
                    val durationMins = snap.getLong("durationMinutes") ?: 15L
                    val durationMs = durationMins * 60_000L

                    val rawItems = TaskCommentClaimRepository.parseCommentItemsFromSnap(snap, task.id, nowMs)
                    val rawWaitingQueue = TaskCommentClaimRepository.parseWaitingQueueFromSnap(snap)
                    val (items, waitingQueue, _) = TaskCommentClaimRepository.runLazyExpiryAndAutoPass(rawItems, rawWaitingQueue, nowMs, durationMs)

                    val variants = com.taskgullak.app.data.model.buildUserIdVariants(uid)
                    var changed = false
                    val updated = items.map { item ->
                        val hit = item.assignedUser in variants && !item.status.equals("submitted", ignoreCase = true) && allocations.any { a ->
                            (a.commentId.isNotBlank() && a.commentId == item.id) ||
                                (a.commentId.isBlank() && a.commentText.trim().equals(item.commentText.trim(), ignoreCase = true))
                        }
                        if (hit) {
                            changed = true
                            item.copy(status = "submitted", submittedAtMillis = nowMs, updatedAtMillis = nowMs)
                        } else {
                            item
                        }
                    }
                    if (changed) {
                        val patch = TaskCommentClaimRepository.buildTaskUpdatePatch(
                            items = updated,
                            waitingQueue = waitingQueue,
                            currentStatus = snap.getString("status") ?: "active",
                            currentActive = snap.getBoolean("active") ?: true,
                            forcePaused = snap.getBoolean("forcePaused") == true || snap.getString("pauseMode")?.equals("force", ignoreCase = true) == true,
                            pauseMode = snap.getString("pauseMode").orEmpty(),
                            nowMs = nowMs
                        )
                        tx.update(taskRef, patch)
                        try { tx.update(offerRef, patch) } catch (_: Exception) {}
                    }
                    changed
                }.await()
            }
            runCatching {
                val userRef = db.collection("users").document(uid)
                val userSnap = userRef.get().await()
                if (userSnap.exists()) {
                    val rawDailyCount = userSnap.getLong("dailyTasksCompletedCount") ?: 0L
                    val lastCompletedTs = userSnap.getTimestamp("lastTaskCompletedTimestamp")
                    val nowMs = System.currentTimeMillis()
                    val lastTsMs = lastCompletedTs?.toDate()?.time ?: 0L
                    val twentyFourHoursMs = 24L * 60L * 60L * 1000L
                    val currentEffectiveDaily = if (lastTsMs > 0L && (nowMs - lastTsMs) >= twentyFourHoursMs) 0L else rawDailyCount
                    userRef.update(
                        mapOf(
                            "dailyTasksCompletedCount" to (currentEffectiveDaily + 1L),
                            "lastTaskCompletedTimestamp" to FieldValue.serverTimestamp()
                        )
                    ).await()
                }
            }
            Result.success(submittedCount)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun submitBulkTaskAppeal(
        taskId: String,
        taskTitle: String,
        requestedDeviceCount: Int,
        requestedRewardInr: Long,
        reason: String,
        explicitUserId: String? = null
    ): Result<String> {
        val uid = runCatching { requireUserId(explicitUserId) }.getOrDefault(explicitUserId.orEmpty())
        if (uid.isBlank()) return Result.failure(IllegalStateException("User not logged in"))

        val userRef = db.collection("users").document(uid)
        val userSnap = userRef.get().await()
        val userName = userSnap.getString("fullName") ?: userSnap.getString("username") ?: ""
        val userEmail = userSnap.getString("email") ?: ""

        val appealRef = db.collection("bulk_task_appeals").document()
        val payload = mapOf(
            "id" to appealRef.id,
            "userId" to uid,
            "userName" to userName,
            "userEmail" to userEmail,
            "taskId" to taskId,
            "taskTitle" to taskTitle,
            "requestType" to "price_increase",
            "requestedDeviceCount" to requestedDeviceCount,
            "requestedRewardInr" to requestedRewardInr,
            "reason" to reason,
            "status" to "pending",
            "createdAt" to FieldValue.serverTimestamp(),
            "updatedAt" to FieldValue.serverTimestamp()
        )

        return try {
            appealRef.set(payload).await()
            Result.success(appealRef.id)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun submitBulkModeChangeRequest(
        requestType: String, // "increase_limit", "decrease_limit", "exit_bulk_mode"
        requestedDeviceCount: Int,
        reason: String,
        explicitUserId: String? = null
    ): Result<String> {
        val uid = runCatching { requireUserId(explicitUserId) }.getOrDefault(explicitUserId.orEmpty())
        if (uid.isBlank()) return Result.failure(IllegalStateException("User not logged in"))

        val userRef = db.collection("users").document(uid)
        val userSnap = runCatching { userRef.get().await() }.getOrNull()
        val userName = userSnap?.getString("fullName")
            ?: userSnap?.getString("username")
            ?: auth.currentUser?.displayName
            ?: "Gullak User"
        val userEmail = userSnap?.getString("email")
            ?: auth.currentUser?.email
            ?: ""

        // 1. Always update user document directly (User ALWAYS has permission to write to their own document)
        val userUpdateRes = runCatching {
            userRef.set(
                mapOf(
                    "pendingRequestedDeviceCount" to requestedDeviceCount,
                    "pendingRequestType" to requestType,
                    "bulkRejectReason" to reason,
                    "updatedAt" to FieldValue.serverTimestamp()
                ),
                com.google.firebase.firestore.SetOptions.merge()
            ).await()
        }

        // 2. Always write to support_tickets (User ALWAYS has permission to submit tickets)
        val ticketRef = db.collection("support_tickets").document("appeal_${uid}_${System.currentTimeMillis()}")
        val ticketRes = runCatching {
            ticketRef.set(
                mapOf(
                    "id" to ticketRef.id,
                    "ticketId" to ticketRef.id,
                    "userId" to uid,
                    "userName" to userName,
                    "userEmail" to userEmail,
                    "walletIdCode" to "TG-${uid.take(8).uppercase()}",
                    "message" to "🔥 [BULK MODE APPEAL — $requestType — $requestedDeviceCount Devices]\nReason: $reason",
                    "status" to "pending",
                    "type" to "bulk_application",
                    "requestType" to requestType,
                    "deviceCount" to requestedDeviceCount,
                    "requestedDeviceCount" to requestedDeviceCount,
                    "reason" to reason,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
        }

        // 3. Try writing to bulk_task_appeals
        val appealRef = db.collection("bulk_task_appeals").document()
        val payload = mapOf(
            "id" to appealRef.id,
            "userId" to uid,
            "userName" to userName,
            "userEmail" to userEmail,
            "taskId" to "bulk_management",
            "taskTitle" to when (requestType) {
                "exit_bulk_mode" -> "Exit Bulk Mode Request"
                "decrease_limit" -> "Decrease Device Limit Request"
                else -> "Increase Device Limit Request"
            },
            "requestType" to requestType,
            "requestedDeviceCount" to requestedDeviceCount,
            "requestedRewardInr" to 0L,
            "reason" to reason,
            "status" to "pending",
            "createdAt" to FieldValue.serverTimestamp(),
            "updatedAt" to FieldValue.serverTimestamp()
        )
        runCatching { appealRef.set(payload).await() }

        // 4. Try writing to bulk_mod_requests
        runCatching {
            val modRef = db.collection("bulk_mod_requests").document(appealRef.id)
            modRef.set(
                mapOf(
                    "id" to modRef.id,
                    "userId" to uid,
                    "userName" to userName,
                    "userEmail" to userEmail,
                    "reason" to reason,
                    "deviceCount" to requestedDeviceCount,
                    "approvedLimit" to requestedDeviceCount,
                    "status" to "pending",
                    "adminNote" to "",
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
        }

        return if (ticketRes.isSuccess || userUpdateRes.isSuccess) {
            Result.success(ticketRef.id)
        } else {
            ticketRes.exceptionOrNull()?.let { Result.failure(it) }
                ?: userUpdateRes.exceptionOrNull()?.let { Result.failure(it) }
                ?: Result.success(ticketRef.id)
        }
    }

    companion object {
        const val DEFAULT_REFERRAL_COMMISSION_PERCENT = 5.0
        const val DEFAULT_REFERRAL_LOGIN_BONUS_INR = 5L
        const val FIRST_WITHDRAWAL_REFERRAL_BONUS_INR = 5L
        const val MIN_WITHDRAWAL_AMOUNT_INR = 100L

        fun deriveReferralCodeFromEmail(email: String, fallbackSeed: String = "USER"): String {
            val alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
            val seed = (email.trim().lowercase().ifBlank { fallbackSeed.trim() }).hashCode()
            val sb = StringBuilder(8)
            var n = kotlin.math.abs(seed.toLong()) + 987654321L
            repeat(8) { idx ->
                val charIdx = ((n + idx * 31) % alphabet.length).toInt()
                sb.append(alphabet[charIdx])
                n /= 7
            }
            return sb.toString()
        }
    }
}

