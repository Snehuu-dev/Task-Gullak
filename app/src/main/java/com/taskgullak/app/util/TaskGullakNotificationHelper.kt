package com.taskgullak.app.util

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.util.Base64
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.google.firebase.firestore.FirebaseFirestore
import com.taskgullak.app.MainActivity
import com.taskgullak.app.R
import com.taskgullak.app.data.model.AvailableTask
import com.taskgullak.app.data.model.BroadcastNotification
import com.taskgullak.app.data.model.TaskSubmission
import com.taskgullak.app.data.model.UserProfile
import com.taskgullak.app.data.model.parseTaskTestAccess
import com.taskgullak.app.data.model.WalletTransaction
import com.taskgullak.app.data.remote.FirebaseEmailDispatchService
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream

data class ReceivedPushNotification(
    val id: String,
    val title: String,
    val message: String,
    val category: String = "fcm_push",
    val timestampMillis: Long = System.currentTimeMillis(),
    val isRead: Boolean = false
)

object TaskGullakNotificationHelper {

    private const val TAG = "TGNotificationHelper"

    const val KEY_USER_NOTIFICATIONS_ENABLED = "tg_user_notifications_enabled_v1"

    private val _userNotificationsEnabledFlow = MutableStateFlow(true)
    val userNotificationsEnabledFlow: StateFlow<Boolean> = _userNotificationsEnabledFlow.asStateFlow()

    fun isUserNotificationsEnabled(context: Context): Boolean {
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        val enabled = prefs.getBoolean(KEY_USER_NOTIFICATIONS_ENABLED, true)
        _userNotificationsEnabledFlow.value = enabled
        return enabled
    }

    fun setUserNotificationsEnabled(context: Context, enabled: Boolean) {
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        prefs.edit().putBoolean(KEY_USER_NOTIFICATIONS_ENABLED, enabled).apply()
        _userNotificationsEnabledFlow.value = enabled

        if (!enabled) {
            try {
                NotificationManagerCompat.from(context).cancelAll()
                val messaging = com.google.firebase.messaging.FirebaseMessaging.getInstance()
                listOf("all_users", "normal_users", "bulk_users", "task_gullak_broadcasts", "new_tasks").forEach { topic ->
                    messaging.unsubscribeFromTopic(topic)
                }
            } catch (e: Exception) {
                Log.w(TAG, "Unsubscribe topics on mute failed: ${e.message}")
            }
        } else {
            try {
                com.taskgullak.app.service.TaskGullakFcmClient.subscribeDefaultTopics(context)
                updateTopicSubscriptionsForUserMode(context, isBulkModeOn(context))
            } catch (e: Exception) {
                Log.w(TAG, "Resubscribe topics on unmute failed: ${e.message}")
            }
        }
    }

    const val CHANNEL_ID = "tg_admin_live_updates"
    const val EXTRA_OPEN_NOTIFICATIONS = "extra_open_notifications_screen"
    private const val CHANNEL_NAME = "Task Gullak Live Updates & Rewards"
    private const val CHANNEL_DESC =
        "Real-time alerts for new tasks, announcements, task approvals, and wallet rewards."
    private const val PREFS_NOTIFIED = "tg_notified_admin_events"
    private const val KEY_INITIALIZED_BASELINE = "baseline_initialized_v1"
    private const val KEY_LAST_WALLET_BALANCE = "last_wallet_balance_v1"
    private const val KEY_HAS_LAST_WALLET_BALANCE = "has_last_wallet_balance_v1"
    private const val KEY_LAST_BANNED_STATE = "last_banned_state_v1"
    private const val KEY_HAS_LAST_BANNED_STATE = "has_last_banned_state_v1"
    private const val KEY_LAST_BULK_STATUS = "last_bulk_status_v1"
    private const val KEY_HAS_LAST_BULK_STATUS = "has_last_bulk_status_v1"
    private const val KEY_FCM_TOKEN = "fcm_registration_token_v1"
    private const val KEY_FCM_TOPICS = "fcm_subscribed_topics_v1"
    private const val KEY_PUSH_HISTORY_JSON = "fcm_received_push_history_v1"
    private const val KEY_DISMISSED_NOTIFICATION_IDS = "dismissed_notification_ids_v1"
    private const val KEY_SESSION_START_TIMESTAMP = "session_start_timestamp_v1"
    private const val KEY_LAST_LOGOUT_TIMESTAMP = "last_logout_timestamp_v1"

    private val _receivedPushFlow = MutableStateFlow<List<ReceivedPushNotification>>(emptyList())
    val receivedPushFlow: StateFlow<List<ReceivedPushNotification>> = _receivedPushFlow.asStateFlow()

    private val _dismissedIdsFlow = MutableStateFlow<Set<String>>(emptySet())
    val dismissedIdsFlow: StateFlow<Set<String>> = _dismissedIdsFlow.asStateFlow()

    /**
     * Single place that resolves the Firestore instance so every caller uses the SAME database.
     */
    fun firestore(context: Context): FirebaseFirestore {
        val databaseId = try {
            context.applicationContext.getString(R.string.firestore_database_id)
        } catch (_: Exception) {
            ""
        }
        return if (databaseId.isBlank() || databaseId == "(default)") {
            FirebaseFirestore.getInstance()
        } else {
            FirebaseFirestore.getInstance(databaseId)
        }
    }

    private fun getActiveUserKey(context: Context): String {
        val uid = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser?.uid
        if (!uid.isNullOrBlank()) return uid
        val email = FirebaseEmailDispatchService.getSavedUserEmail(context)
        if (email.isNotBlank()) return email.lowercase().replace("@", "_at_").replace(".", "_")
        return "guest_user"
    }

    data class UserNotificationIdentifiers(
        val uid: String,
        val uidLower: String,
        val userUid: String,
        val userUidLower: String,
        val email: String,
        val emailLower: String,
        val emailSlug: String,
        val userEmailSlug: String
    )

    fun getCurrentUserIdentifiers(context: Context): UserNotificationIdentifiers {
        val user = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser
        val rawUid = user?.uid.orEmpty().trim()
        val rawEmail = user?.email.orEmpty().trim().ifBlank { FirebaseEmailDispatchService.getSavedUserEmail(context).trim() }

        val uidLower = rawUid.lowercase()
        val userUid = if (rawUid.isNotBlank()) "user_$rawUid" else ""
        val userUidLower = if (uidLower.isNotBlank()) "user_$uidLower" else ""
        val emailLower = rawEmail.lowercase()
        val emailSlug = emailLower.substringBefore("@").replace(".", "_")
        val userEmailSlug = if (emailSlug.isNotBlank()) "user_$emailSlug" else ""

        return UserNotificationIdentifiers(
            uid = rawUid,
            uidLower = uidLower,
            userUid = userUid,
            userUidLower = userUidLower,
            email = rawEmail,
            emailLower = emailLower,
            emailSlug = emailSlug,
            userEmailSlug = userEmailSlug
        )
    }

    /**
     * Strict Notification Permission & Target Filtering per User:
     * 1. Checks blockedUserIds & excludedUserIds against current user's UID, lowercase UID, user_<uid>, email, user_<email_slug>.
     * 2. Checks excludeBulkUsers against user's Bulk Mode state.
     * 3. Checks targetUserId, allowedUserIds, testerUserIds, testerEmails, and testerOnly.
     */
    fun parseBroadcastFromData(data: Map<String, Any?>, docId: String = ""): BroadcastNotification {
        val testAccess = parseTaskTestAccess(data)
        val bulkTest = testAccess.isBulkTestMode || (data["isBulkTest"] as? Boolean == true) || (data["adminIsBulkTest"] as? Boolean == true)
        val normalTest = (data["isNormalTest"] as? Boolean == true) || (data["adminIsNormalTest"] as? Boolean == true)
        val testerOnly = testAccess.isTestMode || normalTest || bulkTest || (data["testerOnly"] as? Boolean == true)
        val testNotice = (data["testNotice"] as? Boolean == true) || testerOnly

        val rawMode = (data["targetMode"] as? String)?.ifBlank { null }
            ?: (data["target_mode"] as? String)?.ifBlank { null }
            ?: (data["modeType"] as? String)?.ifBlank { null }
            ?: (data["mode_type"] as? String)?.ifBlank { null }
            ?: (data["mode"] as? String)?.ifBlank { null }
            ?: ""

        val excludeBulk = (data["excludeBulkUsers"] as? Boolean) == true || (data["excludeBulk"] as? Boolean) == true || (data["normalOnly"] as? Boolean) == true || rawMode.equals("normal", true) || rawMode.equals("tester_normal", true)
        val excludeNormal = (data["excludeNormalUsers"] as? Boolean) == true || (data["excludeNormal"] as? Boolean) == true || (data["bulkOnly"] as? Boolean) == true || (data["isBulkNotification"] as? Boolean) == true || (data["isBulk"] as? Boolean) == true || rawMode.equals("bulk", true) || rawMode.equals("tester_bulk", true)
        val isBulkNotice = (data["isBulkNotification"] as? Boolean) == true || (data["isBulk"] as? Boolean) == true || rawMode.equals("bulk", true) || rawMode.equals("tester_bulk", true)

        val tId = (data["taskId"] as? String)?.ifBlank { null }
            ?: (data["offerId"] as? String)?.ifBlank { null }
            ?: (data["task_id"] as? String).orEmpty().trim()

        val allowedIds = (data["allowedUserIds"] as? List<*>)?.mapNotNull { it?.toString()?.trim() }?.filter { it.isNotEmpty() } ?: emptyList()
        val blockedIds = (data["blockedUserIds"] as? List<*>)?.mapNotNull { it?.toString()?.trim() }?.filter { it.isNotEmpty() } ?: emptyList()
        val excludedIds = (data["excludedUserIds"] as? List<*>)?.mapNotNull { it?.toString()?.trim() }?.filter { it.isNotEmpty() } ?: emptyList()

        val durMins = ((data["durationMinutes"] as? Number) ?: (data["duration_minutes"] as? Number))?.toLong() ?: 0L
        val expMs = com.taskgullak.app.data.model.parseBroadcastExpiresAtMillis(data)

        val idStr = (data["id"] as? String)?.ifBlank { null } ?: docId

        return BroadcastNotification(
            id = idStr,
            title = (data["title"] as? String)?.ifBlank { null } ?: (data["extra_fcm_title"] as? String) ?: "",
            message = (data["message"] as? String)?.ifBlank { null } ?: (data["body"] as? String) ?: (data["description"] as? String) ?: "",
            type = (data["type"] as? String)?.ifBlank { "broadcast" } ?: "broadcast",
            targetUserId = (data["targetUserId"] as? String)?.ifBlank { "all" } ?: "all",
            targetMode = rawMode,
            blockedUserIds = blockedIds,
            excludedUserIds = excludedIds,
            allowedUserIds = allowedIds,
            testerUserIds = testAccess.testerUserIds,
            testerEmails = testAccess.testerEmails,
            testerOnly = testerOnly,
            excludeBulkUsers = excludeBulk,
            excludeNormalUsers = excludeNormal,
            isBulkNotification = isBulkNotice,
            taskId = tId,
            active = (data["active"] as? Boolean) ?: true,
            durationMinutes = durMins,
            expiresAtMillis = expMs,
            testNotice = testNotice
        )
    }

    fun isNotificationAllowedForUser(
        context: Context?,
        blockedUserIds: List<String> = emptyList(),
        excludedUserIds: List<String> = emptyList(),
        targetUserId: String = "all",
        targetMode: String = "",
        allowedUserIds: List<String> = emptyList(),
        testerUserIds: List<String> = emptyList(),
        testerEmails: List<String> = emptyList(),
        testerOnly: Boolean = false,
        excludeBulkUsers: Boolean = false,
        excludeNormalUsers: Boolean = false,
        isBulkNotification: Boolean = false,
        isUserBulk: Boolean = context?.let { isBulkModeOn(it) } ?: false,
        userUid: String = "",
        userEmail: String = ""
    ): Boolean {
        val authUser = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser
        val fallbackEmail = context?.let { com.taskgullak.app.data.remote.FirebaseEmailDispatchService.getDeviceOwnerEmail(it) }.orEmpty()
        val fallbackUid = context?.let { com.taskgullak.app.data.remote.FirebaseEmailDispatchService.resolveActiveFirestoreUserId(it) }.orEmpty()

        val uid = userUid.ifBlank { authUser?.uid.orEmpty().ifBlank { fallbackUid } }
        val email = userEmail.ifBlank { authUser?.email.orEmpty().ifBlank { fallbackEmail } }.trim().lowercase()
        val variants = com.taskgullak.app.data.model.buildUserIdVariants(uid, email)

        // 1. Check blockedUserIds and excludedUserIds
        if (blockedUserIds.any { it in variants } || excludedUserIds.any { it in variants }) {
            return false
        }

        // 2. Mode Exclusions
        val modeLower = targetMode.trim().lowercase()
        if (isUserBulk) {
            if (excludeBulkUsers || modeLower == "normal" || modeLower == "tester_normal") return false
        } else {
            if (excludeNormalUsers || isBulkNotification || modeLower == "bulk" || modeLower == "tester_bulk") return false
        }

        // 3. Tester Restrictions
        val isTesterRequired = testerOnly || modeLower.startsWith("tester")
        if (isTesterRequired) {
            val hasTesterMatch = testerUserIds.any { it in variants } ||
                    testerEmails.map { it.trim().lowercase() }.any { it in variants || it == email } ||
                    allowedUserIds.any { it in variants } ||
                    (targetUserId.isNotBlank() && targetUserId != "all" && targetUserId in variants)
            if (!hasTesterMatch) return false
        } else {
            if (targetUserId.isNotBlank() && targetUserId != "all") {
                if (targetUserId !in variants) return false
            }
        }

        return true
    }

    fun isNoticeVisibleForMode(
        b: BroadcastNotification,
        isBulkActive: Boolean,
        userUid: String = "",
        userEmail: String = ""
    ): Boolean {
        if (!b.active || b.isExpired()) return false
        return isNotificationAllowedForUser(
            context = null,
            blockedUserIds = b.blockedUserIds,
            excludedUserIds = b.excludedUserIds,
            targetUserId = b.targetUserId,
            targetMode = b.targetMode,
            allowedUserIds = b.allowedUserIds,
            testerUserIds = b.testerUserIds,
            testerEmails = b.testerEmails,
            testerOnly = b.testerOnly || b.testNotice,
            excludeBulkUsers = b.excludeBulkUsers,
            excludeNormalUsers = b.excludeNormalUsers,
            isBulkNotification = b.isBulkNotification,
            isUserBulk = isBulkActive,
            userUid = userUid,
            userEmail = userEmail
        )
    }

    fun isBroadcastAllowedForUser(
        context: Context,
        b: BroadcastNotification,
        isUserBulk: Boolean = isBulkModeOn(context)
    ): Boolean {
        if (!b.active || b.isExpired()) return false
        return isNotificationAllowedForUser(
            context = context,
            blockedUserIds = b.blockedUserIds,
            excludedUserIds = b.excludedUserIds,
            targetUserId = b.targetUserId,
            targetMode = b.targetMode,
            allowedUserIds = b.allowedUserIds,
            testerUserIds = b.testerUserIds,
            testerEmails = b.testerEmails,
            testerOnly = b.testerOnly || b.testNotice,
            excludeBulkUsers = b.excludeBulkUsers,
            excludeNormalUsers = b.excludeNormalUsers,
            isBulkNotification = b.isBulkNotification,
            isUserBulk = isUserBulk
        )
    }

    @Synchronized
    fun recordUserLoginSession(context: Context) {
        val userKey = getActiveUserKey(context)
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        val now = System.currentTimeMillis()
        prefs.edit()
            .putLong("${KEY_SESSION_START_TIMESTAMP}_$userKey", now)
            .putLong(KEY_SESSION_START_TIMESTAMP, now)
            .apply()
    }

    @Synchronized
    fun getSessionStartTimestamp(context: Context): Long {
        val userKey = getActiveUserKey(context)
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        val userSessionTime = prefs.getLong("${KEY_SESSION_START_TIMESTAMP}_$userKey", 0L)
        if (userSessionTime > 0L) return userSessionTime
        return prefs.getLong(KEY_SESSION_START_TIMESTAMP, 0L)
    }

    @Synchronized
    fun getLogoutTimestamp(context: Context): Long {
        val userKey = getActiveUserKey(context)
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        val userLogoutTime = prefs.getLong("${KEY_LAST_LOGOUT_TIMESTAMP}_$userKey", 0L)
        if (userLogoutTime > 0L) return userLogoutTime
        return prefs.getLong(KEY_LAST_LOGOUT_TIMESTAMP, 0L)
    }

    @Synchronized
    fun clearNotificationStateForLogout(context: Context) {
        val userKey = getActiveUserKey(context)
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        val now = System.currentTimeMillis()
        prefs.edit()
            .putLong("${KEY_LAST_LOGOUT_TIMESTAMP}_$userKey", now)
            .putLong(KEY_LAST_LOGOUT_TIMESTAMP, now)
            .apply()

        _receivedPushFlow.value = emptyList()
        _dismissedIdsFlow.value = emptySet()

        try {
            NotificationManagerCompat.from(context).cancelAll()
        } catch (_: Exception) {
        }
    }

    @Synchronized
    fun loadPersistedPushHistory(context: Context): List<ReceivedPushNotification> {
        val userKey = getActiveUserKey(context)
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        val userHistoryKey = "${KEY_PUSH_HISTORY_JSON}_$userKey"
        val raw = prefs.getString(userHistoryKey, null) ?: prefs.getString(KEY_PUSH_HISTORY_JSON, null)
        if (raw.isNullOrBlank()) {
            _receivedPushFlow.value = emptyList()
            return emptyList()
        }
        return try {
            val arr = JSONArray(raw)
            val list = mutableListOf<ReceivedPushNotification>()
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                list.add(
                    ReceivedPushNotification(
                        id = obj.optString("id", "push_$i"),
                        title = obj.optString("title", "Task Gullak Alert"),
                        message = obj.optString("message", ""),
                        category = obj.optString("category", "fcm_push"),
                        timestampMillis = obj.optLong("timestampMillis", System.currentTimeMillis()),
                        isRead = obj.optBoolean("isRead", false)
                    )
                )
            }
            _receivedPushFlow.value = list
            list
        } catch (_: Exception) {
            emptyList()
        }
    }

    @Synchronized
    fun recordReceivedPushNotification(
        context: Context,
        id: String,
        title: String,
        message: String,
        category: String = "fcm_push",
        timestampMillis: Long = System.currentTimeMillis()
    ) {
        val dismissed = loadDismissedNotificationIds(context)
        if (dismissed.contains(id) || dismissed.contains("push_$id") || dismissed.contains(id.removePrefix("push_"))) {
            return
        }

        val current = loadPersistedPushHistory(context).toMutableList()
        if (current.none { it.id == id || it.id == id.removePrefix("push_") || "push_${it.id}" == id }) {
            current.add(
                0,
                ReceivedPushNotification(
                    id = id,
                    title = title,
                    message = message,
                    category = category,
                    timestampMillis = timestampMillis,
                    isRead = false
                )
            )
            val trimmed = current.take(40)
            savePushHistoryList(context, trimmed)
            _receivedPushFlow.value = trimmed
        }
    }

    /** True when this stored push came from an admin broadcast (so it must follow that broadcast's delete / timer). */
    fun isBroadcastOriginPush(push: ReceivedPushNotification): Boolean =
        push.category == "broadcast" || push.id.startsWith("broadcast_") || push.id.startsWith("push_broadcast_")

    fun broadcastRawId(push: ReceivedPushNotification): String =
        push.id.removePrefix("push_").removePrefix("broadcast_")

    /** Admin deleted the notification (or its timer ended): drop the local copy and the status-bar notification too. */
    @Synchronized
    fun purgeRemovedBroadcastPushes(context: Context, removedRawIds: Set<String>) {
        if (removedRawIds.isEmpty()) return
        val before = loadPersistedPushHistory(context)
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
        val remaining = before.filterNot { p ->
            val raw = broadcastRawId(p)
            val hit = isBroadcastOriginPush(p) && raw in removedRawIds
            if (hit) {
                nm?.cancel("broadcast_$raw".hashCode())
                nm?.cancel(p.id.hashCode())
                nm?.cancel(raw.hashCode())
            }
            hit
        }
        if (remaining.size != before.size) {
            savePushHistoryList(context, remaining)
            _receivedPushFlow.value = remaining
        }
    }

    @Synchronized
    fun markAllPushNotificationsRead(context: Context) {
        val updated = loadPersistedPushHistory(context).map { it.copy(isRead = true) }
        savePushHistoryList(context, updated)
        _receivedPushFlow.value = updated
    }

    @Synchronized
    fun clearPushNotificationHistory(context: Context) {
        val userKey = getActiveUserKey(context)
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        prefs.edit()
            .remove("${KEY_PUSH_HISTORY_JSON}_$userKey")
            .remove(KEY_PUSH_HISTORY_JSON)
            .apply()
        _receivedPushFlow.value = emptyList()
    }

    @Synchronized
    fun loadDismissedNotificationIds(context: Context): Set<String> {
        val userKey = getActiveUserKey(context)
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        val userDismissedKey = "${KEY_DISMISSED_NOTIFICATION_IDS}_$userKey"
        val saved = prefs.getStringSet(userDismissedKey, null)
            ?: prefs.getStringSet(KEY_DISMISSED_NOTIFICATION_IDS, emptySet()).orEmpty()
        _dismissedIdsFlow.value = saved
        return saved
    }

    private fun syncDismissedNotificationsToFirestore(context: Context, idsToDismiss: Set<String>) {
        if (idsToDismiss.isEmpty()) return
        runCatching {
            val uid = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser?.uid
                ?: FirebaseEmailDispatchService.resolveActiveFirestoreUserId(context)
            if (!uid.isNullOrBlank()) {
                firestore(context).collection("users").document(uid).set(
                    mapOf(
                        "dismissedNotificationIds" to com.google.firebase.firestore.FieldValue.arrayUnion(*idsToDismiss.toTypedArray()),
                        "updatedAt" to com.google.firebase.firestore.FieldValue.serverTimestamp()
                    ),
                    com.google.firebase.firestore.SetOptions.merge()
                ).addOnFailureListener { Log.w(TAG, "Dismissed-ids sync failed: ${it.message}") }
            }
        }.onFailure { Log.w(TAG, "Dismissed-ids sync error: ${it.message}") }
    }

    @Synchronized
    fun deleteNotificationById(context: Context, notificationId: String) {
        if (notificationId.isBlank()) return
        val userKey = getActiveUserKey(context)
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        val userDismissedKey = "${KEY_DISMISSED_NOTIFICATION_IDS}_$userKey"
        val dismissed = HashSet(loadDismissedNotificationIds(context))

        val raw = notificationId.removePrefix("push_").removePrefix("broadcast_").removePrefix("sub_app_").removePrefix("sub_rej_").removePrefix("sub_status_").removePrefix("tx_").removePrefix("task_")
        dismissed.add(notificationId)
        dismissed.add(raw)
        dismissed.add("push_$raw")
        dismissed.add("broadcast_$raw")
        dismissed.add("task_$raw")
        dismissed.add("tx_$raw")
        dismissed.add("sub_app_$raw")
        dismissed.add("sub_rej_$raw")
        dismissed.add("sub_status_${raw}_approved")
        dismissed.add("sub_status_${raw}_verified")
        dismissed.add("sub_status_${raw}_rejected")
        dismissed.add("sub_status_${raw}_declined")

        prefs.edit()
            .putStringSet(userDismissedKey, dismissed)
            .putStringSet(KEY_DISMISSED_NOTIFICATION_IDS, dismissed)
            .apply()
        _dismissedIdsFlow.value = dismissed

        syncDismissedNotificationsToFirestore(context, dismissed)

        markEventSeenSilently(context, notificationId)
        markEventSeenSilently(context, raw)

        val remaining = loadPersistedPushHistory(context).filterNot {
            it.id == raw || it.id == notificationId || "push_${it.id}" == notificationId
        }
        savePushHistoryList(context, remaining)
        _receivedPushFlow.value = remaining
    }

    @Synchronized
    fun deleteAllNotifications(context: Context, allNotificationIds: List<String>) {
        if (allNotificationIds.isEmpty()) return
        val userKey = getActiveUserKey(context)
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        val userDismissedKey = "${KEY_DISMISSED_NOTIFICATION_IDS}_$userKey"
        val userHistoryKey = "${KEY_PUSH_HISTORY_JSON}_$userKey"
        val dismissed = HashSet(loadDismissedNotificationIds(context))

        allNotificationIds.forEach { id ->
            val raw = id.removePrefix("push_").removePrefix("broadcast_").removePrefix("sub_app_").removePrefix("sub_rej_").removePrefix("sub_status_").removePrefix("tx_").removePrefix("task_")
            dismissed.add(id)
            dismissed.add(raw)
            dismissed.add("push_$raw")
            dismissed.add("broadcast_$raw")
            dismissed.add("task_$raw")
            dismissed.add("tx_$raw")
            dismissed.add("sub_app_$raw")
            dismissed.add("sub_rej_$raw")
            dismissed.add("sub_status_${raw}_approved")
            dismissed.add("sub_status_${raw}_verified")
            dismissed.add("sub_status_${raw}_rejected")
            dismissed.add("sub_status_${raw}_declined")
            markEventSeenSilently(context, id)
            markEventSeenSilently(context, raw)
        }

        prefs.edit()
            .putStringSet(userDismissedKey, dismissed)
            .putStringSet(KEY_DISMISSED_NOTIFICATION_IDS, dismissed)
            .remove(userHistoryKey)
            .remove(KEY_PUSH_HISTORY_JSON)
            .apply()

        _dismissedIdsFlow.value = dismissed
        _receivedPushFlow.value = emptyList()

        syncDismissedNotificationsToFirestore(context, dismissed)
    }

    private fun savePushHistoryList(context: Context, list: List<ReceivedPushNotification>) {
        val arr = JSONArray()
        list.forEach { item ->
            val obj = JSONObject().apply {
                put("id", item.id)
                put("title", item.title)
                put("message", item.message)
                put("category", item.category)
                put("timestampMillis", item.timestampMillis)
                put("isRead", item.isRead)
            }
            arr.put(obj)
        }
        val userKey = getActiveUserKey(context)
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        prefs.edit()
            .putString("${KEY_PUSH_HISTORY_JSON}_$userKey", arr.toString())
            .putString(KEY_PUSH_HISTORY_JSON, arr.toString())
            .apply()
    }

    fun saveFcmToken(context: Context, token: String) {
        if (token.isBlank()) return
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        prefs.edit().putString(KEY_FCM_TOKEN, token).apply()
    }

    fun clearSavedFcmToken(context: Context) {
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        prefs.edit().remove(KEY_FCM_TOKEN).apply()
    }

    fun getSavedFcmToken(context: Context): String {
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        return prefs.getString(KEY_FCM_TOKEN, "").orEmpty()
    }

    fun saveSubscribedTopics(context: Context, topics: Set<String>) {
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        prefs.edit().putStringSet(KEY_FCM_TOPICS, topics).apply()
    }

    fun getSubscribedTopics(context: Context): Set<String> {
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        return prefs.getStringSet(
            KEY_FCM_TOPICS,
            setOf("all_users", "task_gullak_broadcasts", "new_tasks")
        ) ?: setOf("all_users", "task_gullak_broadcasts", "new_tasks")
    }

    /** Persisted so background services / FCM handler know the Bulk state without a network call. */
    fun setBulkModeOn(context: Context, on: Boolean) {
        context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE).edit().putBoolean("tg_bulk_mode_on", on).apply()
    }

    fun isBulkModeOn(context: Context): Boolean =
        context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE).getBoolean("tg_bulk_mode_on", false)

    fun updateTopicSubscriptionsForUserMode(context: Context, isBulkActive: Boolean) {
        setBulkModeOn(context, isBulkActive)
        try {
            val messaging = com.google.firebase.messaging.FirebaseMessaging.getInstance()
            if (!isUserNotificationsEnabled(context)) {
                listOf("all_users", "normal_users", "bulk_users", "task_gullak_broadcasts", "new_tasks").forEach {
                    messaging.unsubscribeFromTopic(it)
                }
                return
            }
            if (isBulkActive) {
                messaging.subscribeToTopic("bulk_users")
                messaging.unsubscribeFromTopic("normal_users")
            } else {
                messaging.subscribeToTopic("normal_users")
                messaging.unsubscribeFromTopic("bulk_users")
            }
            messaging.subscribeToTopic("all_users")
            messaging.subscribeToTopic("task_gullak_broadcasts")
            messaging.subscribeToTopic("new_tasks")
        } catch (e: Exception) {
            Log.w(TAG, "Topic mode update failed: ${e.message}")
        }
    }

    /**
     * Forget everything this phone remembers about the user's Bulk Mode (last status, "already notified" markers, FCM topic).
     * Used when the admin deleted / reset the user, or the account is no longer in Firebase, so the user is a normal user
     * again and can apply for Bulk Mode from scratch.
     */
    fun resetBulkLocalState(context: Context, userId: String) {
        try {
            val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
            val userKey = getActiveUserKey(context)
            val ed = prefs.edit()
            if (userId.isNotBlank()) {
                ed.remove("${KEY_HAS_LAST_BULK_STATUS}_$userId")
                ed.putString("${KEY_LAST_BULK_STATUS}_$userId", "none")
                listOf("bulk_approved_$userId", "bulk_rejected_$userId").forEach { k ->
                    ed.remove(k)
                    ed.remove("${k}_$userKey")
                }
            }
            ed.apply()
            updateTopicSubscriptionsForUserMode(context, false)
        } catch (e: Exception) {
            Log.w(TAG, "Bulk local reset failed: ${e.message}")
        }
    }

    fun ensureNotificationChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager =
                context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                    ?: return
            val existing = manager.getNotificationChannel(CHANNEL_ID)
            if (existing == null) {
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    CHANNEL_NAME,
                    NotificationManager.IMPORTANCE_HIGH
                ).apply {
                    description = CHANNEL_DESC
                    enableVibration(true)
                    enableLights(true)
                    lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
                }
                manager.createNotificationChannel(channel)
            } else {
                if (existing.lockscreenVisibility != android.app.Notification.VISIBILITY_PUBLIC) {
                    existing.lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
                    manager.createNotificationChannel(existing)
                }
            }
        }
    }

    fun hasNotificationPermission(context: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    fun areNotificationsEnabled(context: Context): Boolean {
        if (!isUserNotificationsEnabled(context)) return false
        if (!hasNotificationPermission(context)) return false
        return try {
            val compat = NotificationManagerCompat.from(context)
            if (!compat.areNotificationsEnabled()) return false
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val channel = compat.getNotificationChannel(CHANNEL_ID)
                channel == null || channel.importance != NotificationManager.IMPORTANCE_NONE
            } else {
                true
            }
        } catch (_: Exception) {
            true
        }
    }

    @Synchronized
    fun showSystemNotification(
        context: Context,
        uniqueKey: String,
        title: String,
        message: String,
        timeoutAfterMs: Long = -1L
    ) {
        if (!isUserNotificationsEnabled(context)) {
            markEventSeenSilently(context, uniqueKey)
            return
        }
        val dismissed = loadDismissedNotificationIds(context)
        if (dismissed.contains(uniqueKey) || dismissed.contains(uniqueKey.removePrefix("push_"))) {
            return
        }

        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        val userKey = getActiveUserKey(context)
        val scopedEventKey = "${uniqueKey}_$userKey"
        if (prefs.getBoolean(scopedEventKey, false) || prefs.getBoolean(uniqueKey, false)) {
            return
        }

        // Same text already shown moments ago by another path (FCM vs Firestore pull)? Don't show twice.
        if (!claimContentFingerprint(context, title, message)) {
            markEventSeenSilently(context, uniqueKey)
            return
        }

        recordReceivedPushNotification(
            context = context,
            id = uniqueKey,
            title = title,
            message = message,
            category = "system_alert"
        )

        ensureNotificationChannel(context)
        if (!areNotificationsEnabled(context)) {
            Log.w(TAG, "Notifications disabled/denied; '$uniqueKey' kept in-app and will retry later.")
            return
        }

        val launchIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(EXTRA_OPEN_NOTIFICATIONS, true)
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            uniqueKey.hashCode(),
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val builder = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(message)
            .setStyle(NotificationCompat.BigTextStyle().bigText(message))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)

        if (timeoutAfterMs > 0L) {
            builder.setTimeoutAfter(timeoutAfterMs)
        }

        try {
            NotificationManagerCompat.from(context).notify(uniqueKey.hashCode(), builder.build())
            markEventSeenSilently(context, uniqueKey)
        } catch (e: SecurityException) {
            Log.w(TAG, "Permission revoked while posting '$uniqueKey': ${e.message}")
        }
        markEventSeenSilently(context, uniqueKey)
    }

    /**
     * Cross-path de-dupe: returns true the FIRST time this title+message is seen in [windowMs],
     * false if an identical notification was already claimed (e.g. by FCM push or Firestore pull).
     */
    @Synchronized
    fun claimContentFingerprint(
        context: Context,
        title: String,
        message: String,
        windowMs: Long = 3 * 60 * 1000L
    ): Boolean {
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        val now = System.currentTimeMillis()
        val fp = (title.trim().lowercase() + "|" + message.trim().lowercase()).hashCode()
        val key = "fp_${getActiveUserKey(context)}_$fp"
        val last = prefs.getLong(key, 0L)
        if (last > 0L && now - last in 0..windowMs) return false
        prefs.edit().putLong(key, now).apply()
        return true
    }

    @Synchronized
    fun markEventSeenSilently(context: Context, uniqueKey: String) {
        if (uniqueKey.isBlank()) return
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        val userKey = getActiveUserKey(context)
        prefs.edit()
            .putBoolean("${uniqueKey}_$userKey", true)
            .putBoolean(uniqueKey, true)
            .apply()
    }

    @Synchronized
    fun isEventAlreadySeen(context: Context, uniqueKey: String): Boolean {
        if (uniqueKey.isBlank()) return true
        val dismissed = loadDismissedNotificationIds(context)
        val userKey = getActiveUserKey(context)
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)

        val keysToCheck = setOf(
            uniqueKey,
            "broadcast_$uniqueKey",
            "push_$uniqueKey"
        )

        if (dismissed.any { it in keysToCheck }) return true

        return keysToCheck.any { key ->
            val scopedKey = "${key}_$userKey"
            prefs.getBoolean(scopedKey, false) || prefs.getBoolean(key, false)
        }
    }

    @Synchronized
    fun isBaselineInitialized(context: Context, scopeKey: String): Boolean {
        val userKey = getActiveUserKey(context)
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        return prefs.getBoolean("${KEY_INITIALIZED_BASELINE}_${scopeKey}_$userKey", false)
    }

    @Synchronized
    fun setBaselineInitialized(context: Context, scopeKey: String) {
        val userKey = getActiveUserKey(context)
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        prefs.edit()
            .putBoolean("${KEY_INITIALIZED_BASELINE}_${scopeKey}_$userKey", true)
            .putBoolean("${KEY_INITIALIZED_BASELINE}_$scopeKey", true)
            .apply()
    }

    @Synchronized
    fun processTasksSnapshot(context: Context, tasksList: List<AvailableTask>, isUserBulkActive: Boolean = false) {
        if (!isBaselineInitialized(context, "tasks")) {
            tasksList.forEach { task ->
                markEventSeenSilently(context, "task_live_${task.id}")
            }
            setBaselineInitialized(context, "tasks")
        }
    }

    @Synchronized
    fun processBroadcastsSnapshot(context: Context, list: List<BroadcastNotification>, isUserBulkActive: Boolean = isBulkModeOn(context)) {
        val bulkOn = isUserBulkActive
        val activeBroadcasts = list.filter { b ->
            b.active &&
            b.id != "system_maintenance_banner" &&
            isBroadcastAllowedForUser(context, b, bulkOn)
        }

        val logoutTime = getLogoutTimestamp(context)
        val cursorCutoff = logoutTime

        if (!isBaselineInitialized(context, "broadcasts")) {
            activeBroadcasts.forEach { b ->
                val dedupeKey = if (b.taskId.isNotBlank()) "task_live_${b.taskId}" else b.id
                markEventSeenSilently(context, dedupeKey)
                markEventSeenSilently(context, b.id)
            }
            setBaselineInitialized(context, "broadcasts")
        } else {
            val nowMs = System.currentTimeMillis()
            activeBroadcasts.forEach { b ->
                if (b.isExpired(nowMs)) {
                    val notifManager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                    notifManager.cancel("broadcast_${b.id}".hashCode())
                    return@forEach
                }

                val dedupeKey = if (b.taskId.isNotBlank()) "task_live_${b.taskId}" else b.id
                val createdAtMs = b.createdAt?.toDate()?.time ?: 0L
                if (createdAtMs > 0L && cursorCutoff > 0L && createdAtMs < (cursorCutoff - 5000L)) {
                    markEventSeenSilently(context, dedupeKey)
                    markEventSeenSilently(context, b.id)
                    return@forEach
                }

                if (!isUserNotificationsEnabled(context)) {
                    markEventSeenSilently(context, b.id)
                    markEventSeenSilently(context, dedupeKey)
                    return@forEach
                }

                if (!isEventAlreadySeen(context, dedupeKey) && !isEventAlreadySeen(context, b.id)) {
                    showSystemNotification(
                        context = context,
                        uniqueKey = dedupeKey,
                        title = b.title.ifBlank { "Task Gullak Announcement" },
                        message = b.message,
                        timeoutAfterMs = if (b.durationMinutes > 0L) b.durationMinutes * 60 * 1000L else -1L
                    )
                    markEventSeenSilently(context, b.id)
                    markEventSeenSilently(context, dedupeKey)
                }
            }
        }
    }

    @Synchronized
    fun processSubmissionsSnapshot(context: Context, list: List<TaskSubmission>) {
        val logoutTime = getLogoutTimestamp(context)
        val cursorCutoff = logoutTime

        if (!isBaselineInitialized(context, "submissions_status")) {
            list.forEach { sub ->
                markEventSeenSilently(
                    context,
                    "sub_status_${sub.id}_${sub.status.lowercase()}"
                )
            }
            setBaselineInitialized(context, "submissions_status")
        } else {
            list.forEach { sub ->
                val statusLower = sub.status.lowercase()
                val uniqueKey = "sub_status_${sub.id}_$statusLower"
                val updatedAtMs = sub.updatedAt?.toDate()?.time ?: sub.createdAt?.toDate()?.time ?: 0L
                if (updatedAtMs > 0L && cursorCutoff > 0L && updatedAtMs < (cursorCutoff - 5000L)) {
                    markEventSeenSilently(context, uniqueKey)
                    return@forEach
                }
                if (!isEventAlreadySeen(context, uniqueKey)) {
                    when (statusLower) {
                        "approved", "verified" -> {
                            FirebaseEmailDispatchService.creditReferrerLifetimeBonusForTask(
                                context = context,
                                taskRewardCoins = (sub.rewardAmount.toInt() * 100).coerceAtLeast(100),
                                taskTitle = sub.taskTitle
                            )
                            showSystemNotification(
                                context = context,
                                uniqueKey = uniqueKey,
                                title = "Task Approved! +₹${sub.rewardAmount} Credited",
                                message = "Your submission for '${sub.taskTitle}' has been verified and approved."
                            )
                        }
                        "rejected", "declined" -> {
                            val sanitizedNote = sub.adminNote
                                .replace(Regex("admin panel", RegexOption.IGNORE_CASE), "Review Desk")
                                .replace(Regex("\\badmin\\b", RegexOption.IGNORE_CASE), "Verification Team")
                                .replace(Regex("\\bfirebase\\b", RegexOption.IGNORE_CASE), "Cloud")
                                .replace(Regex("\\bbackend\\b", RegexOption.IGNORE_CASE), "System")
                            val reasonSuffix = sanitizedNote.takeIf { it.isNotBlank() }?.let { " Note: $it" } ?: ""
                            showSystemNotification(
                                context = context,
                                uniqueKey = uniqueKey,
                                title = "Task Submission Rejected",
                                message = "Your submission for '${sub.taskTitle}' was not approved.$reasonSuffix"
                            )
                        }
                        else -> {
                            markEventSeenSilently(context, uniqueKey)
                        }
                    }
                }
            }
        }
    }

    @Synchronized
    fun processTransactionsSnapshot(context: Context, list: List<WalletTransaction>) {
        val logoutTime = getLogoutTimestamp(context)
        val cursorCutoff = logoutTime

        if (!isBaselineInitialized(context, "wallet_tx")) {
            list.forEach { tx ->
                markEventSeenSilently(context, "tx_${tx.id}")
            }
            setBaselineInitialized(context, "wallet_tx")
        } else {
            list.forEach { tx ->
                val uniqueKey = "tx_${tx.id}"
                val createdAtMs = tx.createdAt?.toDate()?.time ?: 0L
                if (createdAtMs > 0L && cursorCutoff > 0L && createdAtMs < (cursorCutoff - 5000L)) {
                    markEventSeenSilently(context, uniqueKey)
                    return@forEach
                }
                if (!isEventAlreadySeen(context, uniqueKey)) {
                    val typeLower = tx.type.lowercase()
                    // Silently add referral commission directly to wallet without push notification
                    if (typeLower.contains("referral")) {
                        markEventSeenSilently(context, uniqueKey)
                        return@forEach
                    }
                    val isCredit = !typeLower.contains("deduct") && !typeLower.contains("debit")
                    val cleanNote = tx.note
                        .replace(Regex("bonus credited by admin", RegexOption.IGNORE_CASE), "Bonus received")
                        .replace(Regex("credited by admin", RegexOption.IGNORE_CASE), "Received")
                        .replace(Regex("adjusted by admin", RegexOption.IGNORE_CASE), "Adjustment deducted")
                        .replace(Regex("deducted by admin", RegexOption.IGNORE_CASE), "Deducted")
                        .replace(Regex("admin panel", RegexOption.IGNORE_CASE), "Support Desk")
                        .replace(Regex("\\badmin\\b", RegexOption.IGNORE_CASE), "Support")
                        .replace(Regex("\\bfirebase\\b", RegexOption.IGNORE_CASE), "Cloud")
                        .replace(Regex("\\bbackend\\b", RegexOption.IGNORE_CASE), "Server")
                    val bodyText = if (cleanNote.isNotBlank()) {
                        cleanNote
                    } else if (isCredit) {
                        "₹${tx.amount} added to your Task Gullak wallet."
                    } else {
                        "₹${tx.amount} deducted from your Task Gullak wallet."
                    }
                    showSystemNotification(
                        context = context,
                        uniqueKey = uniqueKey,
                        title = if (isCredit) "Received: +₹${tx.amount}" else "Deducted: -₹${tx.amount}",
                        message = bodyText
                    )
                }
            }
        }
    }

    @Synchronized
    fun processUserProfileSnapshot(context: Context, profile: UserProfile) {
        if (profile.userId.isBlank()) return
        val prefs = context.getSharedPreferences(PREFS_NOTIFIED, Context.MODE_PRIVATE)
        val userKey = getActiveUserKey(context)

        if (profile.dismissedNotificationIds.isNotEmpty()) {
            val currentDismissed = HashSet(loadDismissedNotificationIds(context))
            var changed = false
            profile.dismissedNotificationIds.forEach { id ->
                if (currentDismissed.add(id)) changed = true
                if (id.startsWith("push_") && currentDismissed.add(id.removePrefix("push_"))) changed = true
                if (id.startsWith("broadcast_") && currentDismissed.add(id.removePrefix("broadcast_"))) changed = true
            }
            if (changed) {
                val userDismissedKey = "${KEY_DISMISSED_NOTIFICATION_IDS}_$userKey"
                prefs.edit()
                    .putStringSet(userDismissedKey, currentDismissed)
                    .putStringSet(KEY_DISMISSED_NOTIFICATION_IDS, currentDismissed)
                    .apply()
                _dismissedIdsFlow.value = currentDismissed
            }
        }

        val hasBalKey = "${KEY_HAS_LAST_WALLET_BALANCE}_${profile.userId}_$userKey"
        val balKey = "${KEY_LAST_WALLET_BALANCE}_${profile.userId}_$userKey"
        val hasBanKey = "${KEY_HAS_LAST_BANNED_STATE}_${profile.userId}_$userKey"
        val banKey = "${KEY_LAST_BANNED_STATE}_${profile.userId}_$userKey"

        // Track wallet balance state silently without triggering duplicate notifications
        // (processTransactionsSnapshot already handles detailed credit/debit alerts)
        prefs.edit()
            .putBoolean(hasBalKey, true)
            .putLong(balKey, profile.walletBalance)
            .apply()

        if (prefs.getBoolean(hasBanKey, false)) {
            val oldBan = prefs.getBoolean(banKey, profile.isBanned)
            if (oldBan != profile.isBanned) {
                val uniqueKey = "ban_${profile.userId}_${oldBan}_to_${profile.isBanned}"
                if (profile.isBanned) {
                    showSystemNotification(
                        context = context,
                        uniqueKey = uniqueKey,
                        title = "Account Access Restricted",
                        message = profile.banReason.ifBlank { "Your Task Gullak account has been temporarily restricted." }
                    )
                } else {
                    showSystemNotification(
                        context = context,
                        uniqueKey = uniqueKey,
                        title = "Account Access Restored!",
                        message = "Your Task Gullak account access has been restored."
                    )
                }
            }
        }
        prefs.edit()
            .putBoolean(hasBanKey, true)
            .putBoolean(banKey, profile.isBanned)
            .apply()

        val hasBulkKey = "${KEY_HAS_LAST_BULK_STATUS}_${profile.userId}"
        val bulkKey = "${KEY_LAST_BULK_STATUS}_${profile.userId}"
        val newBulkStatus = profile.normalizedBulkStatus
        val isBulkActive = profile.isBulkActive

        val oldBulkStatus = prefs.getString(bulkKey, "none") ?: "none"

        if (isBulkActive) {
            val uniqueKey = "bulk_approved_${profile.userId}"
            if (!isEventAlreadySeen(context, uniqueKey)) {
                showSystemNotification(
                    context = context,
                    uniqueKey = uniqueKey,
                    title = "Bulk Mode Activated! 🚀",
                    message = "Your Bulk Mode access request has been approved by Admin. You can now select multiple devices/items in Offers."
                )
            }
            prefs.edit().putBoolean(hasBulkKey, true).putString(bulkKey, "approved").apply()
        } else {
            if (newBulkStatus == "rejected" && oldBulkStatus != "rejected") {
                val rejectKey = "bulk_rejected_${profile.userId}"
                if (!isEventAlreadySeen(context, rejectKey)) {
                    showSystemNotification(
                        context = context,
                        uniqueKey = rejectKey,
                        title = "Bulk Mode Request Rejected",
                        message = "Your request for Bulk Mode access was not approved. You can continue using Normal Mode."
                    )
                }
            }
            prefs.edit().putBoolean(hasBulkKey, true).putString(bulkKey, newBulkStatus).apply()
        }
    }

    suspend fun encodeProofScreenshotHighQuality(
        context: Context,
        uri: Uri,
        maxDimensionPx: Int = 1280,
        jpegQuality: Int = 92
    ): String? = withContext(Dispatchers.IO) {
        runCatching {
            val rawBytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                ?: return@withContext null
            val opts = BitmapFactory.Options().apply {
                inPreferredConfig = Bitmap.Config.ARGB_8888
                inScaled = false
            }
            val original = BitmapFactory.decodeByteArray(rawBytes, 0, rawBytes.size, opts)
                ?: return@withContext null
            val scale = minOf(1f, maxDimensionPx.toFloat() / maxOf(original.width, original.height).toFloat())
            val resized = if (scale < 1f) {
                Bitmap.createScaledBitmap(
                    original,
                    (original.width * scale).toInt().coerceAtLeast(1),
                    (original.height * scale).toInt().coerceAtLeast(1),
                    true
                )
            } else original
            val out = ByteArrayOutputStream()
            resized.compress(Bitmap.CompressFormat.JPEG, jpegQuality, out)
            "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
        }.getOrNull()
    }

    suspend fun compressUriToBase64DataUrl(
        context: Context,
        uri: Uri,
        maxDimensionPx: Int = 1280,
        jpegQuality: Int = 92
    ): String? {
        return encodeProofScreenshotHighQuality(context, uri, maxDimensionPx, jpegQuality)
    }
}
