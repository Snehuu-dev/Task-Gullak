package com.taskgullak.app.service

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.SetOptions
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import com.taskgullak.app.MainActivity
import com.taskgullak.app.R
import com.taskgullak.app.data.remote.FirebaseEmailDispatchService
import com.taskgullak.app.util.TaskGullakNotificationHelper

/**
 * Lightweight trigger receiver that handles system triggers, FCM remote messages,
 * and schedules background sync workers via WorkManager and AlarmManager.
 */
class NotificationReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        if (intent == null) return
        val appContext = context.applicationContext

        when (val action = intent.action.orEmpty()) {
            ACTION_PULL_LIVE_UPDATES,
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_MY_PACKAGE_REPLACED,
            ACTION_QUICKBOOT_POWERON,
            ACTION_HTC_QUICKBOOT_POWERON -> {
                Log.d(TAG, "Sync trigger: $action")
                TaskGullakNotificationHelper.ensureNotificationChannel(appContext)
                scheduleAlarmManagerSync(appContext)
                TaskGullakSyncWorker.enqueuePeriodicSync(appContext)
                TaskGullakSyncWorker.enqueueImmediateSync(appContext)
                if (action != ACTION_PULL_LIVE_UPDATES) {
                    // After reboot / app update make sure token + topics are healthy again.
                    TaskGullakFcmClient.initialize(appContext)
                }
            }

            ACTION_HANDLE_REMOTE_MESSAGE -> {
                // Used by dispatchSimulatedRemoteMessage() for local testing.
                handleRemoteMessagePayload(
                    context = appContext,
                    title = intent.getStringExtra(EXTRA_TITLE),
                    body = intent.getStringExtra(EXTRA_BODY),
                    data = mapOf("category" to (intent.getStringExtra(EXTRA_CATEGORY) ?: "fcm_push")),
                    messageId = intent.getStringExtra(EXTRA_MESSAGE_ID)
                )
            }
        }
    }

    companion object {
        private const val TAG = "NotificationReceiver"

        const val ACTION_HANDLE_REMOTE_MESSAGE = "com.taskgullak.app.ACTION_HANDLE_REMOTE_MESSAGE"
        const val ACTION_PULL_LIVE_UPDATES = "com.taskgullak.app.ACTION_PULL_LIVE_UPDATES"
        const val ACTION_QUICKBOOT_POWERON = "android.intent.action.QUICKBOOT_POWERON"
        const val ACTION_HTC_QUICKBOOT_POWERON = "com.htc.intent.action.QUICKBOOT_POWERON"
        const val EXTRA_TITLE = "extra_fcm_title"
        const val EXTRA_BODY = "extra_fcm_body"
        const val EXTRA_CATEGORY = "extra_fcm_category"
        const val EXTRA_MESSAGE_ID = "extra_fcm_message_id"

        private const val ALARM_REQUEST_CODE = 8801
        private const val ALARM_INTERVAL_MS = 15 * 60 * 1000L

        private fun alarmPendingIntent(appContext: Context): PendingIntent {
            val intent = Intent(appContext, NotificationReceiver::class.java).apply {
                action = ACTION_PULL_LIVE_UPDATES
            }
            return PendingIntent.getBroadcast(
                appContext,
                ALARM_REQUEST_CODE,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        }

        /** Secondary wake-up chain. WorkManager is the primary fallback; FCM is the primary channel. */
        fun scheduleAlarmManagerSync(context: Context, triggerImmediately: Boolean = false) {
            try {
                val appContext = context.applicationContext
                val alarmManager = appContext.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
                val delayMs = if (triggerImmediately) 500L else ALARM_INTERVAL_MS
                val triggerAt = SystemClock.elapsedRealtime() + delayMs
                val pi = alarmPendingIntent(appContext)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    alarmManager.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi)
                } else {
                    alarmManager.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi)
                }
            } catch (e: Exception) {
                Log.w(TAG, "scheduleAlarmManagerSync failed: ${e.message}")
            }
        }

        fun cancelAlarmManagerSync(context: Context) {
            try {
                val appContext = context.applicationContext
                val alarmManager = appContext.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
                alarmManager.cancel(alarmPendingIntent(appContext))
            } catch (e: Exception) {
                Log.w(TAG, "cancelAlarmManagerSync failed: ${e.message}")
            }
        }

        /**
         * Processes a Firebase [RemoteMessage].
         * A server-supplied data["id"] wins over FCM's messageId so the push can share the SAME
         * key as the Firestore pull path and is never shown twice.
         */
        fun handleRemoteMessage(context: Context, remoteMessage: RemoteMessage) {
            val data = remoteMessage.data
            val resolvedMessageId = data["id"]?.takeIf { it.isNotBlank() }
                ?: data[EXTRA_MESSAGE_ID]?.takeIf { it.isNotBlank() }
                ?: data["messageId"]?.takeIf { it.isNotBlank() }
                ?: remoteMessage.messageId
                ?: "fcm_${System.currentTimeMillis()}"

            handleRemoteMessagePayload(
                context = context,
                title = remoteMessage.notification?.title,
                body = remoteMessage.notification?.body,
                data = data,
                messageId = resolvedMessageId
            )
        }

        fun handleRemoteMessagePayload(
            context: Context,
            title: String?,
            body: String?,
            data: Map<String, String> = emptyMap(),
            messageId: String? = null
        ) {
            val appContext = context.applicationContext
            if (!TaskGullakNotificationHelper.isUserNotificationsEnabled(appContext)) {
                if (!messageId.isNullOrBlank()) {
                    TaskGullakNotificationHelper.markEventSeenSilently(appContext, messageId)
                }
                return
            }

            val resolvedTitle = title?.takeIf { it.isNotBlank() }
                ?: data[EXTRA_TITLE]?.takeIf { it.isNotBlank() }
                ?: data["title"]?.takeIf { it.isNotBlank() }
                ?: data["gcm.notification.title"]?.takeIf { it.isNotBlank() }
                ?: "Task Gullak Live Update"

            val resolvedBody = body?.takeIf { it.isNotBlank() }
                ?: data[EXTRA_BODY]?.takeIf { it.isNotBlank() }
                ?: data["body"]?.takeIf { it.isNotBlank() }
                ?: data["message"]?.takeIf { it.isNotBlank() }
                ?: data["gcm.notification.body"]?.takeIf { it.isNotBlank() }
                ?: "You have a new update in Task Gullak. Tap to view details."

            val resolvedCategory = data[EXTRA_CATEGORY]?.takeIf { it.isNotBlank() }
                ?: data["category"]?.takeIf { it.isNotBlank() }
                ?: data["type"]?.takeIf { it.isNotBlank() }
                ?: "fcm_push"

            val blockedUserIds = data["blockedUserIds"]?.split(",")?.map { it.trim() }?.filter { it.isNotEmpty() }.orEmpty()
            val excludedUserIds = data["excludedUserIds"]?.split(",")?.map { it.trim() }?.filter { it.isNotEmpty() }.orEmpty()
            val targetUserId = data["targetUserId"] ?: data["targetUser"] ?: "all"
            val targetMode = data["targetMode"] ?: data["target_mode"] ?: data["modeType"] ?: data["mode_type"] ?: data["mode"] ?: ""
            val allowedUserIds = data["allowedUserIds"]?.split(",")?.map { it.trim() }?.filter { it.isNotEmpty() }.orEmpty()
            val testerUserIds = data["testerUserIds"]?.split(",")?.map { it.trim() }?.filter { it.isNotEmpty() }.orEmpty()
            val testerEmails = data["testerEmails"]?.split(",")?.map { it.trim() }?.filter { it.isNotEmpty() }.orEmpty()
            val testerOnly = data["testerOnly"] == "1" || data["testNotice"] == "1" || data["isTestMode"] == "1"
            val excludeBulkUsers = data["excludeBulkUsers"] == "1" || data["excludeBulk"] == "1" || data["normalOnly"] == "1" || targetMode.equals("normal", true) || targetMode.equals("tester_normal", true)
            val excludeNormalUsers = data["excludeNormalUsers"] == "1" || data["excludeNormal"] == "1" || data["bulkOnly"] == "1" || data["isBulkNotification"] == "1" || data["isBulk"] == "1" || targetMode.equals("bulk", true) || targetMode.equals("tester_bulk", true)
            val isBulkNotification = data["isBulkNotification"] == "1" || data["isBulk"] == "1" || data["bulkOnly"] == "1" || targetMode.equals("bulk", true) || targetMode.equals("tester_bulk", true)
            val taskId = data["taskId"] ?: data["offerId"] ?: data["task_id"] ?: ""

            if (!TaskGullakNotificationHelper.isNotificationAllowedForUser(
                    context = appContext,
                    blockedUserIds = blockedUserIds,
                    excludedUserIds = excludedUserIds,
                    targetUserId = targetUserId,
                    targetMode = targetMode,
                    allowedUserIds = allowedUserIds,
                    testerUserIds = testerUserIds,
                    testerEmails = testerEmails,
                    testerOnly = testerOnly,
                    excludeBulkUsers = excludeBulkUsers,
                    excludeNormalUsers = excludeNormalUsers,
                    isBulkNotification = isBulkNotification
                )
            ) {
                Log.d(TAG, "Notification suppressed: user blocked or not targeted")
                return
            }

            val uniqueId = if (taskId.isNotBlank()) {
                "task_live_$taskId"
            } else {
                messageId?.takeIf { it.isNotBlank() }
                    ?: "fcm_${resolvedTitle.hashCode()}_${resolvedBody.hashCode()}_${System.currentTimeMillis() / 1000}"
            }

            // De-dupe: FCM re-delivery, or the same event already shown by the Firestore pull path.
            if (TaskGullakNotificationHelper.isEventAlreadySeen(appContext, uniqueId)) {
                Log.d(TAG, "Skipping already-seen message $uniqueId")
                return
            }

            if (!TaskGullakNotificationHelper.claimContentFingerprint(appContext, resolvedTitle, resolvedBody)) {
                Log.d(TAG, "Skipping duplicate content for $uniqueId")
                TaskGullakNotificationHelper.markEventSeenSilently(appContext, uniqueId)
                return
            }

            TaskGullakNotificationHelper.recordReceivedPushNotification(
                context = appContext,
                id = uniqueId,
                title = resolvedTitle,
                message = resolvedBody,
                category = resolvedCategory
            )

            val shown = displayLocalNotification(
                context = appContext,
                uniqueId = uniqueId,
                title = resolvedTitle,
                message = resolvedBody
            )
            if (shown) {
                TaskGullakNotificationHelper.markEventSeenSilently(appContext, uniqueId)
            }
        }

        /** Returns true only if the notification was actually posted. */
        fun displayLocalNotification(
            context: Context,
            uniqueId: String,
            title: String,
            message: String
        ): Boolean {
            val appContext = context.applicationContext
            if (!TaskGullakNotificationHelper.isUserNotificationsEnabled(appContext)) {
                TaskGullakNotificationHelper.markEventSeenSilently(appContext, uniqueId)
                return false
            }
            TaskGullakNotificationHelper.ensureNotificationChannel(context)
            if (!TaskGullakNotificationHelper.areNotificationsEnabled(context)) {
                Log.w(TAG, "Notifications disabled/denied; recorded in-app only.")
                return false
            }

            val launchIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra(TaskGullakNotificationHelper.EXTRA_OPEN_NOTIFICATIONS, true)
            }
            val pendingIntent = PendingIntent.getActivity(
                context,
                uniqueId.hashCode(),
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val notification = NotificationCompat.Builder(
                context,
                TaskGullakNotificationHelper.CHANNEL_ID
            )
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
                .build()

            return try {
                NotificationManagerCompat.from(context).notify(uniqueId.hashCode(), notification)
                true
            } catch (e: SecurityException) {
                Log.w(TAG, "SecurityException posting local notification: ${e.message}")
                false
            }
        }

        /** Local test helper: simulates an incoming message. */
        fun dispatchSimulatedRemoteMessage(
            context: Context,
            title: String,
            body: String,
            category: String = "fcm_push",
            delayMillis: Long = 0L
        ) {
            val appContext = context.applicationContext
            val sendBroadcastTask = Runnable {
                val messageId = "fcm_sim_${System.currentTimeMillis()}"
                val intent = Intent(appContext, NotificationReceiver::class.java).apply {
                    action = ACTION_HANDLE_REMOTE_MESSAGE
                    putExtra(EXTRA_TITLE, title)
                    putExtra(EXTRA_BODY, body)
                    putExtra(EXTRA_CATEGORY, category)
                    putExtra(EXTRA_MESSAGE_ID, messageId)
                }
                appContext.sendBroadcast(intent)
            }

            if (delayMillis <= 0L) {
                sendBroadcastTask.run()
            } else {
                Handler(Looper.getMainLooper()).postDelayed(sendBroadcastTask, delayMillis)
            }
        }
    }
}

/**
 * Receives FCM messages and token refreshes.
 */
class TaskGullakFirebaseMessagingService : FirebaseMessagingService() {

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        TaskGullakNotificationHelper.saveFcmToken(applicationContext, token)
        TaskGullakFcmClient.syncFcmTokenToFirestore(applicationContext, token)
        TaskGullakFcmClient.subscribeDefaultTopics(applicationContext)
    }

    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        super.onMessageReceived(remoteMessage)
        try {
            NotificationReceiver.handleRemoteMessage(applicationContext, remoteMessage)
        } catch (e: Exception) {
            Log.e("TGFirebaseService", "Failed handling FCM message: ${e.message}", e)
        }
    }
}

/**
 * FCM client helper: token, topics, and login/logout lifecycle.
 */
object TaskGullakFcmClient {
    private const val TAG = "TaskGullakFcmClient"

    private val DEFAULT_TOPICS = setOf(
        "all_users",
        "task_gullak_broadcasts",
        "new_tasks"
    )
    private val MODE_TOPICS = setOf("bulk_users", "normal_users")

    fun initialize(context: Context) {
        val appContext = context.applicationContext
        TaskGullakNotificationHelper.ensureNotificationChannel(appContext)
        TaskGullakNotificationHelper.loadPersistedPushHistory(appContext)

        try {
            val messaging = FirebaseMessaging.getInstance()
            messaging.isAutoInitEnabled = true
            messaging.token
                .addOnSuccessListener { token ->
                    if (!token.isNullOrBlank()) {
                        TaskGullakNotificationHelper.saveFcmToken(appContext, token)
                        syncFcmTokenToFirestore(appContext, token)
                    }
                }
                .addOnFailureListener { Log.w(TAG, "Fetching FCM token failed: ${it.message}") }
            subscribeDefaultTopics(appContext)
        } catch (e: Exception) {
            Log.w(TAG, "initialize failed (Play Services missing?): ${e.message}")
        }
    }

    fun syncFcmTokenToFirestore(context: Context, token: String) {
        if (token.isBlank()) return
        val uid = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser?.uid
            ?: FirebaseEmailDispatchService.resolveActiveFirestoreUserId(context)
        if (uid.isNullOrBlank()) {
            Log.d(TAG, "No user yet; token saved locally and will sync after login.")
            return
        }
        runCatching {
            TaskGullakNotificationHelper.firestore(context)
                .collection("users").document(uid)
                .set(
                    mapOf(
                        "fcmToken" to token,
                        "updatedAt" to FieldValue.serverTimestamp()
                    ),
                    SetOptions.merge()
                )
                .addOnFailureListener { Log.w(TAG, "Token sync to Firestore failed: ${it.message}") }
        }.onFailure { Log.w(TAG, "Token sync error: ${it.message}") }
    }

    fun subscribeDefaultTopics(context: Context) {
        try {
            val messaging = FirebaseMessaging.getInstance()
            if (!TaskGullakNotificationHelper.isUserNotificationsEnabled(context)) {
                (DEFAULT_TOPICS + MODE_TOPICS).forEach { topic ->
                    messaging.unsubscribeFromTopic(topic)
                }
                return
            }
            DEFAULT_TOPICS.forEach { topic ->
                messaging.subscribeToTopic(topic).addOnCompleteListener {
                    if (!it.isSuccessful) Log.w(TAG, "subscribe($topic) failed: ${it.exception?.message}")
                }
            }
            TaskGullakNotificationHelper.saveSubscribedTopics(context, DEFAULT_TOPICS)
        } catch (e: Exception) {
            Log.w(TAG, "subscribeDefaultTopics failed: ${e.message}")
        }
    }

    fun onUserLoggedIn(context: Context) {
        val appContext = context.applicationContext
        initialize(appContext)
        TaskGullakSyncWorker.enqueuePeriodicSync(appContext)
        TaskGullakSyncWorker.enqueueImmediateSync(appContext)
    }

    fun onUserLoggingOut(context: Context, onDone: () -> Unit = {}) {
        val appContext = context.applicationContext

        fun finish() {
            try {
                val messaging = FirebaseMessaging.getInstance()
                (DEFAULT_TOPICS + MODE_TOPICS).forEach { messaging.unsubscribeFromTopic(it) }
                messaging.deleteToken().addOnCompleteListener {
                    TaskGullakNotificationHelper.clearSavedFcmToken(appContext)
                    TaskGullakSyncWorker.cancelSync(appContext)
                    onDone()
                }
            } catch (e: Exception) {
                Log.w(TAG, "Logout cleanup failed: ${e.message}")
                TaskGullakSyncWorker.cancelSync(appContext)
                onDone()
            }
        }

        val uid = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser?.uid
            ?: FirebaseEmailDispatchService.resolveActiveFirestoreUserId(appContext)
        if (uid.isNullOrBlank()) {
            finish()
            return
        }
        try {
            TaskGullakNotificationHelper.firestore(appContext)
                .collection("users").document(uid)
                .set(mapOf("fcmToken" to FieldValue.delete()), SetOptions.merge())
                .addOnCompleteListener { finish() }
        } catch (e: Exception) {
            Log.w(TAG, "Could not clear token on logout: ${e.message}")
            finish()
        }
    }
}
