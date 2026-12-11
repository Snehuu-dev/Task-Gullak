package com.taskgullak.app.ui.screens

import android.content.Intent
import android.net.Uri
import android.view.ViewGroup
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.view.WindowCompat
import com.taskgullak.app.data.model.AvailableTask
import com.taskgullak.app.data.model.BulkCommentAllocation
import com.taskgullak.app.data.model.TaskSubmission
import com.taskgullak.app.ui.theme.InterFontFamily
import com.taskgullak.app.ui.theme.PoppinsFontFamily
import kotlinx.coroutines.launch

@Composable
internal fun BulkAccessOffersScreenContent(
    availableTasks: List<AvailableTask>,
    submissions: List<TaskSubmission>,
    bulkDeviceCount: Int,
    isSubmitting: Boolean = false,
    onAllocateBulkComments: (AvailableTask, Int) -> Unit = { _, _ -> },
    onSubmitBulkTaskProofs: (AvailableTask, List<BulkCommentAllocation>, Map<Int, String>) -> Unit = { _, _, _ -> }
) {
    val context = LocalContext.current
    var activeBulkTask by remember { mutableStateOf<AvailableTask?>(null) }
    var requestedCountMap by remember { mutableStateOf(mapOf<String, Int>()) }
    var activeAllocations by remember { mutableStateOf<List<BulkCommentAllocation>?>(null) }

    val maxAllowedCount = bulkDeviceCount.coerceIn(1, 100)

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Hero Banner for Approved Bulk Mod Access
        Card(
            shape = RoundedCornerShape(20.dp),
            colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A)),
            elevation = CardDefaults.cardElevation(defaultElevation = 6.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                        text = "BULK ACCESS MODE ACTIVE",
                        color = Color(0xFF38BDF8),
                        fontFamily = PoppinsFontFamily,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 13.5.sp
                    )
                    Text(
                        text = "Approved Device Limit: $maxAllowedCount Devices",
                        color = Color.White,
                        fontFamily = PoppinsFontFamily,
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.sp
                    )
                    Text(
                        text = "Select device count (1 to $maxAllowedCount) to allocate comments in bulk per device.",
                        color = Color(0xFF94A3B8),
                        fontFamily = InterFontFamily,
                        fontSize = 11.5.sp
                    )
                }
            }
        }

        Text(
            text = "Bulk Mode Tasks",
            color = Color(0xFF0F172A),
            fontFamily = PoppinsFontFamily,
            fontWeight = FontWeight.ExtraBold,
            fontSize = 16.sp
        )

        val visibleBulkTasks = remember(availableTasks) {
            availableTasks.filter { task ->
                // Rule 4: Force Paused -> MUST immediately disappear for 100% of users
                if (task.forcePaused || task.pauseMode.equals("force", ignoreCase = true)) return@filter false

                // Rule 4: Normal Paused -> ONLY show to Bulk users holding unsubmitted reserved comments
                if (!task.status.equals("active", ignoreCase = true)) {
                    return@filter task.reservedBulkCount > 0
                }
                true
            }
        }

        if (visibleBulkTasks.isEmpty()) {
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = Color.White),
                modifier = Modifier.fillMaxWidth()
            ) {
                Box(modifier = Modifier.padding(24.dp), contentAlignment = Alignment.Center) {
                    Text("No bulk tasks available right now.", color = Color(0xFF64748B), fontSize = 13.sp)
                }
            }
        } else {
            visibleBulkTasks.forEach { task ->
                val currentReqCount = requestedCountMap[task.id] ?: maxAllowedCount.coerceAtMost(4).coerceAtLeast(1)

                Card(
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = task.title,
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color(0xFF0F172A)
                                )
                                Text(
                                    text = "Reward: ₹${task.rewardInr} / device",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = Color(0xFF16A34A)
                                )
                            }
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = Color(0xFFF1F5F9)
                            ) {
                                val remBadge = if (task.remainingQuantity in 1..998) " • Stock: ${task.remainingQuantity}" else ""
                                Text(
                                    text = "Total: ₹${task.rewardInr * currentReqCount}$remBadge",
                                    fontSize = 12.5.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = Color(0xFF0284C7),
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp)
                                )
                            }
                        }

                        // Device Quantity Picker
                        val taskMinQty = 1
                        val taskMaxQty = maxAllowedCount
                        val remQty = task.remainingQuantity.takeIf { it > 0 } ?: 999

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "Reserve Devices (1..$maxAllowedCount):",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = Color(0xFF475569)
                            )
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                IconButton(
                                    onClick = {
                                        if (currentReqCount > taskMinQty) {
                                            requestedCountMap = requestedCountMap + (task.id to currentReqCount - 1)
                                        }
                                    },
                                    enabled = currentReqCount > taskMinQty
                                ) {
                                    Text("-", fontSize = 18.sp, fontWeight = FontWeight.Bold)
                                }
                                Text(
                                    text = "$currentReqCount Devices",
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = Color(0xFF0F172A)
                                )
                                IconButton(
                                    onClick = {
                                        if (currentReqCount < taskMaxQty && currentReqCount < remQty) {
                                            requestedCountMap = requestedCountMap + (task.id to currentReqCount + 1)
                                        } else if (currentReqCount >= remQty) {
                                            Toast.makeText(context, "Only $remQty remaining", Toast.LENGTH_SHORT).show()
                                        }
                                    },
                                    enabled = currentReqCount < taskMaxQty && currentReqCount < remQty
                                ) {
                                    Text("+", fontSize = 18.sp, fontWeight = FontWeight.Bold)
                                }
                            }
                        }

                        if (task.reservedBulkCount > 0) {
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = Color(0xFFFEF3C7),
                                border = BorderStroke(1.dp, Color(0xFFFCD34D))
                            ) {
                                Text(
                                    text = "⚡ Bulk Progress: ${task.submittedBulkCount}/${task.reservedBulkCount} Submitted",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = Color(0xFFB45309),
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                )
                            }
                        }

                        Button(
                            onClick = {
                                if (currentReqCount > remQty) {
                                    Toast.makeText(context, "Only $remQty remaining", Toast.LENGTH_SHORT).show()
                                    return@Button
                                }
                                activeBulkTask = task
                                onAllocateBulkComments(task, currentReqCount)
                                val currentUserUid = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser?.uid.orEmpty()
                                val variants = com.taskgullak.app.data.model.buildUserIdVariants(currentUserUid)
                                val myReservedItems = task.commentItems.filter {
                                    (it.status.equals("reserved_bulk", ignoreCase = true) || it.status.equals("taken", ignoreCase = true)) &&
                                    it.assignedUser in variants &&
                                    !it.status.equals("submitted", ignoreCase = true) &&
                                    it.submittedAtMillis == 0L
                                }
                                activeAllocations = if (myReservedItems.isNotEmpty()) {
                                    myReservedItems.take(currentReqCount).mapIndexed { idx, item ->
                                        BulkCommentAllocation(
                                            id = "alloc_${task.id}_${item.id}_${idx + 1}",
                                            userId = currentUserUid,
                                            offerId = task.id,
                                            commentId = item.id,
                                            commentText = item.commentText,
                                            deviceIndex = idx + 1
                                        )
                                    }
                                } else {
                                    (1..currentReqCount).map { idx ->
                                        val item = task.commentItems.getOrNull(idx - 1)
                                        val cText = item?.commentText?.ifBlank { null }
                                            ?: task.commentsList.getOrNull(idx - 1)
                                            ?: task.assignedComment.takeIf { it.isNotBlank() && idx == 1 }
                                            ?: "Best app experience! Very fast, clean interface and super helpful features."
                                        BulkCommentAllocation(
                                            id = "alloc_${task.id}_${item?.id.orEmpty()}_$idx",
                                            userId = currentUserUid,
                                            offerId = task.id,
                                            commentId = item?.id.orEmpty(),
                                            commentText = cText,
                                            deviceIndex = idx
                                        )
                                    }
                                }
                            },
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (task.reservedBulkCount > 0) Color(0xFFD97706) else Color(0xFF0284C7)
                            ),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = if (task.reservedBulkCount > 0) {
                                    "⚡ Continue Bulk Execution (${task.submittedBulkCount}/${task.reservedBulkCount} Submitted)"
                                } else {
                                    "⚡ Allocate $currentReqCount Device Comments"
                                },
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.5.sp,
                                color = Color.White
                            )
                        }
                    }
                }
            }
        }

        if (activeBulkTask != null && activeAllocations != null) {
            BulkTaskSequentialExecutionModal(
                task = activeBulkTask!!,
                allocations = activeAllocations!!,
                isSubmitting = isSubmitting,
                onDismiss = {
                    activeBulkTask = null
                    activeAllocations = null
                },
                onSubmitBatch = { deviceScreenshots: Map<Int, String> ->
                    val submittedTask = activeBulkTask!!
                    val allocsToSubmit = activeAllocations!!
                    activeBulkTask = null
                    activeAllocations = null
                    onSubmitBulkTaskProofs(submittedTask, allocsToSubmit, deviceScreenshots)
                }
            )
        }
    }
}

@Composable
internal fun BulkTaskSequentialExecutionModal(
    task: AvailableTask,
    allocations: List<BulkCommentAllocation>,
    isSubmitting: Boolean,
    onDismiss: () -> Unit,
    onSubmitBatch: (deviceScreenshots: Map<Int, String>) -> Unit
) {
    val context = LocalContext.current

    var currentDeviceIdx by remember { mutableIntStateOf(1) }
    val totalDevices = allocations.size

    var deviceScreenshots by remember { mutableStateOf(mapOf<Int, String>()) }

    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            val scope = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.Dispatchers.Main)
            scope.launch {
                val base64 = com.taskgullak.app.util.TaskGullakNotificationHelper.compressUriToBase64DataUrl(context, uri)
                if (base64 != null) {
                    deviceScreenshots = deviceScreenshots + (currentDeviceIdx to base64)
                }
            }
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)
    ) {
        val view = LocalView.current
        SideEffect {
            (view.parent as? DialogWindowProvider)?.window?.let { window ->
                window.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
                WindowCompat.setDecorFitsSystemWindows(window, false)
            }
        }
        Surface(modifier = Modifier.fillMaxSize(), color = Color(0xFFF8FAFC)) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .statusBarsPadding()
                    .verticalScroll(rememberScrollState())
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(
                            text = "Bulk Execution • Device #$currentDeviceIdx of $totalDevices",
                            fontSize = 17.sp,
                            fontFamily = PoppinsFontFamily,
                            fontWeight = FontWeight.ExtraBold,
                            color = Color(0xFF0F172A)
                        )
                        Text(
                            text = "App: ${task.appName.ifBlank { task.title }} • Total Reward: ₹${task.rewardInr * totalDevices}",
                            fontSize = 12.sp,
                            color = Color(0xFF0284C7)
                        )
                    }
                    IconButton(onClick = onDismiss) {
                        Icon(imageVector = Icons.Outlined.Close, contentDescription = "Close")
                    }
                }

                LinearProgressIndicator(
                    progress = { currentDeviceIdx.toFloat() / totalDevices.toFloat() },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(8.dp)
                        .clip(RoundedCornerShape(999.dp)),
                    color = Color(0xFF0284C7),
                    trackColor = Color(0xFFE2E8F0)
                )
            }
        }
    }
}

@Composable
internal fun BulkDevicePickerPromptModal(
    task: AvailableTask,
    maxAllowedLimit: Int,
    onDismiss: () -> Unit,
    onConfirm: (selectedDeviceCount: Int) -> Unit
) {
    val context = LocalContext.current
    val minQty = task.bulkMinQuantity.coerceIn(1, maxAllowedLimit)
    val maxQty = minOf(task.bulkMaxQuantity, task.remainingQuantity, maxAllowedLimit).coerceAtLeast(minQty)
    var selectedQty by remember(task.id) { mutableIntStateOf(minQty) }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(
            usePlatformDefaultWidth = false,
            decorFitsSystemWindows = true
        )
    ) {
        val view = LocalView.current
        SideEffect {
            (view.parent as? DialogWindowProvider)?.window?.let { window ->
                window.setDimAmount(0.5f)
            }
        }
        Surface(
            modifier = Modifier
                .fillMaxWidth(0.92f)
                .widthIn(max = 420.dp)
                .wrapContentHeight()
                .clip(RoundedCornerShape(24.dp)),
            color = Color.White,
            tonalElevation = 6.dp
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Apply in Bulk Mode ⚡",
                        fontFamily = PoppinsFontFamily,
                        fontWeight = FontWeight.Bold,
                        fontSize = 17.sp,
                        color = Color(0xFF0F172A)
                    )
                    IconButton(onClick = onDismiss) {
                        Icon(
                            imageVector = Icons.Outlined.Close,
                            contentDescription = "Cancel",
                            tint = Color(0xFF64748B),
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }

                Text(
                    text = "App: ${task.appName.ifBlank { task.title }}",
                    fontSize = 13.5.sp,
                    fontFamily = PoppinsFontFamily,
                    fontWeight = FontWeight.Bold,
                    color = Color(0xFF0F172A)
                )

                Text(
                    text = "Choose the number of devices you will use for this task (Approved Limit: $maxAllowedLimit devices):",
                    fontSize = 12.sp,
                    fontFamily = InterFontFamily,
                    color = Color(0xFF475569)
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IconButton(
                        onClick = { if (selectedQty > minQty) selectedQty -= 1 },
                        enabled = selectedQty > minQty
                    ) { Text("-", fontSize = 24.sp, fontWeight = FontWeight.Bold) }

                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = Color(0xFF0F172A)
                    ) {
                        Text(
                            text = "$selectedQty Devices",
                            fontSize = 15.sp,
                            fontFamily = PoppinsFontFamily,
                            fontWeight = FontWeight.ExtraBold,
                            color = Color.White,
                            modifier = Modifier.padding(horizontal = 18.dp, vertical = 8.dp)
                        )
                    }

                    IconButton(
                        onClick = {
                            if (selectedQty < maxQty) {
                                selectedQty += 1
                            } else {
                                Toast.makeText(context, "Max allowed limit is $maxQty devices.", Toast.LENGTH_SHORT).show()
                            }
                        },
                        enabled = selectedQty < maxQty
                    ) { Text("+", fontSize = 24.sp, fontWeight = FontWeight.Bold) }
                }

                Text(
                    text = "Total Reward: ₹${task.rewardInr * selectedQty}",
                    fontSize = 14.sp,
                    fontFamily = PoppinsFontFamily,
                    fontWeight = FontWeight.ExtraBold,
                    color = Color(0xFF16A34A)
                )

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    TextButton(
                        onClick = onDismiss,
                        modifier = Modifier.weight(0.35f)
                    ) {
                        Text("Cancel", fontSize = 13.sp, color = Color(0xFF64748B))
                    }

                    Button(
                        onClick = { onConfirm(selectedQty) },
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF0284C7)),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.weight(0.65f)
                    ) {
                        Text(
                            text = "Done & Reserve Comments",
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp
                        )
                    }
                }
            }
        }
    }
}

@Composable
internal fun BulkTaskSubmissionFormPanel(
    task: AvailableTask,
    isSubmitting: Boolean,
    bulkDeviceCount: Int,
    activeAllocations: List<BulkCommentAllocation>?,
    onAllocateBulkComments: (Int, (Boolean, String?) -> Unit) -> Unit,
    onReturnBulkComment: (BulkCommentAllocation, (Boolean, String?) -> Unit) -> Unit = { _, _ -> },
    onSubmitBulkBatch: (Map<Int, String>) -> Unit,
    onCancel: () -> Unit
) {
    val context = LocalContext.current
    val clipboardManager = LocalClipboardManager.current
    val scope = rememberCoroutineScope()

    // Filtered strictly by task.id and sorted by deviceIndex (Comment 1, Comment 2...)
    val effectiveAllocations: List<BulkCommentAllocation>? = remember(activeAllocations, task.id) {
        activeAllocations
            ?.filter { it.offerId.isBlank() || it.offerId == task.id }
            ?.sortedBy { it.deviceIndex }
            ?.takeIf { it.isNotEmpty() }
    }

    var localAllocations by remember(effectiveAllocations, task.id) { mutableStateOf(effectiveAllocations) }
    val currentAllocations: List<BulkCommentAllocation>? = localAllocations ?: effectiveAllocations

    var dropdownExpanded by remember(task.id) { mutableStateOf(false) }
    var selectedReserveCount by remember(task.id) { mutableIntStateOf(1) }
    var currentDeviceIdx by remember(task.id) {
        mutableIntStateOf(currentAllocations?.firstOrNull()?.deviceIndex ?: 1)
    }
    LaunchedEffect(currentAllocations) {
        val list = currentAllocations.orEmpty()
        if (list.isNotEmpty() && list.none { it.deviceIndex == currentDeviceIdx }) {
            currentDeviceIdx = list.first().deviceIndex
        }
    }
    val currentAlloc = currentAllocations?.firstOrNull { it.deviceIndex == currentDeviceIdx } ?: currentAllocations?.firstOrNull()
    var deviceScreenshots by remember { mutableStateOf(mapOf<Int, String>()) }
    var currentScreenshotBase64 by remember(currentDeviceIdx, deviceScreenshots) { mutableStateOf(deviceScreenshots[currentDeviceIdx].orEmpty()) }
    var commentCopied by remember(currentDeviceIdx) { mutableStateOf(false) }

    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            val uriStr = uri.toString()
            currentScreenshotBase64 = uriStr
            deviceScreenshots = deviceScreenshots + (currentDeviceIdx to uriStr)
            scope.launch(kotlinx.coroutines.Dispatchers.IO) {
                val base64 = com.taskgullak.app.util.TaskGullakNotificationHelper.compressUriToBase64DataUrl(context, uri)
                if (!base64.isNullOrBlank()) {
                    kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.Main) {
                        currentScreenshotBase64 = base64
                        deviceScreenshots = deviceScreenshots + (currentDeviceIdx to base64)
                    }
                }
            }
        }
    }

    val realAvailableCommentsCount = task.availableCommentsCount.takeIf { it >= 0 } ?: if (task.commentsList.isNotEmpty()) task.commentsList.size else task.remainingQuantity
    val maxLimit = minOf(bulkDeviceCount, task.remainingQuantity, realAvailableCommentsCount).coerceAtLeast(1)

    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(
            text = "Details",
            color = Color(0xFF17142E),
            fontFamily = InterFontFamily,
            fontWeight = FontWeight.Bold,
            fontSize = 18.sp
        )

        // Steps to complete card placed above Reserve Comments
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .shadow(
                    elevation = 4.dp,
                    shape = RoundedCornerShape(16.dp),
                    spotColor = Color(0xFF32238C).copy(alpha = 0.08f)
                )
                .clip(RoundedCornerShape(16.dp))
                .background(Color.White)
                .border(1.dp, Color(0xFFE2E8F0), RoundedCornerShape(16.dp))
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text(
                text = "Steps to complete",
                color = Color(0xFF17142E),
                fontFamily = InterFontFamily,
                fontWeight = FontWeight.Bold,
                fontSize = 15.sp
            )
            val stepsList = task.instructions.filter { it.isNotBlank() }.ifEmpty {
                listOf(
                    "Tap \"Install\" to open ${task.title.ifBlank { "app" }} on the Google Play Store.",
                    "Explore the app for a few minutes.",
                    "Write your honest feedback using your reserved comment.",
                    "Take a clear screenshot of your review and attach it below.",
                    "Tap \"Submit Proof\" to finish."
                )
            }
            stepsList.forEachIndexed { idx, step ->
                Row(
                    verticalAlignment = Alignment.Top,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Box(
                        modifier = Modifier
                            .size(20.dp)
                            .clip(CircleShape)
                            .background(Color(0xFFEDE9FE)),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "${idx + 1}",
                            color = Color(0xFF6048ED),
                            fontFamily = InterFontFamily,
                            fontWeight = FontWeight.Bold,
                            fontSize = 11.sp
                        )
                    }
                    Text(
                        text = step.replace("{app}", task.title.ifBlank { "app" }),
                        color = Color(0xFF475569),
                        fontFamily = InterFontFamily,
                        fontSize = 13.sp,
                        lineHeight = 18.sp
                    )
                }
            }
        }

        if (currentAllocations == null || currentAllocations.isEmpty()) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .shadow(
                        elevation = 4.dp,
                        shape = RoundedCornerShape(16.dp),
                        spotColor = Color(0xFF32238C).copy(alpha = 0.08f)
                    )
                    .clip(RoundedCornerShape(16.dp))
                    .background(Color.White)
                    .border(1.dp, Color(0xFFE2E8F0), RoundedCornerShape(16.dp))
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = "Reserve Comments",
                    color = Color(0xFF17142E),
                    fontFamily = InterFontFamily,
                    fontWeight = FontWeight.Bold,
                    fontSize = 16.sp
                )

                Text(
                    text = "Pick how many tasks you want · max ${if (bulkDeviceCount > 0) bulkDeviceCount else 2} per user",
                    color = Color(0xFF64748B),
                    fontFamily = InterFontFamily,
                    fontSize = 13.sp
                )

                Column(modifier = Modifier.fillMaxWidth()) {
                    Surface(
                        shape = if (dropdownExpanded) RoundedCornerShape(topStart = 12.dp, topEnd = 12.dp) else RoundedCornerShape(12.dp),
                        color = Color(0xFFF1F5F9),
                        border = BorderStroke(1.dp, Color(0xFFCBD5E1)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 46.dp)
                            .clickable { dropdownExpanded = !dropdownExpanded }
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 14.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = "Number of comments",
                                color = Color(0xFF1E293B),
                                fontFamily = InterFontFamily,
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 14.sp
                            )
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    text = "${selectedReserveCount.coerceAtMost(maxLimit)}",
                                    color = Color(0xFF4F46E5),
                                    fontFamily = InterFontFamily,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 14.sp
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Icon(
                                    imageVector = if (dropdownExpanded) Icons.Default.KeyboardArrowUp else Icons.Default.KeyboardArrowDown,
                                    contentDescription = "Expand",
                                    tint = Color(0xFF4F46E5),
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        }
                    }

                    if (dropdownExpanded) {
                        Surface(
                            shape = RoundedCornerShape(bottomStart = 12.dp, bottomEnd = 12.dp),
                            color = Color(0xFFF8FAFC),
                            border = BorderStroke(1.dp, Color(0xFFCBD5E1)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 12.dp, vertical = 10.dp),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                for (i in 1..maxLimit) {
                                    val isSelected = selectedReserveCount == i
                                    Box(
                                        modifier = Modifier
                                            .size(width = 44.dp, height = 38.dp)
                                            .clip(RoundedCornerShape(8.dp))
                                            .background(
                                                if (isSelected) Brush.horizontalGradient(listOf(Color(0xFF6048ED), Color(0xFF9349EE)))
                                                else Brush.horizontalGradient(listOf(Color.White, Color.White))
                                            )
                                            .border(
                                                1.dp,
                                                if (isSelected) Color(0xFF8066FF) else Color(0xFFCBD5E1),
                                                RoundedCornerShape(8.dp)
                                            )
                                            .clickable {
                                                selectedReserveCount = i
                                                dropdownExpanded = false
                                            },
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(
                                            text = "$i",
                                            color = if (isSelected) Color.White else Color(0xFF475569),
                                            fontFamily = InterFontFamily,
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 15.sp
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                var isReserving by remember { mutableStateOf(false) }
                Button(
                    onClick = {
                        isReserving = true
                        val actualCount = minOf(selectedReserveCount, maxLimit).coerceAtLeast(1)
                        onAllocateBulkComments(actualCount) { success, msg ->
                            isReserving = false
                            if (!success) {
                                Toast.makeText(context, msg ?: "Failed to reserve comment", Toast.LENGTH_LONG).show()
                            }
                        }
                    },
                    enabled = !isReserving,
                    shape = RoundedCornerShape(11.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Color.Transparent),
                    contentPadding = PaddingValues(0.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(46.dp)
                        .clip(RoundedCornerShape(11.dp))
                        .background(if (isReserving) Brush.horizontalGradient(listOf(Color.Gray, Color.Gray)) else Brush.horizontalGradient(listOf(Color(0xFF6048ED), Color(0xFF9349EE))))
                ) {
                    Text(
                        text = if (isReserving) "Reserving..." else "Reserve $selectedReserveCount Comment${if (selectedReserveCount > 1) "s" else ""}",
                        color = Color.White,
                        fontFamily = InterFontFamily,
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.sp
                    )
                }

                val realPoolCount = if (task.availableCommentsCount > 0) task.availableCommentsCount else if (task.commentsList.isNotEmpty()) task.commentsList.size else task.remainingQuantity
                Text(
                    text = "$realPoolCount comment${if (realPoolCount == 1) "" else "s"} available in pool",
                    color = Color(0xFF64748B),
                    fontFamily = InterFontFamily,
                    fontSize = 12.sp
                )
            }
        } else {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .shadow(
                        elevation = 6.dp,
                        shape = RoundedCornerShape(18.dp),
                        spotColor = Color(0xFF32238C).copy(alpha = 0.12f)
                    )
                    .clip(RoundedCornerShape(18.dp))
                    .background(Color.White)
                    .border(1.dp, Color(0xFFE2E8F0), RoundedCornerShape(18.dp))
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Text(
                    text = "Your Review Comments",
                    color = Color(0xFF17142E),
                    fontFamily = InterFontFamily,
                    fontWeight = FontWeight.Bold,
                    fontSize = 19.sp
                )

                val validAllocations = currentAllocations.filter {
                    !it.commentText.contains("No more comments left", ignoreCase = true) &&
                    !it.commentText.contains("No comment left", ignoreCase = true)
                }
                val emptyAllocations = currentAllocations.filter {
                    it.commentText.contains("No more comments left", ignoreCase = true) ||
                    it.commentText.contains("No comment left", ignoreCase = true)
                }

                if (validAllocations.isNotEmpty()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        validAllocations.forEach { alloc ->
                            val isSelected = currentDeviceIdx == alloc.deviceIndex
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(25.dp))
                                    .background(if (isSelected) Color(0xFF6048ED) else Color(0xFFF1F5F9))
                                    .border(1.dp, if (isSelected) Color(0xFF6048ED) else Color(0xFFCBD5E1), RoundedCornerShape(25.dp))
                                    .clickable { currentDeviceIdx = alloc.deviceIndex }
                                    .padding(horizontal = 18.dp, vertical = 9.dp)
                            ) {
                                Text(
                                    text = "Comment ${alloc.deviceIndex}",
                                    color = if (isSelected) Color.White else Color(0xFF64748B),
                                    fontFamily = InterFontFamily,
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                    fontSize = 15.sp
                                )
                            }
                        }
                    }
                }

                val activeValidAlloc = validAllocations.firstOrNull { it.deviceIndex == currentDeviceIdx } ?: validAllocations.firstOrNull()

                if (activeValidAlloc != null) {
                    Surface(
                        shape = RoundedCornerShape(17.dp),
                        color = Color(0xFFF8FAFC),
                        border = BorderStroke(1.dp, Color(0xFFE2E8F0)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(15.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = "\"${activeValidAlloc.commentText}\"",
                                color = Color(0xFF1E293B),
                                fontFamily = InterFontFamily,
                                fontSize = 15.sp,
                                modifier = Modifier.weight(1f)
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Box(
                                modifier = Modifier
                                    .size(48.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(Color(0xFFEEF2FF))
                                    .clickable {
                                        clipboardManager.setText(AnnotatedString(activeValidAlloc.commentText))
                                        commentCopied = true
                                        Toast.makeText(context, "Comment copied to clipboard", Toast.LENGTH_SHORT).show()
                                        scope.launch {
                                            kotlinx.coroutines.delay(1000L)
                                            commentCopied = false
                                        }
                                    },
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = if (commentCopied) Icons.Default.Check else Icons.Outlined.ContentCopy,
                                    contentDescription = "Copy",
                                    tint = if (commentCopied) Color(0xFF16A34A) else Color(0xFF6366F1),
                                    modifier = Modifier.size(22.dp)
                                )
                            }
                        }
                    }

                    Surface(
                        shape = RoundedCornerShape(17.dp),
                        color = Color(0xFFF8FAFC),
                        border = BorderStroke(1.dp, Color(0xFFCBD5E1)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                photoPickerLauncher.launch(
                                    PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                )
                            }
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(16.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(14.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(48.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(Color(0xFFEEF2FF)),
                                contentAlignment = Alignment.Center
                            ) {
                                Text("🖼️", fontSize = 23.sp)
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = if (currentScreenshotBase64.isNotBlank()) "Proof Attached ✓" else "Attach Screenshot",
                                    color = if (currentScreenshotBase64.isNotBlank()) Color(0xFF16A34A) else Color(0xFF1E293B),
                                    fontFamily = InterFontFamily,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 16.sp
                                )
                                Text(
                                    text = "Tap to select screenshot of this comment",
                                    color = Color(0xFF64748B),
                                    fontFamily = InterFontFamily,
                                    fontSize = 13.sp
                                )
                            }
                        }
                    }

                    var isReturningComment by remember(activeValidAlloc.id, activeValidAlloc.deviceIndex, activeValidAlloc.commentId) { mutableStateOf(false) }
                    Button(
                        onClick = {
                            val targetAlloc = activeValidAlloc
                            isReturningComment = true
                            onReturnBulkComment(targetAlloc) { success, msg ->
                                isReturningComment = false
                                if (success) {
                                    val updated = (currentAllocations ?: emptyList()).filterNot { item ->
                                        (targetAlloc.id.isNotBlank() && item.id == targetAlloc.id) ||
                                        (targetAlloc.commentId.isNotBlank() && item.commentId == targetAlloc.commentId) ||
                                        (item.deviceIndex == targetAlloc.deviceIndex)
                                    }.sortedBy { it.deviceIndex }
                                    localAllocations = updated.ifEmpty { null }
                                    if (updated.isNotEmpty()) {
                                        currentDeviceIdx = updated.first().deviceIndex
                                    }
                                    Toast.makeText(context, "Comment returned to pool", Toast.LENGTH_SHORT).show()
                                } else {
                                    Toast.makeText(context, msg ?: "Failed to return comment", Toast.LENGTH_SHORT).show()
                                }
                            }
                        },
                        enabled = !isReturningComment,
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(1.dp, Color(0xFFD97706)),
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFFEF3C7)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                    ) {
                        Text(
                            text = if (isReturningComment) "Returning..." else "↩ Return this comment",
                            color = Color(0xFFD97706),
                            fontFamily = InterFontFamily,
                            fontWeight = FontWeight.Bold,
                            fontSize = 15.sp
                        )
                    }
                }

                if (emptyAllocations.isNotEmpty()) {
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = Color(0xFFFEF2F2),
                        border = BorderStroke(1.5.dp, Color(0xFFEF4444)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Text(
                                text = "🚫 No more comments left",
                                color = Color(0xFFDC2626),
                                fontFamily = InterFontFamily,
                                fontWeight = FontWeight.Bold,
                                fontSize = 15.sp
                            )
                        }
                    }
                }
            }
        }

        val resolvedStoreUrl = task.storeUrl
        Button(
            onClick = {
                if (resolvedStoreUrl.isNotBlank()) {
                    try {
                        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(resolvedStoreUrl))
                        context.startActivity(intent)
                    } catch (e: Exception) {
                        Toast.makeText(context, "Could not open link", Toast.LENGTH_SHORT).show()
                    }
                } else {
                    Toast.makeText(context, "Store link is not available", Toast.LENGTH_SHORT).show()
                }
            },
            shape = RoundedCornerShape(13.dp),
            colors = ButtonDefaults.buttonColors(containerColor = Color.Transparent),
            contentPadding = PaddingValues(0.dp),
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp)
                .clip(RoundedCornerShape(13.dp))
                .background(Brush.horizontalGradient(listOf(Color(0xFF6048ED), Color(0xFF9349EE))))
        ) {
            Text(
                text = "↓ Install",
                color = Color.White,
                fontFamily = InterFontFamily,
                fontWeight = FontWeight.Bold,
                fontSize = 16.sp
            )
        }

        Spacer(modifier = Modifier.height(10.dp))

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .imePadding()
                .padding(bottom = 20.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Button(
                onClick = { onCancel() },
                shape = RoundedCornerShape(13.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFF1F5F9)),
                modifier = Modifier
                    .weight(1f)
                    .height(52.dp)
            ) {
                Text(
                    text = "Cancel",
                    color = Color(0xFF475569),
                    fontFamily = InterFontFamily,
                    fontWeight = FontWeight.Bold,
                    fontSize = 15.sp
                )
            }

            val currentAllocScreenshot = currentAlloc?.deviceIndex?.let { deviceScreenshots[it] }.orEmpty()
            val isCurrentUploaded = currentAllocScreenshot.isNotBlank()

            Button(
                onClick = {
                    if (currentAllocations == null || currentAllocations.isEmpty()) {
                        Toast.makeText(context, "Please reserve a comment first", Toast.LENGTH_SHORT).show()
                    } else if (currentAlloc == null || !isCurrentUploaded) {
                        Toast.makeText(context, "Attach a screenshot for Comment ${currentAlloc?.deviceIndex ?: 1} before submitting", Toast.LENGTH_SHORT).show()
                    } else {
                        val allocToSubmit = currentAlloc
                        val screenshotToSubmit = currentAllocScreenshot
                        val remainingAllocs = currentAllocations.filter { it.deviceIndex != allocToSubmit.deviceIndex }
                        localAllocations = remainingAllocs
                        if (remainingAllocs.isNotEmpty()) {
                            currentDeviceIdx = remainingAllocs.first().deviceIndex
                        }
                        onSubmitBulkBatch(mapOf(allocToSubmit.deviceIndex to screenshotToSubmit))
                        if (remainingAllocs.isEmpty()) {
                            onCancel()
                        }
                    }
                },
                enabled = !isSubmitting,
                shape = RoundedCornerShape(13.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Color.Transparent),
                contentPadding = PaddingValues(0.dp),
                modifier = Modifier
                    .weight(1.5f)
                    .height(52.dp)
                    .clip(RoundedCornerShape(13.dp))
                    .background(
                        if (currentAlloc != null && isCurrentUploaded)
                            Brush.horizontalGradient(listOf(Color(0xFF6048ED), Color(0xFF9349EE)))
                        else
                            Brush.horizontalGradient(listOf(Color(0xFFCBD5E1), Color(0xFF94A3B8)))
                    )
            ) {
                Text(
                    text = if (isSubmitting) "Submitting..." else if ((currentAllocations?.size ?: 0) > 1) "Submit Comment ${currentAlloc?.deviceIndex ?: 1} Proof" else "Submit Screenshot Proof",
                    color = Color.White,
                    fontFamily = InterFontFamily,
                    fontWeight = FontWeight.Bold,
                    fontSize = 13.sp,
                    maxLines = 1
                )
            }
        }
    }
}
