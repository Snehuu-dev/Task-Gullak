export interface UserProfile {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  walletBalance: number;
  completedTasksCount: number;
  pendingRewards: number;
  emailVerified: boolean;
  isBanned: boolean;
  banReason: string;
  avatarId: string;
  bannerId: string;
  username: string;
  bio: string;
  upiId: string;
  accountStatus: 'active' | 'banned' | 'deleted';
  firstWithdrawalBonusClaimed: boolean;
  referralCode: string;
  referredByCode: string;
  referredByUserId: string;
  referralCommissionRatePercent: number;
  referralCommissionEarned: number;
  totalReferralBonusEarned: number;
  totalLifetimeCommissionEarned: number;
  dailyStreakDays: number;
  lastStreakDate: string;
  bulkMode: boolean;
  bulkStatus: 'none' | 'pending' | 'approved' | 'active' | 'rejected' | 'banned' | 'exit';
  bulkDeviceCount: number;
  bulkApprovedLimit: number;
  bulkRewardInr?: number;
  dailyTasksCompletedCount: number;
  lastTaskCompletedTimestamp: number;
  lastSpinTimestamp: number;
  dismissedNotificationIds: string[];
  createdAt: number;
}

export interface MaintenanceConfig {
  enabled: boolean;
  message: string;
}

export interface AiTaskVerificationResult {
  completionPercentage: number;
  matchedTaskName: string;
  status: 'approved' | 'rejected';
  originalRewardInr: number;
  creditedRewardInr: number;
  aiVerdict:
    | 'ABOVE_95_FULL_100'
    | '90_PERCENT_40_CREDIT'
    | '85_PERCENT_15_CREDIT'
    | '80_PERCENT_10_CREDIT'
    | 'BELOW_80_REJECTED';
  adminNote: string;
  aiSummary: string;
}

export interface TaskCommentItem {
  id: string;
  appTitle: string;
  appId: string;
  taskId: string;
  commentText: string;
  language: string;
  status: 'available' | 'reserved' | 'submitted';
  assignedUser: string;
  claimedAtMillis: number;
  claimExpiresAtMillis: number;
  submittedAtMillis: number;
}

export interface AvailableTask {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  rewardInr: number;
  durationMinutes: number;
  instructions: string[];
  proofRequirement: string;
  appName: string;
  iconUrl: string;
  storeUrl: string;
  referenceScreenshotUrl: string;
  rating: number;
  ratingCountLabel: string;
  installsLabel: string;
  targetCount: number;
  completedCount: number;
  assignedComment: string;
  commentsList: string[];
  commentItems: TaskCommentItem[];
  isBulk: boolean;
  modeType: 'NORMAL' | 'BULK' | 'BOTH';
  bulkMinQuantity: number;
  bulkMaxQuantity: number;
  totalQuantity: number;
  usedQuantity: number;
  remainingQuantity: number;
  status: 'active' | 'paused' | 'draft' | 'archived' | 'exhausted';
  timerEnabled: boolean;
  blockedUserIds: string[];
  createdAt: number;
}

export interface TaskSubmission {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  taskId: string;
  taskTitle: string;
  category: string;
  rewardAmount: number;
  originalRewardAmount: number;
  proofText: string;
  screenshotBase64: string;
  referenceScreenshotUrl: string;
  assignedComment: string;
  deviceIndex?: number;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  aiVerified: boolean;
  aiCompletionPercent: number;
  aiVerdict: string;
  aiSummary: string;
  matchedTaskName: string;
  createdAt: number;
  updatedAt: number;
}

export interface WalletTransaction {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  amount: number;
  type: 'admin_credit' | 'admin_deduct' | 'task_reward' | 'withdrawal' | 'referral_commission' | 'spin_reward';
  note: string;
  status: 'pending' | 'approved' | 'processing' | 'paid' | 'completed' | 'rejected';
  payoutMethod: string;
  upiId: string;
  utrNumber: string;
  createdAt: number;
  updatedAt: number;
}

export interface BroadcastNotification {
  id: string;
  title: string;
  message: string;
  type: 'broadcast' | 'direct' | 'reward' | 'system';
  targetUserId: string;
  active: boolean;
  durationMinutes: number;
  createdAt: number;
}

export interface SupportTicket {
  id: string;
  ticketId: string;
  userId: string;
  userName: string;
  userEmail: string;
  walletIdCode: string;
  message: string;
  status: 'open' | 'replied' | 'closed';
  teamReply: string;
  createdAt: number;
  updatedAt: number;
}

export interface SupportBotMessage {
  id: string;
  userId: string;
  sender: 'user' | 'bot' | 'admin';
  text: string;
  actionType: 'none' | 'confirm_remove_referral' | 'confirm_toggle_notifications' | 'confirm_raise_ticket';
  actionData: string;
  actionExecuted: boolean;
  createdAt: number;
}

export interface BulkModRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  reason: string;
  deviceCount: number;
  approvedLimit: number;
  status: 'pending' | 'approved' | 'rejected' | 'revoked' | 'exit_requested';
  adminNote: string;
  createdAt: number;
  updatedAt: number;
}

export interface BulkCommentAllocation {
  id: string;
  userId: string;
  offerId: string;
  commentId: string;
  commentText: string;
  deviceIndex: number;
  status: 'taken' | 'submitted' | 'returned';
  takenAt: number;
}

export interface ReferralCommissionEvent {
  id: string;
  referrerUserId: string;
  referrerCode: string;
  referredUserId: string;
  referredUserName: string;
  referredUserEmail: string;
  taskRewardAmount: number;
  commissionPercent: number;
  commissionAmount: number;
  taskTitle: string;
  createdAt: number;
}

export interface SpinWheelSlice {
  label: string;
  rewardValue: number;
  backgroundColor: string;
  textColor: string;
}

export const DEFAULT_SPIN_SLICES: SpinWheelSlice[] = [
  { label: '₹5', rewardValue: 5, backgroundColor: '#4F46E5', textColor: '#FFFFFF' },
  { label: '₹10', rewardValue: 10, backgroundColor: '#0D9488', textColor: '#FFFFFF' },
  { label: '₹2', rewardValue: 2, backgroundColor: '#7C3AED', textColor: '#FFFFFF' },
  { label: '₹25', rewardValue: 25, backgroundColor: '#D97706', textColor: '#FFFFFF' },
  { label: '₹1', rewardValue: 1, backgroundColor: '#2563EB', textColor: '#FFFFFF' },
  { label: '₹15', rewardValue: 15, backgroundColor: '#E11D48', textColor: '#FFFFFF' },
  { label: '₹8', rewardValue: 8, backgroundColor: '#059669', textColor: '#FFFFFF' },
  { label: '₹50', rewardValue: 50, backgroundColor: '#9333EA', textColor: '#FFFFFF' },
];

export const AVATAR_OPTIONS = [
  { id: 'avatar_3d_1', label: 'Aarav', url: '/assets/avatar_3d_1.png' },
  { id: 'avatar_3d_2', label: 'Priya', url: '/assets/avatar_3d_2.png' },
  { id: 'avatar_3d_3', label: 'Rohan', url: '/assets/avatar_3d_3.png' },
  { id: 'avatar_3d_4', label: 'Ananya', url: '/assets/avatar_3d_4.png' },
  { id: 'avatar_3d_5', label: 'Kabir', url: '/assets/avatar_3d_5.png' },
  { id: 'avatar_3d_6', label: 'Meera', url: '/assets/avatar_3d_6.png' },
  { id: 'avatar_3d_7', label: 'Vikram', url: '/assets/avatar_3d_7.png' },
  { id: 'avatar_3d_8', label: 'Zoya', url: '/assets/avatar_3d_8.png' },
  { id: 'avatar_3d_9', label: 'Dev', url: '/assets/avatar_3d_9.png' },
  { id: 'avatar_3d_10', label: 'Ishita', url: '/assets/avatar_3d_10.png' },
];

export function buildFiveTierVerificationResult(
  completionPercentage: number,
  matchedTaskName: string,
  formalSummary: string,
  rewardAmount: number
): AiTaskVerificationResult {
  if (completionPercentage > 95) {
    return {
      completionPercentage,
      matchedTaskName,
      status: 'approved',
      originalRewardInr: rewardAmount,
      creditedRewardInr: rewardAmount,
      aiVerdict: 'ABOVE_95_FULL_100',
      adminNote: `Verified (${completionPercentage}% match): 100% reward (₹${rewardAmount}) credited. ${formalSummary}`,
      aiSummary: formalSummary,
    };
  }
  if (completionPercentage >= 90) {
    const credit40 = Math.max(1, Math.round(rewardAmount * 0.4));
    return {
      completionPercentage,
      matchedTaskName,
      status: 'approved',
      originalRewardInr: rewardAmount,
      creditedRewardInr: credit40,
      aiVerdict: '90_PERCENT_40_CREDIT',
      adminNote: `Quality Review (${completionPercentage}% match): 40% reward (₹${credit40} of ₹${rewardAmount}) credited. ${formalSummary}`,
      aiSummary: formalSummary,
    };
  }
  if (completionPercentage >= 85) {
    const credit15 = Math.max(1, Math.round(rewardAmount * 0.15));
    return {
      completionPercentage,
      matchedTaskName,
      status: 'approved',
      originalRewardInr: rewardAmount,
      creditedRewardInr: credit15,
      aiVerdict: '85_PERCENT_15_CREDIT',
      adminNote: `Quality Review (${completionPercentage}% match): 15% reward (₹${credit15} of ₹${rewardAmount}) credited. ${formalSummary}`,
      aiSummary: formalSummary,
    };
  }
  if (completionPercentage >= 80) {
    const credit10 = Math.max(1, Math.round(rewardAmount * 0.1));
    return {
      completionPercentage,
      matchedTaskName,
      status: 'approved',
      originalRewardInr: rewardAmount,
      creditedRewardInr: credit10,
      aiVerdict: '80_PERCENT_10_CREDIT',
      adminNote: `Quality Review (${completionPercentage}% match): 10% reward (₹${credit10} of ₹${rewardAmount}) credited. ${formalSummary}`,
      aiSummary: formalSummary,
    };
  }
  return {
    completionPercentage,
    matchedTaskName,
    status: 'rejected',
    originalRewardInr: rewardAmount,
    creditedRewardInr: 0,
    aiVerdict: 'BELOW_80_REJECTED',
    adminNote: `Re-work Required (${completionPercentage}% match — below 80% threshold): Please complete all steps as shown in the reference sample and submit again. ${formalSummary}`,
    aiSummary: formalSummary,
  };
}
