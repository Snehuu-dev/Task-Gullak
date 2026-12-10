package com.taskgullak.app.ui.screens

import kotlinx.coroutines.delay
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import android.view.ViewGroup
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.outlined.Android
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.FileDownload
import androidx.compose.material.icons.outlined.FileUpload
import com.taskgullak.app.data.model.isPoolPermanentlyExhausted
import com.taskgullak.app.ui.components.AppTimerPill
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.view.WindowCompat
import com.taskgullak.app.R
import com.taskgullak.app.data.model.AiTaskVerificationResult
import com.taskgullak.app.data.model.AvailableTask
import com.taskgullak.app.data.model.BulkCommentAllocation
import com.taskgullak.app.ui.components.AppTimerPill
import com.taskgullak.app.ui.components.GoldenTicketPriceCard
import com.taskgullak.app.ui.components.ShinyGradientButton
import com.taskgullak.app.ui.theme.InterFontFamily
import com.taskgullak.app.ui.theme.PoppinsFontFamily
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.net.HttpURLConnection
import java.net.URL

@Composable
internal fun TaskDetailsFullScreenModal(
    task: AvailableTask,
    isSubmitting: Boolean,
    isPendingReview: Boolean = false,
    isRework: Boolean = false,
    assignedReviewText: String = "",
    claimedComment: com.taskgullak.app.data.model.TaskCommentItem? = null,
    waitingListInfo: Pair<Int, Int>? = null,
    noCommentsLeftMessage: String? = null,
    onClaimAndCopyComment: () -> Unit = {},
    onTimerExpiredRelease: () -> Unit = {},
    isBulkMode: Boolean = false,
    bulkDeviceCount: Int = 1,
    activeAllocations: List<BulkCommentAllocation>? = null,
    onAllocateBulkComments: (Int, (Boolean, String?) -> Unit) -> Unit = { _, _ -> },
    onReturnBulkComment: (BulkCommentAllocation, (Boolean, String?) -> Unit) -> Unit = { _, _ -> },
    onSubmitBulkTaskProofs: (Map<Int, String>) -> Unit = {},
    onCopyComment: () -> Unit = {},
    onDismiss: () -> Unit,
    onSubmit: (proofMessage: String, screenshotBase64: String) -> Unit
) {
    val hasBulkAllocations = !activeAllocations.isNullOrEmpty()
    val isExhaustedNoClaim = claimedComment == null && !hasBulkAllocations &&
        (task.noCommentsLeft || task.commentItems.isPoolPermanentlyExhausted() || !task.status.equals("active", ignoreCase = true))

    val showExhaustedDialog = !noCommentsLeftMessage.isNullOrBlank() || isExhaustedNoClaim

    if (showExhaustedDialog) {
        AlertDialog(
            onDismissRequest = onDismiss,
            title = {
                Text(
                    text = "No comments left",
                    fontFamily = PoppinsFontFamily,
                    fontWeight = FontWeight.Bold,
                    fontSize = 16.sp
                )
            },
            text = {
                Text(
                    text = noCommentsLeftMessage.orEmpty().ifBlank {
                        "No comments left — All comments for this task have been completed or reserved."
                    },
                    fontFamily = InterFontFamily,
                    fontSize = 13.sp,
                    color = Color(0xFF475569)
                )
            },
            confirmButton = {
                Button(
                    onClick = onDismiss,
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF6D28D9))
                ) {
                    Text("OK", fontWeight = FontWeight.Bold)
                }
            }
        )
    }
    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(
            usePlatformDefaultWidth = false,
            decorFitsSystemWindows = false
        )
    ) {
        val view = LocalView.current
        SideEffect {
            (view.parent as? DialogWindowProvider)?.window?.let { window ->
                window.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
                WindowCompat.setDecorFitsSystemWindows(window, false)
            }
        }
        Surface(
            modifier = Modifier.fillMaxSize(),
            color = Color(0xFFF8FAFC)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .statusBarsPadding()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 14.dp)
                    .padding(bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                // Top Header Row: "< Back" Button
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(Color(0xFFEFF6FF))
                            .border(1.dp, Color(0xFFBFDBFE), RoundedCornerShape(999.dp))
                            .clickable { onDismiss() }
                            .padding(horizontal = 12.dp, vertical = 6.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Text(
                                text = "‹",
                                color = Color(0xFF2563EB),
                                fontFamily = PoppinsFontFamily,
                                fontWeight = FontWeight.Bold,
                                fontSize = 16.sp
                            )
                            Text(
                                text = "Back",
                                color = Color(0xFF2563EB),
                                fontFamily = PoppinsFontFamily,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp
                            )
                        }
                    }
                }

                // App Hero Header Card
                val appDisplayTitle = task.appName.ifBlank { task.title }
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = Color.White,
                    border = BorderStroke(1.dp, Color(0xFFE2E8F0)),
                    shadowElevation = 6.dp,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            modifier = Modifier.weight(1f),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(11.dp)
                        ) {
                            val effectiveIconUrl = remember(task.iconUrl, task.instructions) {
                                task.iconUrl.ifBlank {
                                    task.instructions.firstOrNull { it.contains("[TASK_PFP]:") }
                                        ?.substringAfter("[TASK_PFP]:")?.trim().orEmpty()
                                }
                            }
                            RemoteAppIconBox(
                                iconUrl = effectiveIconUrl,
                                appTitle = appDisplayTitle,
                                size = 50.dp,
                                cornerRadius = 14.dp
                            )

                            Column(
                                modifier = Modifier.weight(1f),
                                verticalArrangement = Arrangement.spacedBy(3.dp)
                            ) {
                                Text(
                                    text = appDisplayTitle,
                                    color = Color(0xFF17142E),
                                    fontFamily = PoppinsFontFamily,
                                    fontWeight = FontWeight.ExtraBold,
                                    fontSize = 15.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = task.subtitle.ifBlank { "Install App and Rate" },
                                    color = Color(0xFF64748B),
                                    fontFamily = InterFontFamily,
                                    fontWeight = FontWeight.Medium,
                                    fontSize = 11.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(3.dp)
                                ) {
                                    val ratingVal = task.rating.coerceIn(1.0, 5.0)
                                    repeat(5) { starIdx ->
                                        val starColor = if (starIdx < ratingVal.toInt()) Color(0xFFF59E0B) else Color(0xFFCBD5E1)
                                        Text(text = "★", color = starColor, fontSize = 10.sp)
                                    }
                                    Spacer(modifier = Modifier.width(2.dp))
                                    Text(
                                        text = String.format(java.util.Locale.US, "%.1f", ratingVal),
                                        color = Color(0xFF475569),
                                        fontFamily = PoppinsFontFamily,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 10.sp
                                    )
                                }

                                Spacer(modifier = Modifier.height(2.dp))

                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(6.dp))
                                            .background(Color(0xFFEEF2FF))
                                            .border(1.dp, Color(0xFFE0E7FF), RoundedCornerShape(6.dp))
                                            .padding(horizontal = 7.dp, vertical = 2.5.dp)
                                    ) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(3.dp)
                                        ) {
                                            Icon(
                                                imageVector = Icons.Outlined.Android,
                                                contentDescription = null,
                                                tint = Color(0xFF4F46E5),
                                                modifier = Modifier.size(10.dp)
                                            )
                                            Text(
                                                text = "Android",
                                                color = Color(0xFF4F46E5),
                                                fontFamily = PoppinsFontFamily,
                                                fontWeight = FontWeight.Bold,
                                                fontSize = 9.sp
                                            )
                                        }
                                    }

                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(6.dp))
                                            .background(Color(0xFFEEF2FF))
                                            .border(1.dp, Color(0xFFE0E7FF), RoundedCornerShape(6.dp))
                                            .padding(horizontal = 5.dp, vertical = 2.dp)
                                    ) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(2.dp)
                                        ) {
                                            Icon(
                                                imageVector = Icons.Outlined.FileDownload,
                                                contentDescription = null,
                                                tint = Color(0xFF4F46E5),
                                                modifier = Modifier.size(9.dp)
                                            )
                                            val installsTagText = remember(task.installsLabel) {
                                                val raw = task.installsLabel.ifBlank { "10K+ Installs" }
                                                    .replace("Downloads", "Installs", ignoreCase = true)
                                                if (raw.contains("Installs", ignoreCase = true)) raw else "$raw Installs"
                                            }
                                            Text(
                                                text = installsTagText,
                                                color = Color(0xFF4F46E5),
                                                fontFamily = PoppinsFontFamily,
                                                fontWeight = FontWeight.SemiBold,
                                                fontSize = 8.sp,
                                                maxLines = 1,
                                                softWrap = false
                                            )
                                        }
                                    }
                                }
                            }
                        }

                        // Right Column: Timer Pill + Price Ticket
                        Column(
                            horizontalAlignment = Alignment.End,
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            val effectiveClaimForTimer = claimedComment ?: activeAllocations?.firstOrNull()?.let { alloc ->
                                com.taskgullak.app.data.model.TaskCommentItem(
                                    id = alloc.commentId.ifBlank { alloc.id },
                                    taskId = task.id,
                                    commentText = alloc.commentText,
                                    claimExpiresAtMillis = System.currentTimeMillis() + (task.durationMinutes * 60_000L)
                                )
                            }

                            val (_, modalLiveRemainingSecs, _) = rememberTaskTimerAndComment(
                                context = LocalContext.current,
                                task = task,
                                claimedCommentText = effectiveClaimForTimer?.commentText.orEmpty(),
                                claimExpiresAtMillis = effectiveClaimForTimer?.claimExpiresAtMillis ?: 0L,
                                claimedCommentId = effectiveClaimForTimer?.id.orEmpty(),
                                onTimerExpired = onTimerExpiredRelease
                            )

                            val liveMins = modalLiveRemainingSecs / 60L
                            val liveSecs = modalLiveRemainingSecs % 60L
                            val timerDisplay = String.format(java.util.Locale.US, "%02d:%02d", liveMins, liveSecs)
                            val rawTotalDuration = task.durationMinutes.coerceAtLeast(1) * 60L
                            val totalDurationSecs = rawTotalDuration.toFloat()
                            val timerProgress = (modalLiveRemainingSecs.toFloat() / totalDurationSecs).coerceIn(0f, 1f)

                            val showTimerPill = (effectiveClaimForTimer != null || !activeAllocations.isNullOrEmpty()) && modalLiveRemainingSecs > 0L
                            if (showTimerPill) {
                                AppTimerPill(
                                    displayTime = timerDisplay,
                                    isOn = true,
                                    progress = timerProgress
                                )
                            }

                            GoldenTicketPriceCard(
                                rewardInr = task.rewardInr
                            )
                        }
                    }
                }

                if (isBulkMode) {
                    BulkTaskSubmissionFormPanel(
                        task = task,
                        isSubmitting = isSubmitting,
                        bulkDeviceCount = bulkDeviceCount,
                        activeAllocations = activeAllocations,
                        onAllocateBulkComments = onAllocateBulkComments,
                        onReturnBulkComment = onReturnBulkComment,
                        onSubmitBulkBatch = onSubmitBulkTaskProofs,
                        onCancel = onDismiss
                    )
                } else {
                    TaskSubmissionFormPanel(
                        task = task,
                        isSubmitting = isSubmitting,
                        isPendingReview = isPendingReview,
                        isRework = isRework,
                        assignedReviewText = assignedReviewText,
                        claimedComment = claimedComment,
                        waitingListInfo = waitingListInfo,
                        onTimerExpiredRelease = onTimerExpiredRelease,
                        onCopyComment = onCopyComment,
                        onCancel = onDismiss,
                        onSubmit = onSubmit
                    )
                }
            }
        }
    }
}

@Composable
internal fun TaskSubmissionFormPanel(
    task: AvailableTask,
    isSubmitting: Boolean,
    isPendingReview: Boolean = false,
    isRework: Boolean = false,
    assignedReviewText: String = "",
    claimedComment: com.taskgullak.app.data.model.TaskCommentItem? = null,
    waitingListInfo: Pair<Int, Int>? = null,
    onTimerExpiredRelease: () -> Unit = {},
    onCopyComment: () -> Unit = {},
    onCancel: () -> Unit,
    onSubmit: (proofMessage: String, screenshotBase64: String) -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var screenshotBase64 by remember { mutableStateOf("") }
    var commentCopied by remember { mutableStateOf(false) }
    var isCompressingImage by remember { mutableStateOf(false) }
    var validationError by remember { mutableStateOf<String?>(null) }
    var showSampleScreenshotModal by remember { mutableStateOf(false) }

    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            val uriStr = uri.toString()
            screenshotBase64 = uriStr
            validationError = null
            isCompressingImage = true
            scope.launch(Dispatchers.IO) {
                val compressedB64 = com.taskgullak.app.util.TaskGullakNotificationHelper.compressUriToBase64DataUrl(context, uri)
                withContext(Dispatchers.Main) {
                    isCompressingImage = false
                    if (!compressedB64.isNullOrBlank()) {
                        screenshotBase64 = compressedB64
                    }
                }
            }
        }
    }

    if (showSampleScreenshotModal && task.referenceScreenshotUrl.isNotBlank()) {
        FullSampleImageDialog(
            imageUrl = task.referenceScreenshotUrl,
            onDismiss = { showSampleScreenshotModal = false }
        )
    }

    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Live Countdown Timer Card inside Upload Proof screen
        val (_, liveRemainingSeconds, onStartTimer) = rememberTaskTimerAndComment(
            context = context,
            task = task,
            claimedCommentText = claimedComment?.commentText.orEmpty(),
            claimExpiresAtMillis = claimedComment?.claimExpiresAtMillis ?: 0L,
            claimedCommentId = claimedComment?.id.orEmpty(),
            onTimerExpired = onTimerExpiredRelease
        )

        Text(
            text = "How to Avail",
            color = Color(0xFF17142E),
            fontFamily = PoppinsFontFamily,
            fontWeight = FontWeight.Bold,
            fontSize = 14.5.sp
        )

        Surface(
            shape = RoundedCornerShape(16.dp),
            color = Color.White,
            border = BorderStroke(1.dp, Color(0xFFE2E8F0)),
            shadowElevation = 2.dp,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                val instructions = task.instructions.ifEmpty {
                    listOf(
                        "Click on 'Install this app' button below and open the app.",
                        "Rate the app 5 stars on Play Store.",
                        "Copy the exact comment below and post it as your review.",
                        "Take a screenshot of your posted review and upload it below."
                    )
                }
                instructions.forEach { stepText ->
                    Text(
                        text = "• $stepText",
                        color = Color(0xFF334155),
                        fontFamily = InterFontFamily,
                        fontWeight = FontWeight.Medium,
                        fontSize = 12.sp,
                        lineHeight = 17.sp
                    )
                }
            }
        }

        // Assigned Comment Copy Box or Waiting List Banner
        val commentToDisplay = claimedComment?.commentText.orEmpty()
        val isNoCommentAvailable = commentToDisplay.isBlank() && task.availableCommentsCount <= 0

        if (waitingListInfo != null || isNoCommentAvailable) {
            val (pos, total) = waitingListInfo ?: Pair(1, 1)
            val posLabel = if (pos > 0) "#$pos" else "#1"
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = Color(0xFFFEF3C7),
                border = BorderStroke(1.dp, Color(0xFFF59E0B)),
                shadowElevation = 2.dp,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("⏳", fontSize = 22.sp)
                    Spacer(modifier = Modifier.width(10.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "In Waiting List ($posLabel of $total)",
                            fontFamily = PoppinsFontFamily,
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.5.sp,
                            color = Color(0xFF92400E)
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = "No comment available right now — you are in the waiting list ($posLabel). As soon as a timer expires, a comment will be assigned to you automatically.",
                            fontFamily = InterFontFamily,
                            fontWeight = FontWeight.Normal,
                            fontSize = 11.5.sp,
                            lineHeight = 16.sp,
                            color = Color(0xFFB45309)
                        )
                    }
                }
            }
        } else if (commentToDisplay.isNotBlank()) {
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = Color.White,
                border = BorderStroke(1.dp, Color(0xFFCBD5E1)),
                shadowElevation = 2.dp,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = "Paste this exact comment to get paid",
                        color = Color(0xFF1E293B),
                        fontFamily = PoppinsFontFamily,
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.5.sp
                    )

                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = Color(0xFFF8FAFC),
                        border = BorderStroke(1.dp, Color(0xFFE2E8F0)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                onStartTimer()
                                val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                clipboard.setPrimaryClip(ClipData.newPlainText("Task Review Comment", commentToDisplay))
                                commentCopied = true
                                onCopyComment()
                                Toast.makeText(context, "Review comment copied to clipboard!", Toast.LENGTH_SHORT).show()
                                scope.launch {
                                    kotlinx.coroutines.delay(1200L)
                                    commentCopied = false
                                }
                            }
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = "\"$commentToDisplay\"",
                                color = Color(0xFF334155),
                                fontFamily = InterFontFamily,
                                fontWeight = FontWeight.Medium,
                                fontSize = 12.sp,
                                modifier = Modifier.weight(1f)
                            )
                            Spacer(modifier = Modifier.width(10.dp))
                            Icon(
                                imageVector = if (commentCopied) Icons.Default.Check else Icons.Default.ContentCopy,
                                contentDescription = "Copy",
                                tint = if (commentCopied) Color(0xFF16A34A) else Color(0xFF4F46E5),
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }
                }
            }
        }

        if (commentToDisplay.isNotBlank()) {
            // Install Button
            if (task.storeUrl.isNotBlank()) {
                OutlinedButton(
                    onClick = {
                        runCatching {
                            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(task.storeUrl)))
                        }
                    },
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, Color(0xFF818CF8)),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color(0xFFEEF2FF),
                        contentColor = Color(0xFF4338CA)
                    ),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(44.dp)
                ) {
                    Text(
                        text = "Install this app",
                        fontFamily = PoppinsFontFamily,
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp
                    )
                }
            }

            // Upload Screenshot Section
            Text(
                text = "Upload Media",
                color = Color(0xFF17142E),
                fontFamily = PoppinsFontFamily,
                fontWeight = FontWeight.Bold,
                fontSize = 13.sp
            )

            Surface(
                shape = RoundedCornerShape(14.dp),
                color = Color(0xFFF8FAFC),
                border = BorderStroke(1.dp, if (screenshotBase64.isNotBlank()) Color(0xFF10B981) else Color(0xFFCBD5E1)),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(56.dp)
                    .clickable {
                        photoPickerLauncher.launch(
                            PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                        )
                    }
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Icon(
                        imageVector = Icons.Outlined.FileUpload,
                        contentDescription = "Upload",
                        tint = if (screenshotBase64.isNotBlank()) Color(0xFF10B981) else Color(0xFF475569),
                        modifier = Modifier.size(20.dp)
                    )

                    Text(
                        text = when {
                            isCompressingImage -> "Compressing image..."
                            screenshotBase64.isNotBlank() -> "Review screenshot attached ✓"
                            else -> "Tap to upload review screenshot"
                        },
                        color = if (screenshotBase64.isNotBlank()) Color(0xFF059669) else Color(0xFF475569),
                        fontFamily = InterFontFamily,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 12.5.sp
                    )
                }
            }

            if (validationError != null) {
                Text(
                    text = validationError!!,
                    color = Color(0xFFDC2626),
                    fontSize = 11.5.sp,
                    fontFamily = InterFontFamily,
                    fontWeight = FontWeight.SemiBold
                )
            }

            // Bottom Action Buttons
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = Color(0xFFF1F5F9),
                    border = BorderStroke(1.dp, Color(0xFFCBD5E1)),
                    modifier = Modifier
                        .weight(0.32f)
                        .height(44.dp)
                        .clickable { onCancel() }
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Text(
                            text = "Cancel",
                            color = Color(0xFF475569),
                            fontFamily = PoppinsFontFamily,
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp
                        )
                    }
                }

                Box(modifier = Modifier.weight(0.68f)) {
                    ShinyGradientButton(
                        text = when {
                            isPendingReview -> "Submitted • Awaiting Review"
                            isSubmitting -> "Verifying Proof..."
                            else -> "Submit Screenshot Proof"
                        },
                        onClick = {
                            if (!isPendingReview) {
                                if (screenshotBase64.isBlank()) {
                                    validationError = "Please upload your screenshot proof before submitting."
                                    return@ShinyGradientButton
                                }
                                validationError = null
                                onSubmit(claimedComment?.commentText.orEmpty().ifBlank { assignedReviewText }, screenshotBase64)
                            }
                        },
                        enabled = !isPendingReview && !isSubmitting && !isCompressingImage,
                        gradientColors = if (isPendingReview) listOf(Color(0xFFD97706), Color(0xFFF59E0B)) else listOf(Color(0xFF6D28D9), Color(0xFF9333EA)),
                        height = 44.dp,
                        cornerRadius = 12.dp,
                        fontSizeSp = 12.5f
                    )
                }
            }
        } else {
            // Cancel button when no comment is assigned yet
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = Color(0xFFF1F5F9),
                border = BorderStroke(1.dp, Color(0xFFCBD5E1)),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(44.dp)
                    .clickable { onCancel() }
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Text(
                        text = "Cancel",
                        color = Color(0xFF475569),
                        fontFamily = PoppinsFontFamily,
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp
                    )
                }
            }
        }
    }
}

@Composable
internal fun FullSampleImageDialog(
    imageUrl: String,
    onDismiss: () -> Unit
) {
    val cleanUrl = imageUrl.trim()
    var loadedBitmap by remember(cleanUrl) {
        mutableStateOf(if (cleanUrl.isNotEmpty()) RemoteIconBitmapCache[cleanUrl] else null)
    }

    LaunchedEffect(cleanUrl) {
        if (cleanUrl.isNotEmpty() && loadedBitmap == null) {
            val fetched = withContext(Dispatchers.IO) {
                runCatching {
                    if (cleanUrl.startsWith("data:image")) {
                        val raw = cleanUrl.substringAfter("base64,")
                        val bytes = Base64.decode(raw, Base64.DEFAULT)
                        BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
                    } else {
                        val connection = (URL(cleanUrl).openConnection() as HttpURLConnection).apply {
                            connectTimeout = 6000
                            readTimeout = 6000
                            instanceFollowRedirects = true
                            setRequestProperty("User-Agent", "Mozilla/5.0")
                        }
                        connection.inputStream.use { stream ->
                            BitmapFactory.decodeStream(stream)?.asImageBitmap()
                        }
                    }
                }.getOrNull()
            }
            if (fetched != null) {
                RemoteIconBitmapCache[cleanUrl] = fetched
                loadedBitmap = fetched
            }
        }
    }

    Dialog(onDismissRequest = onDismiss) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .wrapContentHeight()
                .clip(RoundedCornerShape(20.dp))
                .background(Color(0xFF0F172A))
                .padding(16.dp),
            contentAlignment = Alignment.Center
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Sample Screenshot Example",
                        color = Color.White,
                        fontFamily = PoppinsFontFamily,
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp
                    )
                    Icon(
                        imageVector = Icons.Outlined.Close,
                        contentDescription = "Close",
                        tint = Color.White,
                        modifier = Modifier
                            .size(22.dp)
                            .clickable { onDismiss() }
                    )
                }

                if (loadedBitmap != null) {
                    Image(
                        bitmap = loadedBitmap!!,
                        contentDescription = "Full Sample Screenshot",
                        contentScale = ContentScale.Fit,
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(max = 500.dp)
                            .clip(RoundedCornerShape(12.dp))
                    )
                } else {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(200.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        CircularProgressIndicator(
                            color = Color(0xFFC4B5FD),
                            strokeWidth = 2.5.dp,
                            modifier = Modifier.size(32.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
internal fun TaskSubmittedCelebrationDialog(
    task: AvailableTask,
    aiVerificationResult: AiTaskVerificationResult? = null,
    onDismiss: () -> Unit
) {
    Dialog(onDismissRequest = onDismiss) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .shadow(20.dp, RoundedCornerShape(32.dp), ambientColor = Color(0xFFB9A8E8))
                .clip(RoundedCornerShape(32.dp)),
            color = Color.White
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(
                        Brush.verticalGradient(
                            listOf(Color(0xFFFFF1C9), Color(0xFFF8F4FF), Color.White)
                        )
                    )
                    .verticalScroll(rememberScrollState())
                    .padding(bottom = 20.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(220.dp)
                        .clip(RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp))
                        .background(
                            Brush.verticalGradient(
                                listOf(Color(0xFFFFD95D), Color(0xFFFFEBA2), Color(0xFFFFF8E6), Color.White)
                            )
                        )
                ) {
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        val wave = Path().apply {
                            moveTo(0f, size.height * .70f)
                            cubicTo(
                                size.width * .27f,
                                size.height * .87f,
                                size.width * .68f,
                                size.height * .61f,
                                size.width,
                                size.height * .73f
                            )
                            lineTo(size.width, size.height)
                            lineTo(0f, size.height)
                            close()
                        }
                        drawPath(wave, Color.White.copy(alpha = .88f))
                    }

                    CelebrationBouncingCoin(
                        modifier = Modifier
                            .align(Alignment.CenterStart)
                            .padding(start = 20.dp)
                            .offset(y = (-10).dp),
                        size = 46.dp,
                        duration = 1550
                    )
                    CelebrationBouncingCoin(
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .padding(top = 32.dp, end = 28.dp),
                        size = 42.dp,
                        duration = 1850
                    )
                    CelebrationBouncingCoin(
                        modifier = Modifier
                            .align(Alignment.CenterEnd)
                            .padding(end = 64.dp)
                            .offset(y = 30.dp),
                        size = 34.dp,
                        duration = 1350
                    )

                    val pulse = rememberInfiniteTransition(label = "smileyPulse")
                    val scale by pulse.animateFloat(
                        initialValue = 1f,
                        targetValue = 1.05f,
                        animationSpec = infiniteRepeatable(
                            tween(1500, easing = FastOutSlowInEasing),
                            RepeatMode.Reverse
                        ),
                        label = "smileyScale"
                    )
                    Image(
                        painter = painterResource(id = R.drawable.heart_smile_3d),
                        contentDescription = "3D heart eyes smiley",
                        contentScale = ContentScale.Fit,
                        modifier = Modifier
                            .align(Alignment.Center)
                            .offset(y = 12.dp)
                            .size(140.dp)
                            .scale(scale)
                    )
                }

                Spacer(modifier = Modifier.height(6.dp))

                Text(
                    text = "Submission successful!",
                    color = Color(0xFF11113F),
                    fontSize = 22.sp,
                    lineHeight = 28.sp,
                    fontFamily = PoppinsFontFamily,
                    fontWeight = FontWeight.ExtraBold,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.padding(horizontal = 12.dp)
                )

                Spacer(modifier = Modifier.height(8.dp))

                Text(
                    text = "Your proof has been submitted.",
                    color = Color(0xFF85849F),
                    fontSize = 13.5.sp,
                    fontFamily = InterFontFamily,
                    textAlign = TextAlign.Center
                )
                Text(
                    text = "It will be verified soon.",
                    color = Color(0xFF85849F),
                    fontSize = 13.5.sp,
                    fontFamily = InterFontFamily,
                    textAlign = TextAlign.Center
                )

                Spacer(modifier = Modifier.height(18.dp))

                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = Color(0xFFF5F3FF),
                    border = BorderStroke(1.dp, Color(0xFFDDD6FE)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 20.dp)
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = "Reward amount",
                            color = Color(0xFF6D28D9),
                            fontFamily = InterFontFamily,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 12.sp
                        )
                        Text(
                            text = "₹${task.rewardInr}",
                            color = Color(0xFF5B21B6),
                            fontFamily = PoppinsFontFamily,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 26.sp
                        )
                    }
                }

                Spacer(modifier = Modifier.height(20.dp))

                Button(
                    onClick = onDismiss,
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF4F46E5)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .padding(horizontal = 20.dp)
                ) {
                    Text(
                        text = "Great, thanks!",
                        color = Color.White,
                        fontFamily = PoppinsFontFamily,
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp
                    )
                }
            }
        }
    }
}

@Composable
internal fun CelebrationBouncingCoin(
    modifier: Modifier = Modifier,
    size: androidx.compose.ui.unit.Dp,
    duration: Int
) {
    val bounce = rememberInfiniteTransition(label = "coinBounce")
    val offsetY by bounce.animateFloat(
        initialValue = 0f,
        targetValue = -12f,
        animationSpec = infiniteRepeatable(
            tween(duration, easing = FastOutSlowInEasing),
            RepeatMode.Reverse
        ),
        label = "coinOffsetY"
    )
    Image(
        painter = painterResource(id = R.drawable.rupee_coin_3d),
        contentDescription = "3D coin",
        modifier = modifier
            .offset(y = offsetY.dp)
            .size(size)
    )
}

/**
 * Live Countdown Timer & Deterministic Comment Selection per User:
 * - Selects comment deterministically using user's UID seed % comments.size
 * - Starts countdown timer live in reverse (15:00 -> 14:59) when user copies the comment
 * - If timer reaches 00:00 before proof submission: rotates to the next comment & resets timer!
 */
@Composable
internal fun rememberTaskTimerAndComment(
    context: Context,
    task: AvailableTask,
    claimedCommentText: String = "",
    claimExpiresAtMillis: Long = 0L,
    claimedCommentId: String = "",
    onTimerExpired: () -> Unit = {}
): Triple<String, Long, () -> Unit> {
    val hasAssignedComment = claimedCommentText.isNotBlank() || claimedCommentId.isNotBlank()

    var localExpiryMs by remember(claimedCommentId, claimExpiresAtMillis, hasAssignedComment) {
        val calculated = if (claimExpiresAtMillis > 0L) {
            claimExpiresAtMillis
        } else if (hasAssignedComment) {
            System.currentTimeMillis() + (task.durationMinutes.coerceAtLeast(1) * 60_000L)
        } else {
            0L
        }
        mutableLongStateOf(calculated)
    }

    var remainingMillis by remember(claimedCommentId, claimExpiresAtMillis, localExpiryMs, hasAssignedComment) {
        val expiry = if (claimExpiresAtMillis > 0L) {
            claimExpiresAtMillis
        } else if (localExpiryMs > 0L) {
            localExpiryMs
        } else if (hasAssignedComment) {
            System.currentTimeMillis() + (task.durationMinutes.coerceAtLeast(1) * 60_000L)
        } else {
            0L
        }
        val left = if (expiry > 0L) (expiry - System.currentTimeMillis()).coerceAtLeast(0L) else 0L
        mutableLongStateOf(left)
    }

    LaunchedEffect(claimedCommentId, claimExpiresAtMillis, localExpiryMs, hasAssignedComment) {
        val expiry = if (claimExpiresAtMillis > 0L) {
            claimExpiresAtMillis
        } else if (localExpiryMs > 0L) {
            localExpiryMs
        } else if (hasAssignedComment) {
            val fallbackExp = System.currentTimeMillis() + (task.durationMinutes.coerceAtLeast(1) * 60_000L)
            localExpiryMs = fallbackExp
            fallbackExp
        } else {
            0L
        }

        if (expiry <= 0L) return@LaunchedEffect

        while (true) {
            val left = (expiry - System.currentTimeMillis()).coerceAtLeast(0L)
            remainingMillis = left
            if (left <= 0L) {
                onTimerExpired()
                break
            }
            delay(1000L)
        }
    }

    val remainingSeconds = remainingMillis / 1000L
    val activeComment = claimedCommentText
    val startTimer = remember(claimExpiresAtMillis, task.durationMinutes) {
        {
            if (localExpiryMs <= 0L && claimExpiresAtMillis <= 0L && hasAssignedComment) {
                localExpiryMs = System.currentTimeMillis() + (task.durationMinutes.coerceAtLeast(1) * 60_000L)
            }
        }
    }

    return Triple(activeComment, remainingSeconds, startTimer)
}
