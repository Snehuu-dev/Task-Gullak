package com.taskgullak.app.ui.screens

import android.view.ViewGroup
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
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.outlined.AccessTime
import androidx.compose.material.icons.outlined.Cancel
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material.icons.outlined.VerifiedUser
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.view.WindowCompat
import com.taskgullak.app.data.model.TaskSubmission
import com.taskgullak.app.ui.theme.InterFontFamily
import com.taskgullak.app.ui.theme.PoppinsFontFamily

@Composable
internal fun SubmissionMetricTile(
    icon: ImageVector,
    iconTint: Color,
    iconBg: Color,
    count: Int,
    label: String,
    modifier: Modifier = Modifier
) {
    val isDarkTheme = com.taskgullak.app.ui.theme.LocalAppDarkTheme.current
    Column(
        modifier = modifier
            .shadow(
                elevation = 8.dp,
                shape = RoundedCornerShape(18.dp),
                ambientColor = Color(0xFF32238C).copy(alpha = 0.06f),
                spotColor = Color(0xFF32238C).copy(alpha = 0.12f)
            )
            .clip(RoundedCornerShape(18.dp))
            .background(if (isDarkTheme) Color(0xFF131C31) else Color.White)
            .border(1.dp, if (isDarkTheme) Color(0xFF1E293B) else Color(0xFFE2E8F0), RoundedCornerShape(18.dp))
            .padding(vertical = 14.dp, horizontal = 8.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Box(
            modifier = Modifier
                .size(36.dp)
                .clip(CircleShape)
                .background(iconBg),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = iconTint,
                modifier = Modifier.size(18.dp)
            )
        }
        Text(
            text = "$count",
            color = Color(0xFF17142E),
            fontFamily = PoppinsFontFamily,
            fontWeight = FontWeight.ExtraBold,
            fontSize = 18.sp
        )
        Text(
            text = label,
            color = Color(0xFF64748B),
            fontFamily = InterFontFamily,
            fontWeight = FontWeight.Medium,
            fontSize = 10.5.sp
        )
    }
}

@Composable
internal fun MySubmissionsFullScreenModal(
    submissions: List<TaskSubmission>,
    onDismiss: () -> Unit
) {
    var selectedPeriodIndex by remember { mutableIntStateOf(0) }
    val periods = remember { listOf("Today", "7 Days", "30 Days") }

    val nowMs = System.currentTimeMillis()
    val todayStartMs = remember(nowMs) {
        val cal = java.util.Calendar.getInstance()
        cal.set(java.util.Calendar.HOUR_OF_DAY, 0)
        cal.set(java.util.Calendar.MINUTE, 0)
        cal.set(java.util.Calendar.SECOND, 0)
        cal.set(java.util.Calendar.MILLISECOND, 0)
        cal.timeInMillis
    }
    val sevenDaysAgoMs = remember(nowMs) { nowMs - (7L * 24 * 60 * 60 * 1000) }
    val thirtyDaysAgoMs = remember(nowMs) { nowMs - (30L * 24 * 60 * 60 * 1000) }

    val dateFilteredSubmissions = remember(submissions, selectedPeriodIndex, todayStartMs, sevenDaysAgoMs, thirtyDaysAgoMs) {
        val threshold = when (selectedPeriodIndex) {
            0 -> todayStartMs
            1 -> sevenDaysAgoMs
            2 -> thirtyDaysAgoMs
            else -> 0L
        }
        submissions.filter { sub ->
            val subTimeMs = sub.createdAt?.toDate()?.time ?: sub.updatedAt?.toDate()?.time ?: 0L
            subTimeMs >= threshold
        }
    }

    val periodSubmittedCount = remember(dateFilteredSubmissions) {
        dateFilteredSubmissions.count {
            val st = it.status.lowercase()
            st == "pending" || st == "submitted" || st == "in_review" || st == "under_review"
        }
    }
    val periodApprovedCount = remember(dateFilteredSubmissions) {
        dateFilteredSubmissions.count {
            val st = it.status.lowercase()
            st == "approved" || st == "verified" || st == "completed"
        }
    }
    val periodRejectedCount = remember(dateFilteredSubmissions) {
        dateFilteredSubmissions.count {
            val st = it.status.lowercase()
            st == "rejected" || st == "declined" || st == "rework"
        }
    }
    val periodApprovedEarnings = remember(dateFilteredSubmissions) {
        dateFilteredSubmissions.filter {
            val st = it.status.lowercase()
            st == "approved" || st == "verified" || st == "completed"
        }.sumOf { it.rewardAmount }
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
        val isDarkTheme = com.taskgullak.app.ui.theme.LocalAppDarkTheme.current
        Surface(
            modifier = Modifier.fillMaxSize(),
            color = if (isDarkTheme) Color(0xFF0B1120) else Color(0xFFF8FAFC)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .statusBarsPadding()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                // Top Header Row: Back Arrow + Title "My submissions"
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(CircleShape)
                            .background(if (isDarkTheme) Color(0xFF131C31) else Color.White)
                            .border(1.dp, if (isDarkTheme) Color(0xFF1E293B) else Color(0xFFE2E8F0), CircleShape)
                            .clickable { onDismiss() },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Back",
                            tint = if (isDarkTheme) Color(0xFFF1F5F9) else Color(0xFF1E293B),
                            modifier = Modifier.size(18.dp)
                        )
                    }

                    Text(
                        text = "My submissions",
                        color = if (isDarkTheme) Color(0xFFF1F5F9) else Color(0xFF17142E),
                        fontFamily = PoppinsFontFamily,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 22.sp
                    )
                }

                // Period Tabs: Today | 7 Days | 30 Days
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(999.dp))
                        .background(Color(0xFFEDEAF6))
                        .padding(4.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    periods.forEachIndexed { idx, label ->
                        val isSelected = selectedPeriodIndex == idx
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(999.dp))
                                .background(
                                    if (isSelected) {
                                        Brush.horizontalGradient(
                                            listOf(Color(0xFF635BFF), Color(0xFF8B5CF6))
                                        )
                                    } else {
                                        Brush.horizontalGradient(
                                            listOf(Color.Transparent, Color.Transparent)
                                        )
                                    }
                                )
                                .clickable { selectedPeriodIndex = idx }
                                .padding(vertical = 8.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = label,
                                color = if (isSelected) Color.White else Color(0xFF6F6E8A),
                                fontFamily = PoppinsFontFamily,
                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                fontSize = 11.5.sp
                            )
                        }
                    }
                }

                // 3 Metric Cards Row: Submitted | Approved | Rejected
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    SubmissionMetricTile(
                        icon = Icons.Outlined.AccessTime,
                        iconTint = Color(0xFF7B3FE4),
                        iconBg = Color(0xFFF3E8FF),
                        count = periodSubmittedCount,
                        label = "Submitted",
                        modifier = Modifier.weight(1f)
                    )
                    SubmissionMetricTile(
                        icon = Icons.Outlined.CheckCircle,
                        iconTint = Color(0xFF10B981),
                        iconBg = Color(0xFFDCFCE7),
                        count = periodApprovedCount,
                        label = "Approved",
                        modifier = Modifier.weight(1f)
                    )
                    SubmissionMetricTile(
                        icon = Icons.Outlined.Cancel,
                        iconTint = Color(0xFFF43F5E),
                        iconBg = Color(0xFFFFE4E6),
                        count = periodRejectedCount,
                        label = "Rejected",
                        modifier = Modifier.weight(1f)
                    )
                }

                // Approved Earnings Bar
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .shadow(
                            elevation = 8.dp,
                            shape = RoundedCornerShape(18.dp),
                            ambientColor = Color(0xFF32238C).copy(alpha = 0.06f),
                            spotColor = Color(0xFF32238C).copy(alpha = 0.12f)
                        )
                        .clip(RoundedCornerShape(18.dp))
                        .background(if (isDarkTheme) Color(0xFF131C31) else Color.White)
                        .border(1.dp, if (isDarkTheme) Color(0xFF1E293B) else Color(0xFFE2E8F0), RoundedCornerShape(18.dp))
                        .padding(horizontal = 16.dp, vertical = 14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(28.dp)
                                .clip(CircleShape)
                                .background(Color(0xFFDCFCE7)),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = "₹",
                                color = Color(0xFF10B981),
                                fontFamily = PoppinsFontFamily,
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 13.sp
                            )
                        }
                        Text(
                            text = "Approved earnings",
                            color = Color(0xFF17142E),
                            fontFamily = PoppinsFontFamily,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 13.sp
                        )
                    }

                    Text(
                        text = "₹$periodApprovedEarnings",
                        color = Color(0xFF10B981),
                        fontFamily = PoppinsFontFamily,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 17.sp
                    )
                }

                // Submissions List or Empty State
                if (dateFilteredSubmissions.isEmpty()) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(22.dp))
                            .background(Color.White)
                            .border(1.dp, Color(0xFFE2E8F0), RoundedCornerShape(22.dp))
                            .padding(horizontal = 24.dp, vertical = 28.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(44.dp)
                                .clip(CircleShape)
                                .background(Color(0xFFF3E8FF)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.Description,
                                contentDescription = null,
                                tint = Color(0xFF7B3FE4),
                                modifier = Modifier.size(20.dp)
                            )
                        }
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = "No submissions yet",
                            color = Color(0xFF17142E),
                            fontFamily = PoppinsFontFamily,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 14.sp
                        )
                        Text(
                            text = "Submissions for the selected period will appear here.",
                            color = Color(0xFF6F6E8A),
                            fontFamily = InterFontFamily,
                            fontSize = 11.5.sp,
                            textAlign = TextAlign.Center
                        )
                    }
                } else {
                    dateFilteredSubmissions.forEach { sub ->
                        val statusLower = sub.status.lowercase()
                        val isApproved = statusLower == "verified" || statusLower == "approved"
                        val isRejected = statusLower == "rejected" || statusLower == "declined"
                        val badgeColor = when {
                            isApproved -> Color(0xFF059669)
                            isRejected -> Color(0xFFDC2626)
                            else -> Color(0xFFD97706)
                        }
                        val badgeLabel = when {
                            isApproved -> "Approved"
                            isRejected -> "Rejected"
                            else -> "Pending"
                        }

                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(16.dp))
                                .background(if (isDarkTheme) Color(0xFF131C31) else Color.White)
                                .border(1.dp, if (isDarkTheme) Color(0xFF1E293B) else Color(0xFFE2E8F0), RoundedCornerShape(16.dp))
                                .padding(13.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(11.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(38.dp)
                                        .clip(CircleShape)
                                        .background(badgeColor.copy(alpha = 0.14f)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        imageVector = when {
                                            isApproved -> Icons.Outlined.VerifiedUser
                                            isRejected -> Icons.Outlined.Cancel
                                            else -> Icons.Outlined.AccessTime
                                        },
                                        contentDescription = null,
                                        tint = badgeColor,
                                        modifier = Modifier.size(20.dp)
                                    )
                                }

                                Column(
                                    modifier = Modifier.weight(1f),
                                    verticalArrangement = Arrangement.spacedBy(2.dp)
                                ) {
                                    Text(
                                        text = sub.taskTitle.ifBlank { "Task Submission" },
                                        color = if (isDarkTheme) Color(0xFFF1F5F9) else Color(0xFF17142E),
                                        fontFamily = PoppinsFontFamily,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 13.5.sp,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = if (sub.proofText.isNotBlank()) sub.proofText else "Screenshot Proof Uploaded",
                                        color = if (isDarkTheme) Color(0xFF94A3B8) else Color(0xFF64748B),
                                        fontFamily = InterFontFamily,
                                        fontSize = 11.sp,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }

                                Column(
                                    horizontalAlignment = Alignment.End,
                                    verticalArrangement = Arrangement.spacedBy(2.dp)
                                ) {
                                    Text(
                                        text = "+₹${sub.rewardAmount}",
                                        color = if (isApproved) Color(0xFF059669) else (if (isDarkTheme) Color(0xFFCBD5E1) else Color(0xFF1E293B)),
                                        fontFamily = PoppinsFontFamily,
                                        fontWeight = FontWeight.ExtraBold,
                                        fontSize = 14.sp
                                    )
                                    Surface(
                                        shape = RoundedCornerShape(6.dp),
                                        color = badgeColor.copy(alpha = 0.12f)
                                    ) {
                                        Text(
                                            text = badgeLabel,
                                            color = badgeColor,
                                            fontFamily = InterFontFamily,
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 9.5.sp,
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                        )
                                    }
                                }
                            }

                            if (isRejected && sub.adminNote.isNotBlank()) {
                                val sanitizedReason = sub.adminNote
                                    .replace(Regex("admin panel", RegexOption.IGNORE_CASE), "Review Desk")
                                    .replace(Regex("\\badmin\\b", RegexOption.IGNORE_CASE), "Verification Team")
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = Color(0xFFFEF2F2),
                                    border = BorderStroke(1.dp, Color(0xFFFECDD3)),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Text(
                                        text = "Reason: $sanitizedReason",
                                        color = Color(0xFF991B1B),
                                        fontFamily = InterFontFamily,
                                        fontSize = 11.sp,
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
