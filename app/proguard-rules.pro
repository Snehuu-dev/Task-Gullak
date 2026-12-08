# =========================================================================
# TASK GULLAK — ADVANCED R8 OBFUSCATION & ANTI-DECOMPILE RULES
# =========================================================================

# Optimization & Aggressive Repackaging / Renaming
-optimizationpasses 5
-allowaccessmodification
-overloadaggressively
-repackageclasses 'com.taskgullak.app.o'
-dontusemixedcaseclassnames

# Strip All Source File, Line Number, and Variable Table Debugging Attributes
-renamesourcefileattribute ''
-keepattributes !SourceFile,!LineNumberTable,!LocalVariableTable,!LocalVariableTypeTable,!SourceDir,!Deprecated,!Signature

# Hide Synthetic Parameter Names and Annotations from Decompilers
-keepattributes RuntimeVisibleAnnotations,RuntimeInvisibleAnnotations,RuntimeVisibleParameterAnnotations,RuntimeInvisibleParameterAnnotations

# Keep App Entry Points & Models
-keep class com.taskgullak.app.MainActivity { *; }
-keep class com.taskgullak.app.data.model.** { *; }
-keepclassmembers class com.taskgullak.app.data.model.** { *; }

# Keep Compose UI & Activity Classes
-keep class androidx.compose.** { *; }
-keepclassmembers class * extends androidx.activity.ComponentActivity { *; }

# Firebase Keep Rules
-keep class com.google.firebase.** { *; }
-keepclassmembers class com.google.firebase.** { *; }

# Suppress ProGuard Warnings
-dontwarn **
