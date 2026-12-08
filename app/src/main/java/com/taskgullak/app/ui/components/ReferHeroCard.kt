package com.taskgullak.app.ui.components

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val HeroGreen = Color(0xFF1A6B55)
private val HeroGreenPill = Color(0xFF1F7A62)
private val HeroGreenBorder = Color(0xFF2E9A7B)
private val EarnGreen = Color(0xFF3BD671)

/**
 * Refer & Earn hero card.
 * Character (dono ladke) ab card ki NEECHE wali green line (bottom edge) se start hota hai:
 * image bottom-aligned hai aur card ke rounded corner se clip hoti hai.
 *
 * @param characterPainter  painterResource(R.drawable.<aapka_duo_image>)
 * @param characterBottomOffset  agar PNG ke neeche transparent padding hai aur paer
 *        green line se upar dikhte hain, to yahan 8.dp / 12.dp... badhayein (image neeche khisakti hai).
 */
@Composable
fun ReferHeroCard(
    characterPainter: Painter,
    modifier: Modifier = Modifier,
    commissionPercent: Int = 1,
    characterBottomOffset: Dp = 0.dp,
    cardHeight: Dp = 176.dp,
) {
    Box(
        modifier
            .fillMaxWidth()
            .height(cardHeight)
            .clip(RoundedCornerShape(32.dp))
            .background(HeroGreen)
    ) {
        // ---- Left: text ----
        Column(
            Modifier
                .align(Alignment.CenterStart)
                .fillMaxWidth(0.60f)
                .padding(start = 18.dp, top = 14.dp, bottom = 14.dp),
            verticalArrangement = androidx.compose.foundation.layout.Arrangement.Center
        ) {
            Text(
                "REFER & EARN",
                color = EarnGreen, fontSize = 10.sp, fontWeight = FontWeight.Bold,
                letterSpacing = 1.5.sp,
                modifier = Modifier
                    .clip(RoundedCornerShape(20.dp))
                    .background(HeroGreenPill)
                    .border(1.dp, HeroGreenBorder, RoundedCornerShape(20.dp))
                    .padding(horizontal = 12.dp, vertical = 6.dp)
            )
            Spacer(Modifier.height(10.dp))
            Text(
                buildAnnotatedString {
                    withStyle(SpanStyle(color = Color.White)) { append("Invite Friends.\n") }
                    withStyle(SpanStyle(color = EarnGreen)) { append("Earn ") }
                    withStyle(SpanStyle(color = Color.White)) { append("Together.") }
                },
                fontSize = 24.sp, fontWeight = FontWeight.ExtraBold, lineHeight = 28.sp
            )
            Spacer(Modifier.height(8.dp))
            Text(
                "Earn $commissionPercent% lifetime commission on friend's completed tasks — zero deduction!",
                color = Color.White.copy(alpha = 0.88f), fontSize = 12.sp, lineHeight = 16.sp,
                maxLines = 3
            )
        }

        // ---- Right: character, bottom edge = green line ----
        Image(
            painter = characterPainter,
            contentDescription = null,
            contentScale = ContentScale.Fit,
            alignment = Alignment.BottomCenter,
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .fillMaxWidth(0.44f)
                .fillMaxHeight(0.92f)
                .offset(y = characterBottomOffset)
        )
    }
}
