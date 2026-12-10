package com.taskgullak.app.util

import android.app.Activity
import android.content.Context
import android.util.Log
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.SystemUpdate
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import com.google.android.play.core.appupdate.AppUpdateInfo
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.InstallStateUpdatedListener
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability
import com.google.firebase.remoteconfig.FirebaseRemoteConfig
import com.google.firebase.remoteconfig.FirebaseRemoteConfigSettings
import com.taskgullak.app.BuildConfig
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * State representing Google Play In-App Update progress and status.
 */
sealed interface InAppUpdateStatus {
    object Idle : InAppUpdateStatus
    object Checking : InAppUpdateStatus
    data class UpdateAvailable(
        val appUpdateInfo: AppUpdateInfo,
        val isImmediate: Boolean
    ) : InAppUpdateStatus
    data class Downloading(val bytesDownloaded: Long, val totalBytes: Long) : InAppUpdateStatus
    object Downloaded : InAppUpdateStatus
    data class Failed(val message: String) : InAppUpdateStatus
}

/**
 * Manager handling Firebase Remote Config & Firestore configuration for In-App Updates.
 */
object RemoteConfigManager {

    private const val TAG = "RemoteConfigManager"

    // Remote Config / Firestore Keys
    const val KEY_FORCE_UPDATE = "force_update"
    const val KEY_MIN_REQUIRED_VERSION = "min_required_version_code"
    const val KEY_UPDATE_TITLE = "update_title"
    const val KEY_UPDATE_MESSAGE = "update_message"

    private var firestoreForceUpdate: Boolean? = null
    private var firestoreMinVersion: Long? = null
    private var firestoreTitle: String? = null
    private var firestoreMessage: String? = null

    fun initialize(context: Context, onConfigReady: () -> Unit = {}) {
        try {
            TaskGullakNotificationHelper.firestore(context)
                .collection("app_config")
                .document("update_settings")
                .get()
                .addOnSuccessListener { doc ->
                    if (doc != null && doc.exists()) {
                        firestoreForceUpdate = doc.getBoolean(KEY_FORCE_UPDATE)
                        firestoreMinVersion = doc.getLong(KEY_MIN_REQUIRED_VERSION)
                        firestoreTitle = doc.getString(KEY_UPDATE_TITLE)
                        firestoreMessage = doc.getString(KEY_UPDATE_MESSAGE)
                    }
                    fetchRemoteConfig(onConfigReady)
                }
                .addOnFailureListener {
                    fetchRemoteConfig(onConfigReady)
                }
        } catch (_: Exception) {
            fetchRemoteConfig(onConfigReady)
        }
    }

    private fun fetchRemoteConfig(onConfigReady: () -> Unit) {
        try {
            val remoteConfig = FirebaseRemoteConfig.getInstance()
            val configSettings = FirebaseRemoteConfigSettings.Builder()
                .setMinimumFetchIntervalInSeconds(if (BuildConfig.DEBUG) 0L else 3600L)
                .build()
            remoteConfig.setConfigSettingsAsync(configSettings)

            val defaults = mapOf(
                KEY_FORCE_UPDATE to false,
                KEY_MIN_REQUIRED_VERSION to 1L,
                KEY_UPDATE_TITLE to "New Update Available 🚀",
                KEY_UPDATE_MESSAGE to "A new version of Task Gullak with UI fixes, assets, and performance improvements is available on Google Play."
            )
            remoteConfig.setDefaultsAsync(defaults)

            remoteConfig.fetchAndActivate()
                .addOnCompleteListener { task ->
                    if (task.isSuccessful) {
                        Log.d(TAG, "Remote Config fetched & activated successfully.")
                    } else {
                        Log.w(TAG, "Remote Config fetch failed, using default values.")
                    }
                    onConfigReady()
                }
        } catch (e: Exception) {
            Log.w(TAG, "Error initializing Remote Config: ${e.message}")
            onConfigReady()
        }
    }

    fun isForceUpdateRequired(currentVersionCode: Long): Boolean {
        if (firestoreForceUpdate == true) return true
        if (firestoreMinVersion != null && currentVersionCode < firestoreMinVersion!!) return true

        return try {
            val remoteConfig = FirebaseRemoteConfig.getInstance()
            val forceFlag = remoteConfig.getBoolean(KEY_FORCE_UPDATE)
            val minVersion = remoteConfig.getLong(KEY_MIN_REQUIRED_VERSION)
            forceFlag || (currentVersionCode < minVersion)
        } catch (_: Exception) {
            false
        }
    }

    fun getUpdateTitle(): String {
        return firestoreTitle?.ifBlank { null } ?: try {
            FirebaseRemoteConfig.getInstance().getString(KEY_UPDATE_TITLE)
                .ifBlank { "New Update Available 🚀" }
        } catch (_: Exception) {
            "New Update Available 🚀"
        }
    }

    fun getUpdateMessage(): String {
        return firestoreMessage?.ifBlank { null } ?: try {
            FirebaseRemoteConfig.getInstance().getString(KEY_UPDATE_MESSAGE)
                .ifBlank { "A new version with performance improvements is available on Google Play." }
        } catch (_: Exception) {
            "A new version with performance improvements is available on Google Play."
        }
    }
}

/**
 * Controller class managing Google Play AppUpdateManager and download listeners.
 */
class InAppUpdateController(private val context: Context) {

    private val appUpdateManager: AppUpdateManager = AppUpdateManagerFactory.create(context)

    private val _statusFlow = MutableStateFlow<InAppUpdateStatus>(InAppUpdateStatus.Idle)
    val statusFlow: StateFlow<InAppUpdateStatus> = _statusFlow.asStateFlow()

    private val installStateListener = InstallStateUpdatedListener { state ->
        when (state.installStatus()) {
            InstallStatus.DOWNLOADING -> {
                _statusFlow.value = InAppUpdateStatus.Downloading(
                    bytesDownloaded = state.bytesDownloaded(),
                    totalBytes = state.totalBytesToDownload()
                )
            }
            InstallStatus.DOWNLOADED -> {
                _statusFlow.value = InAppUpdateStatus.Downloaded
            }
            InstallStatus.FAILED -> {
                _statusFlow.value = InAppUpdateStatus.Failed("Update download failed.")
            }
            else -> {
                // Other transient states
            }
        }
    }

    fun registerListener() {
        try {
            appUpdateManager.registerListener(installStateListener)
        } catch (_: Exception) {
        }
    }

    fun unregisterListener() {
        try {
            appUpdateManager.unregisterListener(installStateListener)
        } catch (_: Exception) {
        }
    }

    fun checkForUpdate(currentVersionCode: Long) {
        _statusFlow.value = InAppUpdateStatus.Checking
        RemoteConfigManager.initialize(context) {
            appUpdateManager.appUpdateInfo.addOnSuccessListener { appUpdateInfo ->
                if (appUpdateInfo.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE) {
                    val forceRequired = RemoteConfigManager.isForceUpdateRequired(currentVersionCode)
                    val isImmediateAllowed = appUpdateInfo.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE)
                    val isFlexibleAllowed = appUpdateInfo.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE)

                    val isImmediate = forceRequired && isImmediateAllowed
                    if (isImmediate || isFlexibleAllowed) {
                        _statusFlow.value = InAppUpdateStatus.UpdateAvailable(
                            appUpdateInfo = appUpdateInfo,
                            isImmediate = isImmediate
                        )
                    } else {
                        _statusFlow.value = InAppUpdateStatus.Idle
                    }
                } else if (appUpdateInfo.installStatus() == InstallStatus.DOWNLOADED) {
                    _statusFlow.value = InAppUpdateStatus.Downloaded
                } else {
                    _statusFlow.value = InAppUpdateStatus.Idle
                }
            }.addOnFailureListener { e ->
                Log.w("InAppUpdateController", "Check for update failed: ${e.message}")
                _statusFlow.value = InAppUpdateStatus.Idle
            }
        }
    }

    fun handleOnResume(currentVersionCode: Long, activity: Activity) {
        appUpdateManager.appUpdateInfo.addOnSuccessListener { appUpdateInfo ->
            val forceRequired = RemoteConfigManager.isForceUpdateRequired(currentVersionCode)
            // If an immediate update is already in progress, resume it
            if (appUpdateInfo.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS && forceRequired) {
                try {
                    appUpdateManager.startUpdateFlowForResult(
                        appUpdateInfo,
                        activity,
                        AppUpdateOptions.defaultOptions(AppUpdateType.IMMEDIATE),
                        1099
                    )
                } catch (e: Exception) {
                    Log.w("InAppUpdateController", "Resume immediate update failed: ${e.message}")
                }
            } else if (appUpdateInfo.installStatus() == InstallStatus.DOWNLOADED) {
                _statusFlow.value = InAppUpdateStatus.Downloaded
            }
        }
    }

    fun completeUpdate() {
        try {
            appUpdateManager.completeUpdate()
        } catch (e: Exception) {
            Log.w("InAppUpdateController", "Complete update failed: ${e.message}")
        }
    }

    fun startUpdateFlow(
        activity: Activity,
        appUpdateInfo: AppUpdateInfo,
        isImmediate: Boolean,
        launcher: ActivityResultLauncher<IntentSenderRequest>
    ) {
        val updateType = if (isImmediate) AppUpdateType.IMMEDIATE else AppUpdateType.FLEXIBLE
        val options = AppUpdateOptions.defaultOptions(updateType)

        try {
            appUpdateManager.startUpdateFlowForResult(
                appUpdateInfo,
                launcher,
                options
            )
        } catch (e: Exception) {
            Log.w("InAppUpdateController", "Start update flow failed: ${e.message}")
        }
    }
}

/**
 * Jetpack Compose Composable component that connects Google Play In-App Updates and Firebase
 * Remote Config to the Compose UI lifecycle and performs 100% silent, automatic background downloads and installs.
 */
@Composable
fun InAppUpdateHandler(
    currentVersionCode: Long = BuildConfig.VERSION_CODE.toLong(),
    content: @Composable () -> Unit
) {
    val context = LocalContext.current
    val activity = context as? Activity
    val lifecycleOwner = LocalLifecycleOwner.current

    val controller = remember { InAppUpdateController(context.applicationContext) }
    val status by controller.statusFlow.collectAsState()

    val launcher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartIntentSenderForResult()
    ) { result ->
        if (result.resultCode != Activity.RESULT_OK) {
            Log.d("InAppUpdateHandler", "Update flow result: ${result.resultCode}")
        }
    }

    // Register Google Play download listener
    DisposableEffect(Unit) {
        controller.registerListener()
        onDispose {
            controller.unregisterListener()
        }
    }

    // Check for updates on startup
    LaunchedEffect(Unit) {
        controller.checkForUpdate(currentVersionCode)
    }

    // Handle onResume lifecycle event to resume in-progress immediate updates or completed downloads
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME && activity != null) {
                controller.handleOnResume(currentVersionCode, activity)
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
        }
    }

    // Auto-complete installation as soon as silent background download finishes
    LaunchedEffect(status) {
        if (status is InAppUpdateStatus.Downloaded) {
            Log.d("InAppUpdateHandler", "Background update downloaded! Auto-completing installation.")
            controller.completeUpdate()
        }
    }

    // Silent Automatic Background Download vs Mandatory Immediate Flow
    val currentStatus = status
    if (currentStatus is InAppUpdateStatus.UpdateAvailable) {
        androidx.compose.material3.AlertDialog(
            onDismissRequest = { /* Non-dismissible compulsory update */ },
            shape = RoundedCornerShape(24.dp),
            containerColor = androidx.compose.ui.graphics.Color.White,
            icon = {
                Box(
                    modifier = Modifier
                        .size(56.dp)
                        .clip(CircleShape)
                        .background(androidx.compose.ui.graphics.Color(0xFFEEF2FF)),
                    contentAlignment = Alignment.Center
                ) {
                    Text("🚀", fontSize = 28.sp)
                }
            },
            title = {
                Text(
                    text = RemoteConfigManager.getUpdateTitle(),
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp,
                    color = androidx.compose.ui.graphics.Color(0xFF1E1B4B),
                    textAlign = androidx.compose.ui.text.style.TextAlign.Center,
                    modifier = Modifier.fillMaxWidth()
                )
            },
            text = {
                Text(
                    text = RemoteConfigManager.getUpdateMessage(),
                    fontSize = 13.5.sp,
                    color = androidx.compose.ui.graphics.Color(0xFF475569),
                    textAlign = androidx.compose.ui.text.style.TextAlign.Center,
                    lineHeight = 19.sp
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (activity != null) {
                            controller.startUpdateFlow(
                                activity = activity,
                                appUpdateInfo = currentStatus.appUpdateInfo,
                                isImmediate = true,
                                launcher = launcher
                            )
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = androidx.compose.ui.graphics.Color(0xFF6366F1)),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 8.dp)
                ) {
                    Text(
                        text = "Update Now",
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        color = androidx.compose.ui.graphics.Color.White
                    )
                }
            },
            properties = androidx.compose.ui.window.DialogProperties(
                dismissOnBackPress = false,
                dismissOnClickOutside = false
            )
        )
    }

    Box(modifier = Modifier) {
        content()

        // Non-intrusive bottom notification banner when background update is downloaded & ready
        AnimatedVisibility(
            visible = status is InAppUpdateStatus.Downloaded,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(16.dp)
        ) {
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
                elevation = CardDefaults.cardElevation(defaultElevation = 8.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.Default.SystemUpdate,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onPrimaryContainer
                    )
                    Spacer(modifier = Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Updating Task Gullak...",
                            fontWeight = FontWeight.Bold,
                            fontSize = 15.sp,
                            color = MaterialTheme.colorScheme.onPrimaryContainer
                        )
                        Text(
                            text = "New features are applying automatically.",
                            fontSize = 13.sp,
                            color = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.8f)
                        )
                    }
                    Button(
                        onClick = { controller.completeUpdate() },
                        colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary)
                    ) {
                        Text("Reload")
                    }
                }
            }
        }
    }
}
