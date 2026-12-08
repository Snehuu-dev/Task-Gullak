package com.taskgullak.app.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Android
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.outlined.CardGiftcard
import androidx.compose.material.icons.outlined.Checklist
import androidx.compose.material.icons.outlined.FileDownload
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Ink = Color(0xFF1B1B3A)
private val Muted = Color(0xFF7C7FA3)
private val Indigo = Color(0xFF4F46E5)
private val IndigoDark = Color(0xFF4547D6)
private val IndigoLight = Color(0xFF5B63F0)
private val ChipBg = Color(0xFFEEF0FB)
private val TrackBg = Color(0xFFE8E8F5)
private val StarGold = Color(0xFFF5A524)
private val StarGrey = Color(0xFFC9CBE0)

/**
 * Offer card.
 *
 * @param isBulkUser true  -> timer chhupa rehta hai, sirf PRICE dikhta hai
 *                   false -> normal user ko timer + price dono dikhte hain
 * @param icon       app ka logo (Coil AsyncImage etc.) - slot ke andar daalein
 */
@Composable
fun OfferCard(
    offerNumber: Int,
    appName: String,
    subtitle: String,
    rating: Double,
    installsLabel: String,
    rewardInr: Number,
    durationMinutes: Int,
    completedCount: Int,
    targetCount: Int,
    isBulkUser: Boolean,
    onViewDetails: () -> Unit,
    modifier: Modifier = Modifier,
    icon: @Composable BoxScope.() -> Unit = {},
) {
    val showTimer = !isBulkUser && durationMinutes > 0

    Box(modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp)) {
        // ---- Card body ----
        Column(
            Modifier
                .fillMaxWidth()
                .padding(top = 16.dp)
                .shadow(8.dp, RoundedCornerShape(28.dp), clip = false)
                .clip(RoundedCornerShape(28.dp))
                .background(Color.White)
                .padding(start = 16.dp, end = 16.dp, top = 34.dp, bottom = 16.dp)
        ) {
            // Row 1: logo + name/subtitle/rating  |  timer + price
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Top) {
                Box(
                    Modifier
                        .size(64.dp)
                        .clip(RoundedCornerShape(18.dp))
                        .background(Indigo),
                    contentAlignment = Alignment.Center,
                    content = icon
                )
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text(
                        appName,
                        color = Ink, fontSize = 18.sp, fontWeight = FontWeight.Bold,
                        maxLines = 1, overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        subtitle,
                        color = Muted, fontSize = 12.sp,
                        maxLines = 1, overflow = TextOverflow.Ellipsis
                    )
                    Spacer(Modifier.height(4.dp))
                    StarRow(rating)
                }
                Spacer(Modifier.width(8.dp))
                Column(
                    Modifier.width(108.dp),
                    horizontalAlignment = Alignment.End,
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    if (showTimer) TimerPill(durationMinutes)
                    PriceTicket(rewardInr)
                }
            }

            Spacer(Modifier.height(12.dp))

            // Row 2: chips
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                InfoChip(Icons.Filled.Android, "Android")
                InfoChip(Icons.Outlined.FileDownload, installsLabel)
            }

            Spacer(Modifier.height(12.dp))

            // Row 3: progress
            ProgressBox(completedCount, targetCount)

            Spacer(Modifier.height(12.dp))

            // Row 4: button
            ViewDetailsButton(onViewDetails)
        }

        // ---- Blue ribbon on top ----
        OfferRibbon(
            label = "Offer $offerNumber",
            modifier = Modifier.align(Alignment.TopCenter)
        )
    }
}

@Composable
private fun OfferRibbon(label: String, modifier: Modifier = Modifier) {
    Box(modifier.width(190.dp).height(40.dp), contentAlignment = Alignment.TopCenter) {
        // side folds
        Canvas(Modifier.fillMaxWidth().height(40.dp)) {
            val fold = 12.dp.toPx()
            val dark = Color(0xFF2E3FA8)
            val left = Path().apply {
                moveTo(0f, 0f); lineTo(fold * 1.6f, 0f); lineTo(fold * 1.6f, fold); close()
            }
            val right = Path().apply {
                moveTo(size.width, 0f); lineTo(size.width - fold * 1.6f, 0f)
                lineTo(size.width - fold * 1.6f, fold); close()
            }
            drawPath(left, dark); drawPath(right, dark)
        }
        Row(
            Modifier
                .width(160.dp)
                .height(36.dp)
                .clip(RoundedCornerShape(bottomStart = 22.dp, bottomEnd = 22.dp))
                .background(Brush.verticalGradient(listOf(Color(0xFF3F7BF2), Color(0xFF2F57E0)))),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(Icons.Outlined.CardGiftcard, null, tint = Color.White, modifier = Modifier.size(16.dp))
            Spacer(Modifier.width(6.dp))
            Text(label, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
        }
    }
}

@Composable
private fun StarRow(rating: Double) {
    val filled = rating.toInt().coerceIn(0, 5)
    Row(verticalAlignment = Alignment.CenterVertically) {
        repeat(5) { i ->
            Icon(
                Icons.Filled.Star, null,
                tint = if (i < filled) StarGold else StarGrey,
                modifier = Modifier.size(14.dp)
            )
        }
        Spacer(Modifier.width(6.dp))
        Text(String.format("%.1f", rating), color = Muted, fontSize = 12.sp)
    }
}

@Composable
private fun TimerPill(minutes: Int) {
    Row(
        Modifier
            .clip(RoundedCornerShape(26.dp))
            .background(Color(0xFFF3ECFB))
            .border(1.dp, Color(0xFFE3D6F5), RoundedCornerShape(26.dp))
            .padding(horizontal = 8.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(Modifier.size(32.dp), contentAlignment = Alignment.Center) {
            Canvas(Modifier.size(32.dp)) {
                drawArc(
                    brush = Brush.sweepGradient(listOf(Color(0xFFEC4899), Color(0xFF7C3AED), Color(0xFFEC4899))),
                    startAngle = -90f, sweepAngle = 360f, useCenter = false,
                    topLeft = Offset(3.dp.toPx(), 3.dp.toPx()),
                    size = Size(size.width - 6.dp.toPx(), size.height - 6.dp.toPx()),
                    style = Stroke(width = 3.dp.toPx(), cap = StrokeCap.Round)
                )
            }
            Icon(Icons.Filled.Schedule, null, tint = Color(0xFF6D4BC4), modifier = Modifier.size(14.dp))
        }
        Spacer(Modifier.width(6.dp))
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(String.format("%02d:00", minutes), color = Ink, fontSize = 14.sp, fontWeight = FontWeight.Bold)
            Text("Minutes", color = Muted, fontSize = 10.sp)
        }
    }
}

@Composable
private fun PriceTicket(rewardInr: Number) {
    val v = rewardInr.toDouble()
    val text = if (v % 1.0 == 0.0) v.toLong().toString() else String.format("%.2f", v)
    Row(
        Modifier
            .clip(RoundedCornerShape(16.dp))
            .background(Brush.horizontalGradient(listOf(Color(0xFFFFD36B), Color(0xFFF5A524))))
            .padding(horizontal = 8.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            Modifier.size(28.dp).clip(CircleShape).background(Color(0xFFE59A12))
                .border(2.dp, Color(0xFFFFE9A8), CircleShape),
            contentAlignment = Alignment.Center
        ) { Text("₹", color = Ink, fontSize = 13.sp, fontWeight = FontWeight.Bold) }
        Spacer(Modifier.width(6.dp))
        Canvas(Modifier.width(1.dp).height(30.dp)) {
            drawLine(
                Color(0x55784B00), Offset(0f, 0f), Offset(0f, size.height),
                strokeWidth = 1.dp.toPx(),
                pathEffect = PathEffect.dashPathEffect(floatArrayOf(4f, 4f))
            )
        }
        Spacer(Modifier.width(6.dp))
        Column {
            Text("PRICE", color = Color(0xFF7A4B00), fontSize = 8.sp, letterSpacing = 1.sp, fontWeight = FontWeight.SemiBold)
            Text("₹$text", color = Ink, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, maxLines = 1)
        }
    }
}

@Composable
private fun InfoChip(icon: ImageVector, label: String) {
    Row(
        Modifier.clip(RoundedCornerShape(20.dp)).background(ChipBg)
            .padding(horizontal = 10.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(icon, null, tint = Color(0xFF4B5278), modifier = Modifier.size(14.dp))
        Spacer(Modifier.width(4.dp))
        Text(label, color = Color(0xFF4B5278), fontSize = 12.sp, maxLines = 1)
    }
}

@Composable
private fun ProgressBox(done: Int, target: Int) {
    val fraction = if (target > 0) (done.toFloat() / target).coerceIn(0f, 1f) else 0f
    Row(
        Modifier.fillMaxWidth()
            .border(1.dp, Color(0xFFE6E7F2), RoundedCornerShape(16.dp))
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(Icons.Outlined.Checklist, null, tint = IndigoLight, modifier = Modifier.size(22.dp))
        Spacer(Modifier.width(10.dp))
        Column {
            Text("Task Progress", color = Muted, fontSize = 11.sp)
            Text("$done/$target", color = Ink, fontSize = 16.sp, fontWeight = FontWeight.Bold)
        }
        Spacer(Modifier.width(14.dp))
        Box(Modifier.weight(1f).height(8.dp).clip(CircleShape).background(TrackBg)) {
            Box(Modifier.fillMaxWidth(fraction).fillMaxHeight().clip(CircleShape).background(IndigoLight))
        }
    }
}

@Composable
private fun ViewDetailsButton(onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().height(52.dp)
            .clip(RoundedCornerShape(18.dp))
            .background(Brush.horizontalGradient(listOf(IndigoLight, IndigoDark)))
            .clickable(onClick = onClick),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(Modifier.size(26.dp).clip(CircleShape).background(Color.White), contentAlignment = Alignment.Center) {
            Icon(Icons.Filled.ChevronRight, null, tint = IndigoDark, modifier = Modifier.size(18.dp))
        }
        Spacer(Modifier.width(10.dp))
        Text("View Details >", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center)
    }
}
