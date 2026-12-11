package com.taskgullak.app.ui.theme

import android.content.Context
import android.util.Log
import androidx.compose.runtime.staticCompositionLocalOf
import com.google.firebase.firestore.ListenerRegistration
import com.taskgullak.app.util.TaskGullakNotificationHelper
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

enum class AppThemeMode(val key: String, val label: String) {
    LIGHT("light", "Light"),
    DARK("dark", "Dark"),
    AUTO("auto", "Auto");

    companion object {
        fun fromKey(key: String): AppThemeMode {
            return values().firstOrNull { it.key.equals(key, ignoreCase = true) } ?: LIGHT
        }
    }
}

val LocalAppDarkTheme = staticCompositionLocalOf { false }

object AppThemeManager {
    private const val TAG = "AppThemeManager"
    private const val PREFS_NAME = "task_gullak_theme_prefs"
    private const val KEY_MODE = "app_theme_mode"
    private const val KEY_LAST_ALLOWED = "app_theme_last_allowed"

    private val _isDarkAutoAllowed = MutableStateFlow(false)
    val isDarkAutoAllowed: StateFlow<Boolean> = _isDarkAutoAllowed.asStateFlow()

    private val _selectedMode = MutableStateFlow(AppThemeMode.LIGHT)
    val selectedMode: StateFlow<AppThemeMode> = _selectedMode.asStateFlow()

    private var listenerRegistration: ListenerRegistration? = null
    private var isInitialized = false

    fun initPrefs(context: Context) {
        if (isInitialized) return
        val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val savedKey = prefs.getString(KEY_MODE, AppThemeMode.LIGHT.key) ?: AppThemeMode.LIGHT.key
        val savedAllowed = prefs.getBoolean(KEY_LAST_ALLOWED, false)
        _selectedMode.value = AppThemeMode.fromKey(savedKey)
        _isDarkAutoAllowed.value = savedAllowed
        isInitialized = true
    }

    @Synchronized
    fun startObserving(context: Context) {
        val appCtx = context.applicationContext
        initPrefs(appCtx)
        if (listenerRegistration != null) return

        try {
            val firestore = TaskGullakNotificationHelper.firestore(appCtx)
            listenerRegistration = firestore.collection("app_config")
                .document("appearance")
                .addSnapshotListener { snap, error ->
                    if (error != null) {
                        Log.w(TAG, "Appearance config listener note: ${error.message}")
                        return@addSnapshotListener
                    }
                    val isAllowed = snap != null && snap.exists() && (
                        snap.getBoolean("allowDarkAutoMode") == true ||
                        snap.getBoolean("darkModeAllowed") == true
                    )
                    _isDarkAutoAllowed.value = isAllowed
                    val prefs = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    prefs.edit().putBoolean(KEY_LAST_ALLOWED, isAllowed).apply()
                }
        } catch (e: Exception) {
            Log.w(TAG, "startObserving appearance failed: ${e.message}")
        }
    }

    fun setThemeMode(context: Context, mode: AppThemeMode) {
        val appCtx = context.applicationContext
        _selectedMode.value = mode
        val prefs = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putString(KEY_MODE, mode.key).apply()
    }

    fun isDarkThemeEffective(
        isAllowed: Boolean,
        mode: AppThemeMode,
        isSystemDark: Boolean
    ): Boolean {
        if (!isAllowed) return false
        return when (mode) {
            AppThemeMode.LIGHT -> false
            AppThemeMode.DARK -> true
            AppThemeMode.AUTO -> isSystemDark
        }
    }
}
