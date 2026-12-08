package com.taskgullak.app.util

/**
 * Bulk users ke liye alag price.
 * Priority: user ka apna bulk price  >  task ka bulk price  >  normal price.
 * Normal user ko hamesha task ka normal price (rewardInr) milta hai.
 */
object PriceResolver {
    fun resolve(
        isBulkUser: Boolean,
        taskRewardInr: Double,
        taskBulkRewardInr: Double?,
        userBulkRewardInr: Double?,
    ): Double {
        if (!isBulkUser) return taskRewardInr
        if (userBulkRewardInr != null && userBulkRewardInr > 0.0) return userBulkRewardInr
        if (taskBulkRewardInr != null && taskBulkRewardInr > 0.0) return taskBulkRewardInr
        return taskRewardInr
    }
}
