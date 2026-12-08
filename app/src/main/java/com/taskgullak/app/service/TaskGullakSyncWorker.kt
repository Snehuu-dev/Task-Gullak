package com.taskgullak.app.service

import android.content.Context
import android.util.Log
import androidx.work.BackoffPolicy
import androidx.work.CoroutineWorker
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.google.android.gms.tasks.Task
import com.google.android.gms.tasks.Tasks
import com.google.firebase.firestore.Query
import com.taskgullak.app.data.model.AdminTask
import com.taskgullak.app.data.model.parseTaskTestAccess
import com.taskgullak.app.data.model.BroadcastNotification
import com.taskgullak.app.data.model.TaskSubmission
import com.taskgullak.app.data.model.UserProfile
import com.taskgullak.app.data.model.WalletTransaction
import com.taskgullak.app.data.remote.FirebaseEmailDispatchService
import com.taskgullak.app.util.TaskGullakNotificationHelper
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.concurrent.TimeUnit

/**
 * Pulls the latest state from Firestore and feeds the TaskGullakNotificationHelper processors.
 * Shared by the WorkManager worker (primary fallback) and any manual call.
 *
 * FIX vs. the old receiver code: errors are LOGGED (PERMISSION_DENIED etc. used to be swallowed by
 * runCatching{}.getOrNull() and looked like "no data"), and reads are limited to keep Firestore cost sane.
 */
object TaskGullakSyncRunner {
    private const val TAG = "TGSyncRunner"
    private const val AWAIT_TIMEOUT_SEC = 20L

    /** @return true when everything that could be read was read; false if any read failed (=> retry). */
    suspend fun pullOnce(context: Context): Boolean = withContext(Dispatchers.IO) {
        val appContext = context.applicationContext
        val uid = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser?.uid
            ?: FirebaseEmailDispatchService.resolveActiveFirestoreUserId(appContext)
        if (uid.isNullOrBlank()) {
            Log.d(TAG, "No active user; nothing to sync.")
            return@withContext true
        }

        val db = TaskGullakNotificationHelper.firestore(appContext)
        var anyFailure = false

        fun <T> await(label: String, task: Task<T>): T? = try {
            Tasks.await(task, AWAIT_TIMEOUT_SEC, TimeUnit.SECONDS)
        } catch (e: Exception) {
            anyFailure = true
            Log.w(TAG, "Read '$label' failed: ${e.javaClass.simpleName}: ${e.message}")
            null
        }

        // 1) Profile (wallet, ban, bulk status, dismissed ids)
        val userSnap = await("user", db.collection("users").document(uid).get())
        val isBulkActive = userSnap?.let {
            val bulkMode = it.getBoolean("bulkMode") ?: false
            val bulkStatus = it.getString("bulkStatus").orEmpty()
            bulkMode || bulkStatus.equals("approved", true) || bulkStatus.equals("active", true)
        } ?: false

        if (userSnap != null && userSnap.exists()) {
            val profile = try {
                userSnap.toObject(UserProfile::class.java)?.copy(userId = uid)
            } catch (e: Exception) {
                Log.w(TAG, "Profile mapping failed: ${e.message}")
                null
            }
            if (profile != null) {
                TaskGullakNotificationHelper.processUserProfileSnapshot(appContext, profile)
            }
        }

        // 2) Broadcasts (latest 30 only)
        val bSnap = await(
            "broadcasts",
            db.collection("broadcasts").orderBy("createdAt", Query.Direction.DESCENDING).limit(30).get()
        )
        if (bSnap != null) {
            val broadcasts = bSnap.documents.mapNotNull { doc ->
                val data = doc.data ?: return@mapNotNull null
                val isActive = (data["active"] as? Boolean) ?: (data["isActive"] as? Boolean) ?: true
                if (!isActive) null
                else BroadcastNotification(
                    id = doc.id,
                    title = (data["title"] as? String) ?: "",
                    message = (data["message"] as? String) ?: (data["body"] as? String) ?: "",
                    type = (data["type"] as? String) ?: "broadcast",
                    targetUserId = (data["targetUserId"] as? String) ?: "all",
                    active = true,
                    durationMinutes = com.taskgullak.app.data.model.parseBroadcastDurationMinutes(data),
                    expiresAtMillis = com.taskgullak.app.data.model.parseBroadcastExpiresAtMillis(data),
                    createdAt = data["createdAt"] as? com.google.firebase.Timestamp
                )
            }
            TaskGullakNotificationHelper.processBroadcastsSnapshot(appContext, broadcasts)
        }

        // 3) Tasks
        val tSnap = await("tasks", db.collection("tasks").limit(200).get())
        if (tSnap != null) {
            val activeTasks = tSnap.documents.mapNotNull { doc ->
                val data = doc.data ?: return@mapNotNull null
                val isActive = (data["active"] as? Boolean) ?: (data["isActive"] as? Boolean) ?: true
                val statusStr = doc.getString("status")?.lowercase().orEmpty()
                val testAccess = parseTaskTestAccess(data)
                if (!isActive || statusStr == "inactive" || statusStr == "archived") null
                else AdminTask(
                    id = doc.id,
                    title = (data["title"] as? String) ?: (data["appName"] as? String) ?: "",
                    rewardInr = ((data["rewardInr"] as? Number) ?: (data["rewardAmount"] as? Number))?.toLong() ?: 0L,
                    active = true,
                    modeType = (data["modeType"] as? String) ?: (data["mode_type"] as? String) ?: "NORMAL",
                    status = statusStr.ifBlank { "active" },
                    isTestMode = testAccess.isTestMode,
                    isBulkTestMode = testAccess.isBulkTestMode,
                    testerEmails = testAccess.testerEmails,
                    testerUserIds = testAccess.testerUserIds
                ).toAvailableTask()
            }
            TaskGullakNotificationHelper.processTasksSnapshot(appContext, activeTasks, isBulkActive)
        }

        // 4) This user's submissions
        val subSnap = await("submissions", db.collection("submissions").whereEqualTo("userId", uid).get())
        if (subSnap != null) {
            val submissions = subSnap.documents.mapNotNull { doc ->
                try {
                    doc.toObject(TaskSubmission::class.java)?.copy(id = doc.id)
                } catch (_: Exception) {
                    null
                }
            }
            TaskGullakNotificationHelper.processSubmissionsSnapshot(appContext, submissions)
        }

        // 5) Latest 30 wallet transactions
        val txSnap = await(
            "transactions",
            db.collection("users").document(uid).collection("transactions")
                .orderBy("createdAt", Query.Direction.DESCENDING).limit(30).get()
        )
        if (txSnap != null) {
            val transactions = txSnap.documents.mapNotNull { doc ->
                try {
                    doc.toObject(WalletTransaction::class.java)?.copy(id = doc.id)
                } catch (_: Exception) {
                    null
                }
            }
            TaskGullakNotificationHelper.processTransactionsSnapshot(appContext, transactions)
        }

        !anyFailure
    }
}

/** WorkManager worker: survives swipe-away, process death and reboot (not a user "Force stop"). */
class TaskGullakSyncWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        return try {
            TaskGullakNotificationHelper.ensureNotificationChannel(applicationContext)
            val ok = TaskGullakSyncRunner.pullOnce(applicationContext)
            if (ok || runAttemptCount >= 3) Result.success() else Result.retry()
        } catch (e: Exception) {
            Log.w("TGSyncWorker", "Sync crashed: ${e.message}", e)
            if (runAttemptCount >= 3) Result.success() else Result.retry()
        }
    }

    /**
     * Backward-compatible API: your existing code (MainActivity, TaskGullakBackgroundSyncService)
     * already calls these three functions on TaskGullakSyncWorker.
     */
    companion object {
        fun enqueuePeriodicSync(context: Context) = TaskGullakSyncScheduler.schedule(context)

        fun enqueueImmediateSync(context: Context) = TaskGullakSyncScheduler.syncNow(context)

        fun cancelSync(context: Context) = TaskGullakSyncScheduler.cancelAll(context)
    }
}

object TaskGullakSyncScheduler {
    private const val PERIODIC_WORK = "tg_periodic_sync"
    private const val ONCE_WORK = "tg_once_sync"

    private fun constraints() = Constraints.Builder()
        .setRequiredNetworkType(NetworkType.CONNECTED)
        .build()

    /** Idempotent. Call from Application.onCreate(), after login, and from the boot receiver. */
    fun schedule(context: Context) {
        val appContext = context.applicationContext
        val periodic = PeriodicWorkRequestBuilder<TaskGullakSyncWorker>(15, TimeUnit.MINUTES)
            .setConstraints(constraints())
            .setBackoffCriteria(BackoffPolicy.LINEAR, 30, TimeUnit.SECONDS)
            .build()
        WorkManager.getInstance(appContext)
            .enqueueUniquePeriodicWork(PERIODIC_WORK, ExistingPeriodicWorkPolicy.KEEP, periodic)
    }

    /** One immediate sync (KEEP: never cancels a sync that is already running). */
    fun syncNow(context: Context) {
        val appContext = context.applicationContext
        val once = OneTimeWorkRequestBuilder<TaskGullakSyncWorker>()
            .setConstraints(constraints())
            .setBackoffCriteria(BackoffPolicy.LINEAR, 30, TimeUnit.SECONDS)
            .build()
        WorkManager.getInstance(appContext)
            .enqueueUniqueWork(ONCE_WORK, ExistingWorkPolicy.KEEP, once)
    }

    fun cancelAll(context: Context) {
        val appContext = context.applicationContext
        WorkManager.getInstance(appContext).cancelUniqueWork(PERIODIC_WORK)
        WorkManager.getInstance(appContext).cancelUniqueWork(ONCE_WORK)
        NotificationReceiver.cancelAlarmManagerSync(appContext)
    }
}