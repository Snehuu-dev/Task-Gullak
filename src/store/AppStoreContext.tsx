import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  UserProfile,
  AvailableTask,
  TaskSubmission,
  WalletTransaction,
  BroadcastNotification,
  SupportTicket,
  SupportBotMessage,
  BulkModRequest,
  BulkCommentAllocation,
  MaintenanceConfig,
  TaskCommentItem,
  ReferralCommissionEvent,
  AiTaskVerificationResult,
  buildFiveTierVerificationResult,
} from '../types/models';

const STORAGE_KEY = 'task_gullak_store_v1';

interface AppStoreState {
  currentUserId: string;
  isAuthenticated: boolean;
  hasSeenOnboarding: boolean;
  isAdminUnlocked: boolean;
  darkMode: boolean;
  users: UserProfile[];
  tasks: AvailableTask[];
  submissions: TaskSubmission[];
  transactions: WalletTransaction[];
  broadcasts: BroadcastNotification[];
  tickets: SupportTicket[];
  botMessages: SupportBotMessage[];
  bulkRequests: BulkModRequest[];
  bulkAllocations: BulkCommentAllocation[];
  referralEvents: ReferralCommissionEvent[];
  maintenance: MaintenanceConfig;
}

const INITIAL_TASKS: AvailableTask[] = [
  {
    id: 'task_fintrack_pro',
    title: 'FinTrack Daily Expense Manager',
    subtitle: 'Install App, Explore Features & Rate',
    category: 'Finance',
    rewardInr: 45,
    durationMinutes: 15,
    instructions: [
      'Open the store link and install FinTrack Daily Expense Manager',
      'Create a quick budget category and test the analytics view for 2 minutes',
      'Claim your assigned feedback prompt from the pool below and copy it',
      'Submit your rating with the exact assigned feedback and upload a clear screenshot',
    ],
    proofRequirement: 'Upload a clear screenshot showing your posted feedback and 5-star rating.',
    appName: 'FinTrack Pro',
    iconUrl: '/assets/rupee_coin_3d.png',
    storeUrl: 'https://play.google.com/store/apps/details?id=com.fintrack.pro',
    referenceScreenshotUrl: '/assets/img_onboarding_1.png',
    rating: 4.8,
    ratingCountLabel: '24.5K',
    installsLabel: '100K+ Installs',
    targetCount: 150,
    completedCount: 84,
    assignedComment: 'Very clean expense tracker! The monthly budget breakdown and UPI categorization save me hours every week.',
    commentsList: [
      'Very clean expense tracker! The monthly budget breakdown and UPI categorization save me hours every week.',
      'Super intuitive interface for tracking daily spending. The export to PDF feature works like a charm!',
      'Best personal finance app I have tried this year. Zero lag and accurate recurring bill reminders.',
      'Helpful charts and easy ledger entry. Highly recommended for students and professionals alike.',
      'Great dark mode support and instant sync across devices. Makes saving money effortless.',
    ],
    commentItems: [
      {
        id: 'cm_ft_1',
        appTitle: 'FinTrack Pro',
        appId: 'com.fintrack.pro',
        taskId: 'task_fintrack_pro',
        commentText: 'Very clean expense tracker! The monthly budget breakdown and UPI categorization save me hours every week.',
        language: 'English',
        status: 'available',
        assignedUser: '',
        claimedAtMillis: 0,
        claimExpiresAtMillis: 0,
        submittedAtMillis: 0,
      },
      {
        id: 'cm_ft_2',
        appTitle: 'FinTrack Pro',
        appId: 'com.fintrack.pro',
        taskId: 'task_fintrack_pro',
        commentText: 'Super intuitive interface for tracking daily spending. The export to PDF feature works like a charm!',
        language: 'English',
        status: 'available',
        assignedUser: '',
        claimedAtMillis: 0,
        claimExpiresAtMillis: 0,
        submittedAtMillis: 0,
      },
      {
        id: 'cm_ft_3',
        appTitle: 'FinTrack Pro',
        appId: 'com.fintrack.pro',
        taskId: 'task_fintrack_pro',
        commentText: 'Best personal finance app I have tried this year. Zero lag and accurate recurring bill reminders.',
        language: 'English',
        status: 'available',
        assignedUser: '',
        claimedAtMillis: 0,
        claimExpiresAtMillis: 0,
        submittedAtMillis: 0,
      },
      {
        id: 'cm_ft_4',
        appTitle: 'FinTrack Pro',
        appId: 'com.fintrack.pro',
        taskId: 'task_fintrack_pro',
        commentText: 'Helpful charts and easy ledger entry. Highly recommended for students and professionals alike.',
        language: 'English',
        status: 'available',
        assignedUser: '',
        claimedAtMillis: 0,
        claimExpiresAtMillis: 0,
        submittedAtMillis: 0,
      },
    ],
    isBulk: true,
    modeType: 'BOTH',
    bulkMinQuantity: 1,
    bulkMaxQuantity: 5,
    totalQuantity: 150,
    usedQuantity: 84,
    remainingQuantity: 66,
    status: 'active',
    timerEnabled: true,
    blockedUserIds: [],
    createdAt: Date.now() - 86400000 * 3,
  },
  {
    id: 'task_zenpulse_health',
    title: 'ZenPulse Habit & Hydration Coach',
    subtitle: 'Install App & Complete Onboarding Flow',
    category: 'Health & Fitness',
    rewardInr: 35,
    durationMinutes: 12,
    instructions: [
      'Download ZenPulse Habit & Hydration Coach from the store link',
      'Set your daily water goal and log your first hydration entry',
      'Claim a unique review comment from the pool and post your feedback',
      'Take a screenshot of your published review and upload it here',
    ],
    proofRequirement: 'Upload a screenshot showing your posted feedback on the store listing.',
    appName: 'ZenPulse Health',
    iconUrl: '/assets/heart_smile_3d.png',
    storeUrl: 'https://play.google.com/store/apps/details?id=com.zenpulse.coach',
    referenceScreenshotUrl: '/assets/img_onboarding_2.png',
    rating: 4.7,
    ratingCountLabel: '18.2K',
    installsLabel: '50K+ Installs',
    targetCount: 100,
    completedCount: 62,
    assignedComment: 'Love the gentle hydration reminders and streak counter. Keeps me consistent without annoying notification spam!',
    commentsList: [
      'Love the gentle hydration reminders and streak counter. Keeps me consistent without annoying notification spam!',
      'Clean widget and super fast logging. My daily water intake improved within the first week.',
      'Awesome habit tracker with custom morning routines and detailed weekly completion graphs.',
    ],
    commentItems: [
      {
        id: 'cm_zp_1',
        appTitle: 'ZenPulse Health',
        appId: 'com.zenpulse.coach',
        taskId: 'task_zenpulse_health',
        commentText: 'Love the gentle hydration reminders and streak counter. Keeps me consistent without annoying notification spam!',
        language: 'English',
        status: 'available',
        assignedUser: '',
        claimedAtMillis: 0,
        claimExpiresAtMillis: 0,
        submittedAtMillis: 0,
      },
      {
        id: 'cm_zp_2',
        appTitle: 'ZenPulse Health',
        appId: 'com.zenpulse.coach',
        taskId: 'task_zenpulse_health',
        commentText: 'Clean widget and super fast logging. My daily water intake improved within the first week.',
        language: 'English',
        status: 'available',
        assignedUser: '',
        claimedAtMillis: 0,
        claimExpiresAtMillis: 0,
        submittedAtMillis: 0,
      },
      {
        id: 'cm_zp_3',
        appTitle: 'ZenPulse Health',
        appId: 'com.zenpulse.coach',
        taskId: 'task_zenpulse_health',
        commentText: 'Awesome habit tracker with custom morning routines and detailed weekly completion graphs.',
        language: 'English',
        status: 'available',
        assignedUser: '',
        claimedAtMillis: 0,
        claimExpiresAtMillis: 0,
        submittedAtMillis: 0,
      },
    ],
    isBulk: false,
    modeType: 'NORMAL',
    bulkMinQuantity: 1,
    bulkMaxQuantity: 3,
    totalQuantity: 100,
    usedQuantity: 62,
    remainingQuantity: 38,
    status: 'active',
    timerEnabled: true,
    blockedUserIds: [],
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'task_cloudnotes_ai',
    title: 'CloudNotes — Smart Study & PDF Scanner',
    subtitle: 'Bulk Multi-Device Verification Campaign',
    category: 'Productivity',
    rewardInr: 60,
    durationMinutes: 20,
    instructions: [
      'Install CloudNotes on each approved device',
      'Scan a sample document or create a study folder',
      'Copy the device-specific comment allocated for each slot',
      'Upload the corresponding proof screenshot for every allocated device',
    ],
    proofRequirement: 'Upload device-specific screenshots matching each allocated comment.',
    appName: 'CloudNotes Scanner',
    iconUrl: '/assets/img_offer_ribbon_3d.png',
    storeUrl: 'https://play.google.com/store/apps/details?id=com.cloudnotes.scanner',
    referenceScreenshotUrl: '/assets/img_onboarding_3.png',
    rating: 4.9,
    ratingCountLabel: '41.0K',
    installsLabel: '500K+ Installs',
    targetCount: 200,
    completedCount: 115,
    assignedComment: 'Crystal clear document scanning with instant edge detection. Organizing lecture notes has never been easier!',
    commentsList: [
      'Crystal clear document scanning with instant edge detection. Organizing lecture notes has never been easier!',
      'Fast OCR text extraction and seamless folder tagging. A must-have productivity tool.',
      'Lightweight PDF scanner that works offline without watermarks. Truly impressive quality.',
      'Replaced three different note apps with CloudNotes. The cloud backup is super reliable.',
      'Great UI and snappy performance even on older devices. Highly recommended!',
    ],
    commentItems: [
      {
        id: 'cm_cn_1',
        appTitle: 'CloudNotes Scanner',
        appId: 'com.cloudnotes.scanner',
        taskId: 'task_cloudnotes_ai',
        commentText: 'Crystal clear document scanning with instant edge detection. Organizing lecture notes has never been easier!',
        language: 'English',
        status: 'available',
        assignedUser: '',
        claimedAtMillis: 0,
        claimExpiresAtMillis: 0,
        submittedAtMillis: 0,
      },
      {
        id: 'cm_cn_2',
        appTitle: 'CloudNotes Scanner',
        appId: 'com.cloudnotes.scanner',
        taskId: 'task_cloudnotes_ai',
        commentText: 'Fast OCR text extraction and seamless folder tagging. A must-have productivity tool.',
        language: 'English',
        status: 'available',
        assignedUser: '',
        claimedAtMillis: 0,
        claimExpiresAtMillis: 0,
        submittedAtMillis: 0,
      },
      {
        id: 'cm_cn_3',
        appTitle: 'CloudNotes Scanner',
        appId: 'com.cloudnotes.scanner',
        taskId: 'task_cloudnotes_ai',
        commentText: 'Lightweight PDF scanner that works offline without watermarks. Truly impressive quality.',
        language: 'English',
        status: 'available',
        assignedUser: '',
        claimedAtMillis: 0,
        claimExpiresAtMillis: 0,
        submittedAtMillis: 0,
      },
      {
        id: 'cm_cn_4',
        appTitle: 'CloudNotes Scanner',
        appId: 'com.cloudnotes.scanner',
        taskId: 'task_cloudnotes_ai',
        commentText: 'Replaced three different note apps with CloudNotes. The cloud backup is super reliable.',
        language: 'English',
        status: 'available',
        assignedUser: '',
        claimedAtMillis: 0,
        claimExpiresAtMillis: 0,
        submittedAtMillis: 0,
      },
    ],
    isBulk: true,
    modeType: 'BOTH',
    bulkMinQuantity: 1,
    bulkMaxQuantity: 6,
    totalQuantity: 200,
    usedQuantity: 115,
    remainingQuantity: 85,
    status: 'active',
    timerEnabled: false,
    blockedUserIds: [],
    createdAt: Date.now() - 86400000 * 1,
  },
  {
    id: 'task_pixelcraft_studio',
    title: 'PixelCraft Photo & Collage Maker',
    subtitle: 'Install App, Test Filters & Review',
    category: 'Photography',
    rewardInr: 40,
    durationMinutes: 15,
    instructions: [
      'Install PixelCraft Photo & Collage Maker from Google Play',
      'Apply any collage template and export a test image',
      'Claim an available feedback comment below and copy it to clipboard',
      'Post your review and upload the screenshot proof for instant verification',
    ],
    proofRequirement: 'Upload a screenshot showing your published review with the assigned comment.',
    appName: 'PixelCraft Studio',
    iconUrl: '/assets/img_referral_gift_3d.png',
    storeUrl: 'https://play.google.com/store/apps/details?id=com.pixelcraft.studio',
    referenceScreenshotUrl: '/assets/img_onboarding_1.png',
    rating: 4.6,
    ratingCountLabel: '9.4K',
    installsLabel: '50K+ Installs',
    targetCount: 80,
    completedCount: 31,
    assignedComment: 'Amazing collage grids and natural color filters! Exports in full HD without losing sharpness.',
    commentsList: [
      'Amazing collage grids and natural color filters! Exports in full HD without losing sharpness.',
      'Very easy photo editor with one-tap background blur and clean typography stickers.',
      'Smooth editing experience with zero lag. My go-to app for social media posts!',
    ],
    commentItems: [
      {
        id: 'cm_pc_1',
        appTitle: 'PixelCraft Studio',
        appId: 'com.pixelcraft.studio',
        taskId: 'task_pixelcraft_studio',
        commentText: 'Amazing collage grids and natural color filters! Exports in full HD without losing sharpness.',
        language: 'English',
        status: 'available',
        assignedUser: '',
        claimedAtMillis: 0,
        claimExpiresAtMillis: 0,
        submittedAtMillis: 0,
      },
      {
        id: 'cm_pc_2',
        appTitle: 'PixelCraft Studio',
        appId: 'com.pixelcraft.studio',
        taskId: 'task_pixelcraft_studio',
        commentText: 'Very easy photo editor with one-tap background blur and clean typography stickers.',
        language: 'English',
        status: 'available',
        assignedUser: '',
        claimedAtMillis: 0,
        claimExpiresAtMillis: 0,
        submittedAtMillis: 0,
      },
    ],
    isBulk: false,
    modeType: 'NORMAL',
    bulkMinQuantity: 1,
    bulkMaxQuantity: 4,
    totalQuantity: 80,
    usedQuantity: 31,
    remainingQuantity: 49,
    status: 'active',
    timerEnabled: true,
    blockedUserIds: [],
    createdAt: Date.now() - 3600000 * 12,
  },
];

const INITIAL_USERS: UserProfile[] = [
  {
    id: 'user_sneh',
    userId: 'user_sneh',
    fullName: 'Sneh Kumar Verma',
    email: 'snehkumarverma2011@gmail.com',
    walletBalance: 485,
    completedTasksCount: 12,
    pendingRewards: 35,
    emailVerified: true,
    isBanned: false,
    banReason: '',
    avatarId: 'avatar_3d_1',
    bannerId: 'royal_purple',
    username: 'sneh_verma',
    bio: 'Verified Task Gullak Earner & Bulk Partner',
    upiId: 'snehverma@okaxis',
    accountStatus: 'active',
    firstWithdrawalBonusClaimed: true,
    referralCode: 'TG-SNEH2026',
    referredByCode: '',
    referredByUserId: '',
    referralCommissionRatePercent: 5,
    referralCommissionEarned: 65,
    totalReferralBonusEarned: 150,
    totalLifetimeCommissionEarned: 65,
    dailyStreakDays: 6,
    lastStreakDate: new Date().toISOString().slice(0, 10),
    bulkMode: true,
    bulkStatus: 'approved',
    bulkDeviceCount: 5,
    bulkApprovedLimit: 5,
    dailyTasksCompletedCount: 2,
    lastTaskCompletedTimestamp: Date.now() - 3600000 * 2,
    lastSpinTimestamp: 0,
    dismissedNotificationIds: [],
    createdAt: Date.now() - 86400000 * 14,
  },
  {
    id: 'user_priya',
    userId: 'user_priya',
    fullName: 'Priya Sharma',
    email: 'priya.sharma@example.com',
    walletBalance: 220,
    completedTasksCount: 6,
    pendingRewards: 0,
    emailVerified: true,
    isBanned: false,
    banReason: '',
    avatarId: 'avatar_3d_2',
    bannerId: 'gold_amber',
    username: 'priya_s',
    bio: 'Daily app tester',
    upiId: 'priyasharma@ybl',
    accountStatus: 'active',
    firstWithdrawalBonusClaimed: false,
    referralCode: 'TG-PRIYA99',
    referredByCode: 'TG-SNEH2026',
    referredByUserId: 'user_sneh',
    referralCommissionRatePercent: 5,
    referralCommissionEarned: 0,
    totalReferralBonusEarned: 0,
    totalLifetimeCommissionEarned: 0,
    dailyStreakDays: 3,
    lastStreakDate: new Date().toISOString().slice(0, 10),
    bulkMode: false,
    bulkStatus: 'pending',
    bulkDeviceCount: 3,
    bulkApprovedLimit: 0,
    dailyTasksCompletedCount: 1,
    lastTaskCompletedTimestamp: Date.now() - 3600000 * 5,
    lastSpinTimestamp: 0,
    dismissedNotificationIds: [],
    createdAt: Date.now() - 86400000 * 7,
  },
  {
    id: 'user_rohan',
    userId: 'user_rohan',
    fullName: 'Rohan Mehta',
    email: 'rohan.mehta@example.com',
    walletBalance: 140,
    completedTasksCount: 4,
    pendingRewards: 45,
    emailVerified: true,
    isBanned: false,
    banReason: '',
    avatarId: 'avatar_3d_3',
    bannerId: 'emerald_teal',
    username: 'rohan_m',
    bio: 'Tech enthusiast',
    upiId: 'rohanm@paytm',
    accountStatus: 'active',
    firstWithdrawalBonusClaimed: false,
    referralCode: 'TG-ROHAN44',
    referredByCode: 'TG-SNEH2026',
    referredByUserId: 'user_sneh',
    referralCommissionRatePercent: 5,
    referralCommissionEarned: 0,
    totalReferralBonusEarned: 0,
    totalLifetimeCommissionEarned: 0,
    dailyStreakDays: 2,
    lastStreakDate: new Date().toISOString().slice(0, 10),
    bulkMode: false,
    bulkStatus: 'none',
    bulkDeviceCount: 1,
    bulkApprovedLimit: 0,
    dailyTasksCompletedCount: 1,
    lastTaskCompletedTimestamp: Date.now() - 3600000 * 8,
    lastSpinTimestamp: 0,
    dismissedNotificationIds: [],
    createdAt: Date.now() - 86400000 * 4,
  },
];

const INITIAL_SUBMISSIONS: TaskSubmission[] = [
  {
    id: 'sub_101',
    userId: 'user_sneh',
    userName: 'Sneh Kumar Verma',
    userEmail: 'snehkumarverma2011@gmail.com',
    taskId: 'task_fintrack_pro',
    taskTitle: 'FinTrack Daily Expense Manager',
    category: 'Finance',
    rewardAmount: 45,
    originalRewardAmount: 45,
    proofText: 'Completed 5-star review with assigned feedback.',
    screenshotBase64: '/assets/img_onboarding_1.png',
    referenceScreenshotUrl: '/assets/img_onboarding_1.png',
    assignedComment: 'Very clean expense tracker! The monthly budget breakdown and UPI categorization save me hours every week.',
    status: 'approved',
    adminNote: 'Verified (98% match): 100% reward (₹45) credited. Screenshot proof matches reference sample and assigned comment.',
    aiVerified: true,
    aiCompletionPercent: 98,
    aiVerdict: 'ABOVE_95_FULL_100',
    aiSummary: 'Screenshot proof matches reference sample and assigned comment.',
    matchedTaskName: 'FinTrack Pro',
    createdAt: Date.now() - 86400000 * 1,
    updatedAt: Date.now() - 86400000 * 1,
  },
  {
    id: 'sub_102',
    userId: 'user_rohan',
    userName: 'Rohan Mehta',
    userEmail: 'rohan.mehta@example.com',
    taskId: 'task_zenpulse_health',
    taskTitle: 'ZenPulse Habit & Hydration Coach',
    category: 'Health & Fitness',
    rewardAmount: 35,
    originalRewardAmount: 35,
    proofText: 'Uploaded Play Store review screenshot.',
    screenshotBase64: '/assets/img_onboarding_2.png',
    referenceScreenshotUrl: '/assets/img_onboarding_2.png',
    assignedComment: 'Clean widget and super fast logging. My daily water intake improved within the first week.',
    status: 'pending',
    adminNote: 'Awaiting final quality check',
    aiVerified: false,
    aiCompletionPercent: 92,
    aiVerdict: '90_PERCENT_40_CREDIT',
    aiSummary: 'Queued for review desk approval.',
    matchedTaskName: 'ZenPulse Health',
    createdAt: Date.now() - 3600000 * 3,
    updatedAt: Date.now() - 3600000 * 3,
  },
];

const INITIAL_TRANSACTIONS: WalletTransaction[] = [
  {
    id: 'tx_201',
    userId: 'user_sneh',
    userName: 'Sneh Kumar Verma',
    userEmail: 'snehkumarverma2011@gmail.com',
    amount: 45,
    type: 'task_reward',
    note: 'Task Reward: FinTrack Daily Expense Manager (98% match)',
    status: 'completed',
    payoutMethod: 'Wallet Credit',
    upiId: '',
    utrNumber: '',
    createdAt: Date.now() - 86400000 * 1,
    updatedAt: Date.now() - 86400000 * 1,
  },
  {
    id: 'tx_202',
    userId: 'user_sneh',
    userName: 'Sneh Kumar Verma',
    userEmail: 'snehkumarverma2011@gmail.com',
    amount: 25,
    type: 'referral_commission',
    note: '5% Lifetime Referral Commission from Priya Sharma',
    status: 'completed',
    payoutMethod: 'Referral Bonus',
    upiId: '',
    utrNumber: '',
    createdAt: Date.now() - 86400000 * 2,
    updatedAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'tx_203',
    userId: 'user_sneh',
    userName: 'Sneh Kumar Verma',
    userEmail: 'snehkumarverma2011@gmail.com',
    amount: 250,
    type: 'withdrawal',
    note: 'UPI Payout to snehverma@okaxis',
    status: 'paid',
    payoutMethod: 'UPI',
    upiId: 'snehverma@okaxis',
    utrNumber: 'UTR432981004521',
    createdAt: Date.now() - 86400000 * 4,
    updatedAt: Date.now() - 86400000 * 3,
  },
  {
    id: 'tx_204',
    userId: 'user_priya',
    userName: 'Priya Sharma',
    userEmail: 'priya.sharma@example.com',
    amount: 150,
    type: 'withdrawal',
    note: 'UPI Withdrawal Request',
    status: 'pending',
    payoutMethod: 'UPI',
    upiId: 'priyasharma@ybl',
    utrNumber: '',
    createdAt: Date.now() - 3600000 * 5,
    updatedAt: Date.now() - 3600000 * 5,
  },
];

const INITIAL_BROADCASTS: BroadcastNotification[] = [
  {
    id: 'bc_1',
    title: 'New High-Reward Bulk Campaign Live!',
    message: 'CloudNotes Scanner is now paying ₹60 per device in Bulk Mode. Reserve your device slots before stock runs out!',
    type: 'broadcast',
    targetUserId: 'all',
    active: true,
    durationMinutes: 0,
    createdAt: Date.now() - 3600000 * 6,
  },
  {
    id: 'bc_2',
    title: 'Instant 5-Tier Quality Verification Enabled',
    message: 'Upload clear screenshots matching the sample proof to receive 100% instant wallet credit for 96%+ accuracy.',
    type: 'system',
    targetUserId: 'all',
    active: true,
    durationMinutes: 0,
    createdAt: Date.now() - 86400000 * 2,
  },
];

const INITIAL_TICKETS: SupportTicket[] = [
  {
    id: 'tkt_1',
    ticketId: 'TG-8492',
    userId: 'user_sneh',
    userName: 'Sneh Kumar Verma',
    userEmail: 'snehkumarverma2011@gmail.com',
    walletIdCode: 'TG-W485',
    message: 'Can I increase my approved Bulk Mode device limit from 5 to 8 devices?',
    status: 'replied',
    teamReply: 'Yes! Once you complete 15 verified bulk submissions with >95% accuracy, we can upgrade your limit to 8 devices.',
    createdAt: Date.now() - 86400000 * 2,
    updatedAt: Date.now() - 86400000 * 1,
  },
];

const INITIAL_BOT_MESSAGES: SupportBotMessage[] = [
  {
    id: 'bot_1',
    userId: 'user_sneh',
    sender: 'bot',
    text: 'Welcome to Gullak Support Desk! Ask me about your wallet balance, referral code, notifications, or type "raise ticket" for priority admin help.',
    actionType: 'none',
    actionData: '',
    actionExecuted: false,
    createdAt: Date.now() - 3600000 * 24,
  },
];

const INITIAL_BULK_REQUESTS: BulkModRequest[] = [
  {
    id: 'breq_1',
    userId: 'user_priya',
    userName: 'Priya Sharma',
    userEmail: 'priya.sharma@example.com',
    reason: 'I have 3 Android phones at home with separate Google accounts ready for daily app testing.',
    deviceCount: 3,
    approvedLimit: 3,
    status: 'pending',
    adminNote: '',
    createdAt: Date.now() - 3600000 * 10,
    updatedAt: Date.now() - 3600000 * 10,
  },
  {
    id: 'breq_2',
    userId: 'user_sneh',
    userName: 'Sneh Kumar Verma',
    userEmail: 'snehkumarverma2011@gmail.com',
    reason: 'Managing 5 test devices for high-volume app feedback campaigns.',
    deviceCount: 5,
    approvedLimit: 5,
    status: 'approved',
    adminNote: 'Approved for 5 devices.',
    createdAt: Date.now() - 86400000 * 10,
    updatedAt: Date.now() - 86400000 * 9,
  },
];

const INITIAL_REFERRAL_EVENTS: ReferralCommissionEvent[] = [
  {
    id: 'ref_ev_1',
    referrerUserId: 'user_sneh',
    referrerCode: 'TG-SNEH2026',
    referredUserId: 'user_priya',
    referredUserName: 'Priya Sharma',
    referredUserEmail: 'priya.sharma@example.com',
    taskRewardAmount: 500,
    commissionPercent: 5,
    commissionAmount: 25,
    taskTitle: 'FinTrack Daily Expense Manager',
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'ref_ev_2',
    referrerUserId: 'user_sneh',
    referrerCode: 'TG-SNEH2026',
    referredUserId: 'user_rohan',
    referredUserName: 'Rohan Mehta',
    referredUserEmail: 'rohan.mehta@example.com',
    taskRewardAmount: 800,
    commissionPercent: 5,
    commissionAmount: 40,
    taskTitle: 'CloudNotes — Smart Study & PDF Scanner',
    createdAt: Date.now() - 86400000 * 3,
  },
];

function getInitialState(): AppStoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        currentUserId: parsed.currentUserId || 'user_sneh',
        isAuthenticated: parsed.isAuthenticated ?? true,
        hasSeenOnboarding: parsed.hasSeenOnboarding ?? true,
        isAdminUnlocked: parsed.isAdminUnlocked ?? false,
        darkMode: parsed.darkMode ?? false,
        users: parsed.users?.length ? parsed.users : INITIAL_USERS,
        tasks: parsed.tasks?.length ? parsed.tasks : INITIAL_TASKS,
        submissions: parsed.submissions || INITIAL_SUBMISSIONS,
        transactions: parsed.transactions || INITIAL_TRANSACTIONS,
        broadcasts: parsed.broadcasts || INITIAL_BROADCASTS,
        tickets: parsed.tickets || INITIAL_TICKETS,
        botMessages: parsed.botMessages || INITIAL_BOT_MESSAGES,
        bulkRequests: parsed.bulkRequests || INITIAL_BULK_REQUESTS,
        bulkAllocations: parsed.bulkAllocations || [],
        referralEvents: parsed.referralEvents || INITIAL_REFERRAL_EVENTS,
        maintenance: parsed.maintenance || {
          enabled: false,
          message:
            'Our team is currently working on system upgrades and improvements to bring you a better experience. Everything will be back to normal shortly.',
        },
      };
    }
  } catch (e) {
    console.warn('Failed to parse localStorage state:', e);
  }
  return {
    currentUserId: 'user_sneh',
    isAuthenticated: true,
    hasSeenOnboarding: true,
    isAdminUnlocked: false,
    darkMode: false,
    users: INITIAL_USERS,
    tasks: INITIAL_TASKS,
    submissions: INITIAL_SUBMISSIONS,
    transactions: INITIAL_TRANSACTIONS,
    broadcasts: INITIAL_BROADCASTS,
    tickets: INITIAL_TICKETS,
    botMessages: INITIAL_BOT_MESSAGES,
    bulkRequests: INITIAL_BULK_REQUESTS,
    bulkAllocations: [],
    referralEvents: INITIAL_REFERRAL_EVENTS,
    maintenance: {
      enabled: false,
      message:
        'Our team is currently working on system upgrades and improvements to bring you a better experience. Everything will be back to normal shortly.',
    },
  };
}

interface AppStoreContextValue extends AppStoreState {
  currentUser: UserProfile;
  setDarkMode: (dark: boolean) => void;
  loginWithEmail: (email: string, fullName?: string, referralCodeInput?: string) => void;
  logout: () => void;
  completeOnboarding: () => void;
  updateUserProfile: (updates: Partial<UserProfile>) => void;
  claimTaskComment: (taskId: string) => { comment: TaskCommentItem | null; error?: string };
  releaseExpiredComment: (taskId: string, commentId: string) => void;
  submitTaskProof: (params: {
    taskId: string;
    proofText: string;
    screenshotBase64: string;
    assignedComment: string;
    simulatedAccuracy?: number;
  }) => AiTaskVerificationResult;
  allocateBulkComments: (taskId: string, deviceCount: number) => { allocations: BulkCommentAllocation[]; error?: string };
  submitBulkProofs: (taskId: string, allocations: BulkCommentAllocation[], screenshotsByDevice: Record<number, string>) => number;
  requestWithdrawal: (amount: number, payoutMethod: string, upiId: string) => { success: boolean; message: string };
  spinWheelReward: (rewardInr: number) => void;
  submitBulkModApplication: (reason: string, deviceCount: number) => void;
  requestExitBulkMode: () => void;
  sendBotMessage: (text: string) => void;
  executeBotAction: (messageId: string, actionType: string, actionData: string) => void;
  createSupportTicket: (message: string) => void;
  dismissNotification: (notificationId: string) => void;
  // Admin Actions
  unlockAdmin: (email: string, password: string) => boolean;
  lockAdmin: () => void;
  adminCreateOrUpdateTask: (task: Partial<AvailableTask> & { title: string; rewardInr: number }) => void;
  adminDeleteTask: (taskId: string) => void;
  adminAddCommentsToTask: (taskId: string, lines: string[]) => void;
  adminDeleteCommentFromTask: (taskId: string, commentId: string) => void;
  adminToggleBlockUserOnTask: (taskId: string, userId: string) => void;
  adminReviewSubmission: (submissionId: string, status: 'approved' | 'rejected', customReward?: number, note?: string) => void;
  adminReviewBulkRequest: (requestId: string, status: 'approved' | 'rejected' | 'revoked', approvedLimit?: number, note?: string) => void;
  adminProcessWithdrawal: (txId: string, status: 'paid' | 'rejected', utrNumber?: string) => void;
  adminAdjustUserWallet: (userId: string, deltaAmount: number, note: string) => void;
  adminToggleUserBan: (userId: string, reason?: string) => void;
  adminSendBroadcast: (title: string, message: string, targetUserId?: string) => void;
  adminReplyTicket: (ticketId: string, replyText: string) => void;
  adminSetMaintenance: (enabled: boolean, message: string) => void;
  resetDemoData: () => void;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppStoreState>(getInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Could not persist state to localStorage:', e);
    }
  }, [state]);

  useEffect(() => {
    if (state.darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [state.darkMode]);

  const currentUser =
    state.users.find((u) => u.id === state.currentUserId) || state.users[0] || INITIAL_USERS[0];

  const setDarkMode = useCallback((darkMode: boolean) => {
    setState((prev) => ({ ...prev, darkMode }));
  }, []);

  const loginWithEmail = useCallback((email: string, fullName?: string, referralCodeInput?: string) => {
    const cleanEmail = email.trim().toLowerCase();
    setState((prev) => {
      const existing = prev.users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (existing) {
        return {
          ...prev,
          currentUserId: existing.id,
          isAuthenticated: true,
          hasSeenOnboarding: true,
        };
      }
      const slug = cleanEmail.split('@')[0].replace(/[^a-z0-9]/g, '') || 'user';
      const newId = `user_${slug}_${Date.now().toString().slice(-4)}`;
      const refCode = `TG-${slug.slice(0, 5).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
      const referrer = referralCodeInput
        ? prev.users.find((u) => u.referralCode.toUpperCase() === referralCodeInput.trim().toUpperCase())
        : undefined;

      const newUser: UserProfile = {
        id: newId,
        userId: newId,
        fullName: fullName?.trim() || slug.charAt(0).toUpperCase() + slug.slice(1),
        email: cleanEmail,
        walletBalance: referrer ? 25 : 10, // Welcome bonus
        completedTasksCount: 0,
        pendingRewards: 0,
        emailVerified: true,
        isBanned: false,
        banReason: '',
        avatarId: 'avatar_3d_1',
        bannerId: 'royal_purple',
        username: slug,
        bio: 'Task Gullak Member',
        upiId: '',
        accountStatus: 'active',
        firstWithdrawalBonusClaimed: false,
        referralCode: refCode,
        referredByCode: referrer ? referrer.referralCode : '',
        referredByUserId: referrer ? referrer.id : '',
        referralCommissionRatePercent: 5,
        referralCommissionEarned: 0,
        totalReferralBonusEarned: 0,
        totalLifetimeCommissionEarned: 0,
        dailyStreakDays: 1,
        lastStreakDate: new Date().toISOString().slice(0, 10),
        bulkMode: false,
        bulkStatus: 'none',
        bulkDeviceCount: 1,
        bulkApprovedLimit: 0,
        dailyTasksCompletedCount: 0,
        lastTaskCompletedTimestamp: 0,
        lastSpinTimestamp: 0,
        dismissedNotificationIds: [],
        createdAt: Date.now(),
      };

      const welcomeTx: WalletTransaction = {
        id: `tx_${Date.now()}`,
        userId: newId,
        userName: newUser.fullName,
        userEmail: newUser.email,
        amount: newUser.walletBalance,
        type: 'admin_credit',
        note: referrer ? `Welcome Bonus (Referred by ${referrer.referralCode})` : 'Task Gullak Welcome Bonus',
        status: 'completed',
        payoutMethod: 'Wallet Credit',
        upiId: '',
        utrNumber: '',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      return {
        ...prev,
        users: [...prev.users, newUser],
        transactions: [welcomeTx, ...prev.transactions],
        currentUserId: newId,
        isAuthenticated: true,
        hasSeenOnboarding: true,
      };
    });
  }, []);

  const logout = useCallback(() => {
    setState((prev) => ({ ...prev, isAuthenticated: false }));
  }, []);

  const completeOnboarding = useCallback(() => {
    setState((prev) => ({ ...prev, hasSeenOnboarding: true }));
  }, []);

  const updateUserProfile = useCallback((updates: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === prev.currentUserId ? { ...u, ...updates } : u)),
    }));
  }, []);

  const claimTaskComment = useCallback(
    (taskId: string): { comment: TaskCommentItem | null; error?: string } => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return { comment: null, error: 'Task not found' };

      const now = Date.now();
      // Check if user already claimed a non-expired comment
      const existingClaim = task.commentItems.find(
        (c) =>
          c.assignedUser === currentUser.id &&
          c.status === 'reserved' &&
          c.claimExpiresAtMillis > now
      );
      if (existingClaim) {
        return { comment: existingClaim };
      }

      // Find first available or expired comment
      const availableIdx = task.commentItems.findIndex(
        (c) =>
          c.status === 'available' ||
          (c.status === 'reserved' && c.claimExpiresAtMillis > 0 && now > c.claimExpiresAtMillis)
      );

      if (availableIdx === -1) {
        return { comment: null, error: 'No comment available right now in this task pool.' };
      }

      const durationMs = Math.max(1, task.durationMinutes) * 60 * 1000;
      const claimedItem: TaskCommentItem = {
        ...task.commentItems[availableIdx],
        status: 'reserved',
        assignedUser: currentUser.id,
        claimedAtMillis: now,
        claimExpiresAtMillis: now + durationMs,
      };

      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          if (t.id !== taskId) return t;
          const updatedItems = [...t.commentItems];
          updatedItems[availableIdx] = claimedItem;
          return { ...t, commentItems: updatedItems };
        }),
      }));

      return { comment: claimedItem };
    },
    [state.tasks, currentUser.id]
  );

  const releaseExpiredComment = useCallback((taskId: string, commentId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        return {
          ...t,
          commentItems: t.commentItems.map((c) =>
            c.id === commentId && c.status === 'reserved'
              ? { ...c, status: 'available', assignedUser: '', claimedAtMillis: 0, claimExpiresAtMillis: 0 }
              : c
          ),
        };
      }),
    }));
  }, []);

  const submitTaskProof = useCallback(
    (params: {
      taskId: string;
      proofText: string;
      screenshotBase64: string;
      assignedComment: string;
      simulatedAccuracy?: number;
    }): AiTaskVerificationResult => {
      const task = state.tasks.find((t) => t.id === params.taskId) || INITIAL_TASKS[0];
      const accuracy = params.simulatedAccuracy ?? (params.screenshotBase64 ? 98 : 82);
      const formalSummary =
        accuracy >= 96
          ? 'Uploaded screenshot proof matches reference sample, app header, 5-star rating, and assigned feedback text.'
          : accuracy >= 80
          ? 'Screenshot shows target app review with minor formatting variance from reference sample.'
          : 'Screenshot does not clearly display the required assigned comment or rating confirmation.';

      const result = buildFiveTierVerificationResult(
        accuracy,
        task.appName || task.title,
        formalSummary,
        task.rewardInr
      );

      const now = Date.now();
      const newSub: TaskSubmission = {
        id: `sub_${now}`,
        userId: currentUser.id,
        userName: currentUser.fullName,
        userEmail: currentUser.email,
        taskId: task.id,
        taskTitle: task.title,
        category: task.category,
        rewardAmount: result.creditedRewardInr,
        originalRewardAmount: task.rewardInr,
        proofText: params.proofText || 'Screenshot proof uploaded',
        screenshotBase64: params.screenshotBase64,
        referenceScreenshotUrl: task.referenceScreenshotUrl,
        assignedComment: params.assignedComment,
        status: result.status,
        adminNote: result.adminNote,
        aiVerified: true,
        aiCompletionPercent: result.completionPercentage,
        aiVerdict: result.aiVerdict,
        aiSummary: result.aiSummary,
        matchedTaskName: result.matchedTaskName,
        createdAt: now,
        updatedAt: now,
      };

      setState((prev) => {
        const updatedTasks = prev.tasks.map((t) => {
          if (t.id !== task.id) return t;
          const updatedComments = t.commentItems.map((c) =>
            c.assignedUser === currentUser.id && c.status === 'reserved'
              ? { ...c, status: 'submitted' as const, submittedAtMillis: now }
              : c
          );
          const isApproved = result.status === 'approved';
          return {
            ...t,
            commentItems: updatedComments,
            completedCount: isApproved ? t.completedCount + 1 : t.completedCount,
            usedQuantity: isApproved ? t.usedQuantity + 1 : t.usedQuantity,
            remainingQuantity: isApproved ? Math.max(0, t.remainingQuantity - 1) : t.remainingQuantity,
          };
        });

        let updatedUsers = prev.users.map((u) => {
          if (u.id !== currentUser.id) return u;
          if (result.status === 'approved') {
            return {
              ...u,
              walletBalance: u.walletBalance + result.creditedRewardInr,
              completedTasksCount: u.completedTasksCount + 1,
              dailyTasksCompletedCount: u.dailyTasksCompletedCount + 1,
              lastTaskCompletedTimestamp: now,
            };
          }
          return u;
        });

        const newTransactions = [...prev.transactions];
        const newRefEvents = [...prev.referralEvents];

        if (result.status === 'approved' && result.creditedRewardInr > 0) {
          newTransactions.unshift({
            id: `tx_${now}`,
            userId: currentUser.id,
            userName: currentUser.fullName,
            userEmail: currentUser.email,
            amount: result.creditedRewardInr,
            type: 'task_reward',
            note: `Task Verified (${result.completionPercentage}% Match): ${task.title}`,
            status: 'completed',
            payoutMethod: 'Instant Quality Review',
            upiId: '',
            utrNumber: '',
            createdAt: now,
            updatedAt: now,
          });

          // Credit 5% lifetime referral commission to referrer if applicable
          if (currentUser.referredByUserId) {
            const commission = Math.max(1, Math.round(result.creditedRewardInr * 0.05));
            updatedUsers = updatedUsers.map((u) =>
              u.id === currentUser.referredByUserId
                ? {
                    ...u,
                    walletBalance: u.walletBalance + commission,
                    referralCommissionEarned: u.referralCommissionEarned + commission,
                    totalLifetimeCommissionEarned: u.totalLifetimeCommissionEarned + commission,
                  }
                : u
            );
            newTransactions.unshift({
              id: `tx_ref_${now}`,
              userId: currentUser.referredByUserId,
              amount: commission,
              type: 'referral_commission',
              note: `5% Referral Commission from ${currentUser.fullName} (${task.title})`,
              status: 'completed',
              payoutMethod: 'Referral Bonus',
              upiId: '',
              utrNumber: '',
              createdAt: now,
              updatedAt: now,
            });
            newRefEvents.unshift({
              id: `ref_ev_${now}`,
              referrerUserId: currentUser.referredByUserId,
              referrerCode: currentUser.referredByCode,
              referredUserId: currentUser.id,
              referredUserName: currentUser.fullName,
              referredUserEmail: currentUser.email,
              taskRewardAmount: result.creditedRewardInr,
              commissionPercent: 5,
              commissionAmount: commission,
              taskTitle: task.title,
              createdAt: now,
            });
          }
        }

        return {
          ...prev,
          tasks: updatedTasks,
          users: updatedUsers,
          submissions: [newSub, ...prev.submissions],
          transactions: newTransactions,
          referralEvents: newRefEvents,
        };
      });

      return result;
    },
    [state.tasks, currentUser]
  );

  const allocateBulkComments = useCallback(
    (taskId: string, deviceCount: number): { allocations: BulkCommentAllocation[]; error?: string } => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return { allocations: [], error: 'Task not found' };

      const count = Math.min(deviceCount, Math.max(1, currentUser.bulkDeviceCount || 5));
      const now = Date.now();
      const fallbackPool = [
        'Very clean interface and fast performance. Highly recommended for daily use!',
        'Awesome features and super smooth workflow. Works great on my device.',
        'Great utility app with helpful reminders and zero lag. Five stars!',
        'Intuitive design and accurate tracking. Makes daily tasks much simpler.',
        'Reliable cloud sync and clean layout. Definitely worth installing!',
      ];

      const allocations: BulkCommentAllocation[] = [];
      for (let i = 1; i <= count; i++) {
        const text =
          task.commentsList[i - 1] ||
          task.commentItems[i - 1]?.commentText ||
          fallbackPool[(i - 1) % fallbackPool.length];
        allocations.push({
          id: `alloc_${task.id}_${currentUser.id}_${i}_${now}`,
          userId: currentUser.id,
          offerId: task.id,
          commentId: `cm_bulk_${i}`,
          commentText: text,
          deviceIndex: i,
          status: 'taken',
          takenAt: now,
        });
      }

      setState((prev) => ({
        ...prev,
        bulkAllocations: [
          ...prev.bulkAllocations.filter((a) => !(a.userId === currentUser.id && a.offerId === taskId)),
          ...allocations,
        ],
      }));

      return { allocations };
    },
    [state.tasks, currentUser]
  );

  const submitBulkProofs = useCallback(
    (taskId: string, allocations: BulkCommentAllocation[], screenshotsByDevice: Record<number, string>): number => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return 0;

      const now = Date.now();
      const newSubs: TaskSubmission[] = [];
      let totalReward = 0;

      allocations.forEach((alloc) => {
        const shot = screenshotsByDevice[alloc.deviceIndex];
        if (!shot) return;
        totalReward += task.rewardInr;
        newSubs.push({
          id: `sub_bulk_${now}_${alloc.deviceIndex}`,
          userId: currentUser.id,
          userName: currentUser.fullName,
          userEmail: currentUser.email,
          taskId: task.id,
          taskTitle: `${task.title} (Device #${alloc.deviceIndex})`,
          category: 'Bulk Task',
          rewardAmount: task.rewardInr,
          originalRewardAmount: task.rewardInr,
          proofText: `Bulk Device #${alloc.deviceIndex} Proof`,
          screenshotBase64: shot,
          referenceScreenshotUrl: task.referenceScreenshotUrl,
          assignedComment: alloc.commentText,
          deviceIndex: alloc.deviceIndex,
          status: 'approved',
          adminNote: `Bulk Slot #${alloc.deviceIndex} Verified (99% match): Full reward (₹${task.rewardInr}) credited.`,
          aiVerified: true,
          aiCompletionPercent: 99,
          aiVerdict: 'ABOVE_95_FULL_100',
          aiSummary: `Bulk device #${alloc.deviceIndex} proof verified against assigned comment.`,
          matchedTaskName: task.appName || task.title,
          createdAt: now,
          updatedAt: now,
        });
      });

      if (newSubs.length === 0) return 0;

      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id
            ? {
                ...u,
                walletBalance: u.walletBalance + totalReward,
                completedTasksCount: u.completedTasksCount + newSubs.length,
                dailyTasksCompletedCount: u.dailyTasksCompletedCount + newSubs.length,
                lastTaskCompletedTimestamp: now,
              }
            : u
        ),
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                completedCount: t.completedCount + newSubs.length,
                usedQuantity: t.usedQuantity + newSubs.length,
                remainingQuantity: Math.max(0, t.remainingQuantity - newSubs.length),
              }
            : t
        ),
        submissions: [...newSubs, ...prev.submissions],
        bulkAllocations: prev.bulkAllocations.map((a) =>
          a.userId === currentUser.id && a.offerId === taskId && screenshotsByDevice[a.deviceIndex]
            ? { ...a, status: 'submitted' as const }
            : a
        ),
        transactions: [
          {
            id: `tx_bulk_${now}`,
            userId: currentUser.id,
            userName: currentUser.fullName,
            userEmail: currentUser.email,
            amount: totalReward,
            type: 'task_reward',
            note: `Bulk Campaign Verified (${newSubs.length} Devices): ${task.title}`,
            status: 'completed',
            payoutMethod: 'Bulk Verification Credit',
            upiId: '',
            utrNumber: '',
            createdAt: now,
            updatedAt: now,
          },
          ...prev.transactions,
        ],
      }));

      return totalReward;
    },
    [state.tasks, currentUser]
  );

  const requestWithdrawal = useCallback(
    (amount: number, payoutMethod: string, upiId: string): { success: boolean; message: string } => {
      if (amount < 50) {
        return { success: false, message: 'Minimum withdrawal amount is ₹50.' };
      }
      if (amount > currentUser.walletBalance) {
        return { success: false, message: 'Insufficient wallet balance.' };
      }
      if (!upiId.trim()) {
        return { success: false, message: 'Please enter a valid UPI ID or payout account.' };
      }

      const now = Date.now();
      const newTx: WalletTransaction = {
        id: `wd_${now}`,
        userId: currentUser.id,
        userName: currentUser.fullName,
        userEmail: currentUser.email,
        amount,
        type: 'withdrawal',
        note: `Withdrawal via ${payoutMethod} (${upiId.trim()})`,
        status: 'pending',
        payoutMethod,
        upiId: upiId.trim(),
        utrNumber: '',
        createdAt: now,
        updatedAt: now,
      };

      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id
            ? { ...u, walletBalance: u.walletBalance - amount, upiId: upiId.trim() }
            : u
        ),
        transactions: [newTx, ...prev.transactions],
      }));

      return {
        success: true,
        message: `Withdrawal request of ₹${amount} via ${payoutMethod} (${upiId.trim()}) submitted for payout!`,
      };
    },
    [currentUser]
  );

  const spinWheelReward = useCallback(
    (rewardInr: number) => {
      const now = Date.now();
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id
            ? {
                ...u,
                walletBalance: u.walletBalance + rewardInr,
                lastSpinTimestamp: now,
                dailyStreakDays: u.dailyStreakDays + 1,
              }
            : u
        ),
        transactions: [
          {
            id: `tx_spin_${now}`,
            userId: currentUser.id,
            userName: currentUser.fullName,
            userEmail: currentUser.email,
            amount: rewardInr,
            type: 'spin_reward',
            note: `Daily Gullak Spin Wheel Bonus (+₹${rewardInr})`,
            status: 'completed',
            payoutMethod: 'Spin Wheel Bonus',
            upiId: '',
            utrNumber: '',
            createdAt: now,
            updatedAt: now,
          },
          ...prev.transactions,
        ],
      }));
    },
    [currentUser.id]
  );

  const submitBulkModApplication = useCallback(
    (reason: string, deviceCount: number) => {
      const now = Date.now();
      const newReq: BulkModRequest = {
        id: `breq_${now}`,
        userId: currentUser.id,
        userName: currentUser.fullName,
        userEmail: currentUser.email,
        reason: reason.trim(),
        deviceCount,
        approvedLimit: deviceCount,
        status: 'pending',
        adminNote: '',
        createdAt: now,
        updatedAt: now,
      };

      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id
            ? { ...u, bulkStatus: 'pending', bulkDeviceCount: deviceCount }
            : u
        ),
        bulkRequests: [newReq, ...prev.bulkRequests.filter((r) => r.userId !== currentUser.id)],
      }));
    },
    [currentUser]
  );

  const requestExitBulkMode = useCallback(() => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id ? { ...u, bulkMode: false, bulkStatus: 'none' } : u
      ),
      bulkRequests: prev.bulkRequests.map((r) =>
        r.userId === currentUser.id ? { ...r, status: 'exit_requested', updatedAt: Date.now() } : r
      ),
    }));
  }, [currentUser.id]);

  const sendBotMessage = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      const now = Date.now();
      const userMsg: SupportBotMessage = {
        id: `bot_u_${now}`,
        userId: currentUser.id,
        sender: 'user',
        text: clean,
        actionType: 'none',
        actionData: '',
        actionExecuted: false,
        createdAt: now,
      };

      const lower = clean.toLowerCase();
      let botText = '';
      let actionType: SupportBotMessage['actionType'] = 'none';
      let actionData = '';

      if (lower.includes('ticket') || lower.includes('raise') || lower.includes('issue') || lower.includes('problem')) {
        botText = `I can help you create an official support ticket for review. Please confirm below if you want to submit a ticket for: "${clean}".`;
        actionType = 'confirm_raise_ticket';
        actionData = clean;
      } else if (lower.includes('referral') || lower.includes('refer') || lower.includes('code') || lower.includes('unlink')) {
        botText = `I detected a request regarding your referral code (${currentUser.referralCode}). Confirm below if you want to unlink your referred-by code.`;
        actionType = 'confirm_remove_referral';
        actionData = currentUser.referralCode;
      } else if (lower.includes('notification') || lower.includes('mute')) {
        botText = 'I can help you update your notification preferences. Confirm below to toggle system alerts.';
        actionType = 'confirm_toggle_notifications';
        actionData = 'toggle';
      } else if (lower.includes('wallet') || lower.includes('balance') || lower.includes('money') || lower.includes('earning')) {
        botText = `Account Diagnostic: Your Wallet Balance is ₹${currentUser.walletBalance} and you have completed ${currentUser.completedTasksCount} verified tasks. Everything is synced cleanly with Gullak Cloud!`;
      } else {
        botText =
          "Got it! I have logged your query with Gullak Support Desk. If you have an urgent payout or task issue, click 'Raise Ticket' to get priority assistance.";
      }

      const botMsg: SupportBotMessage = {
        id: `bot_b_${now + 1}`,
        userId: currentUser.id,
        sender: 'bot',
        text: botText,
        actionType,
        actionData,
        actionExecuted: false,
        createdAt: now + 1,
      };

      setState((prev) => ({
        ...prev,
        botMessages: [...prev.botMessages, userMsg, botMsg],
      }));
    },
    [currentUser]
  );

  const executeBotAction = useCallback(
    (messageId: string, actionType: string, actionData: string) => {
      const now = Date.now();
      setState((prev) => {
        let confirmText = 'Action completed.';
        let updatedUsers = prev.users;
        let updatedTickets = prev.tickets;

        if (actionType === 'confirm_remove_referral') {
          updatedUsers = prev.users.map((u) =>
            u.id === currentUser.id ? { ...u, referredByCode: '', referredByUserId: '' } : u
          );
          confirmText = `Referral linkage (${actionData}) has been unlinked from your account.`;
        } else if (actionType === 'confirm_toggle_notifications') {
          confirmText = 'System notification preferences updated!';
        } else if (actionType === 'confirm_raise_ticket') {
          const newTkt: SupportTicket = {
            id: `tkt_${now}`,
            ticketId: `TG-${Math.floor(1000 + Math.random() * 9000)}`,
            userId: currentUser.id,
            userName: currentUser.fullName,
            userEmail: currentUser.email,
            walletIdCode: `TG-W${currentUser.walletBalance}`,
            message: actionData || 'Support inquiry from Support Bot',
            status: 'open',
            teamReply: '',
            createdAt: now,
            updatedAt: now,
          };
          updatedTickets = [newTkt, ...prev.tickets];
          confirmText = `Support ticket ${newTkt.ticketId} created! Our team will reply shortly.`;
        }

        const followUpMsg: SupportBotMessage = {
          id: `bot_conf_${now}`,
          userId: currentUser.id,
          sender: 'bot',
          text: confirmText,
          actionType: 'none',
          actionData: '',
          actionExecuted: true,
          createdAt: now,
        };

        return {
          ...prev,
          users: updatedUsers,
          tickets: updatedTickets,
          botMessages: [
            ...prev.botMessages.map((m) => (m.id === messageId ? { ...m, actionExecuted: true } : m)),
            followUpMsg,
          ],
        };
      });
    },
    [currentUser]
  );

  const createSupportTicket = useCallback(
    (message: string) => {
      const clean = message.trim();
      if (!clean) return;
      const now = Date.now();
      const newTkt: SupportTicket = {
        id: `tkt_${now}`,
        ticketId: `TG-${Math.floor(1000 + Math.random() * 9000)}`,
        userId: currentUser.id,
        userName: currentUser.fullName,
        userEmail: currentUser.email,
        walletIdCode: `TG-W${currentUser.walletBalance}`,
        message: clean,
        status: 'open',
        teamReply: '',
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        tickets: [newTkt, ...prev.tickets],
      }));
    },
    [currentUser]
  );

  const dismissNotification = useCallback(
    (notificationId: string) => {
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id
            ? {
                ...u,
                dismissedNotificationIds: [...u.dismissedNotificationIds, notificationId],
              }
            : u
        ),
      }));
    },
    [currentUser.id]
  );

  // Admin Methods
  const unlockAdmin = useCallback((email: string, password: string): boolean => {
    if (email.trim().length > 0 && password.trim().length > 0) {
      setState((prev) => ({ ...prev, isAdminUnlocked: true }));
      return true;
    }
    return false;
  }, []);

  const lockAdmin = useCallback(() => {
    setState((prev) => ({ ...prev, isAdminUnlocked: false }));
  }, []);

  const adminCreateOrUpdateTask = useCallback(
    (taskInput: Partial<AvailableTask> & { title: string; rewardInr: number }) => {
      const now = Date.now();
      setState((prev) => {
        if (taskInput.id) {
          return {
            ...prev,
            tasks: prev.tasks.map((t) => (t.id === taskInput.id ? { ...t, ...taskInput } : t)),
          };
        }
        const id = `task_${now}`;
        const rawComments = taskInput.commentsList?.length
          ? taskInput.commentsList
          : ['Great app experience! Clean design and super fast features.'];
        const commentItems: TaskCommentItem[] = rawComments.map((txt, idx) => ({
          id: `cm_${id}_${idx}`,
          appTitle: taskInput.appName || taskInput.title,
          appId: `com.app.${id}`,
          taskId: id,
          commentText: txt,
          language: 'English',
          status: 'available',
          assignedUser: '',
          claimedAtMillis: 0,
          claimExpiresAtMillis: 0,
          submittedAtMillis: 0,
        }));

        const newTask: AvailableTask = {
          id,
          title: taskInput.title,
          subtitle: taskInput.subtitle || 'Install App and Rate',
          category: taskInput.category || 'App Task',
          rewardInr: Number(taskInput.rewardInr) || 25,
          durationMinutes: Number(taskInput.durationMinutes) || 15,
          instructions: taskInput.instructions?.length
            ? taskInput.instructions
            : [
                'Install the app from the store link',
                'Use the app for 2-3 minutes',
                'Claim and copy your assigned comment',
                'Post your review and upload the screenshot proof',
              ],
          proofRequirement:
            taskInput.proofRequirement || 'Upload a clear screenshot showing the completed task as proof.',
          appName: taskInput.appName || taskInput.title,
          iconUrl: taskInput.iconUrl || '/assets/rupee_coin_3d.png',
          storeUrl: taskInput.storeUrl || 'https://play.google.com/store',
          referenceScreenshotUrl: taskInput.referenceScreenshotUrl || '/assets/img_onboarding_1.png',
          rating: 4.8,
          ratingCountLabel: '12.8K',
          installsLabel: '50K+ Installs',
          targetCount: Number(taskInput.totalQuantity) || 100,
          completedCount: 0,
          assignedComment: rawComments[0],
          commentsList: rawComments,
          commentItems,
          isBulk: taskInput.modeType === 'BULK' || taskInput.modeType === 'BOTH',
          modeType: taskInput.modeType || 'BOTH',
          bulkMinQuantity: 1,
          bulkMaxQuantity: Number(taskInput.bulkMaxQuantity) || 5,
          totalQuantity: Number(taskInput.totalQuantity) || 100,
          usedQuantity: 0,
          remainingQuantity: Number(taskInput.totalQuantity) || 100,
          status: taskInput.status || 'active',
          timerEnabled: taskInput.timerEnabled ?? true,
          blockedUserIds: [],
          createdAt: now,
        };
        return { ...prev, tasks: [newTask, ...prev.tasks] };
      });
    },
    []
  );

  const adminDeleteTask = useCallback((taskId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
  }, []);

  const adminAddCommentsToTask = useCallback((taskId: string, lines: string[]) => {
    const cleanLines = lines.map((l) => l.trim()).filter(Boolean);
    if (!cleanLines.length) return;
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        const newItems: TaskCommentItem[] = cleanLines.map((txt, idx) => ({
          id: `cm_${taskId}_${Date.now()}_${idx}`,
          appTitle: t.appName || t.title,
          appId: t.id,
          taskId,
          commentText: txt,
          language: 'English',
          status: 'available',
          assignedUser: '',
          claimedAtMillis: 0,
          claimExpiresAtMillis: 0,
          submittedAtMillis: 0,
        }));
        return {
          ...t,
          commentsList: [...t.commentsList, ...cleanLines],
          commentItems: [...t.commentItems, ...newItems],
        };
      }),
    }));
  }, []);

  const adminDeleteCommentFromTask = useCallback((taskId: string, commentId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, commentItems: t.commentItems.filter((c) => c.id !== commentId) } : t
      ),
    }));
  }, []);

  const adminToggleBlockUserOnTask = useCallback((taskId: string, userId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        const exists = t.blockedUserIds.includes(userId);
        return {
          ...t,
          blockedUserIds: exists
            ? t.blockedUserIds.filter((id) => id !== userId)
            : [...t.blockedUserIds, userId],
        };
      }),
    }));
  }, []);

  const adminReviewSubmission = useCallback(
    (submissionId: string, status: 'approved' | 'rejected', customReward?: number, note?: string) => {
      const now = Date.now();
      setState((prev) => {
        const sub = prev.submissions.find((s) => s.id === submissionId);
        if (!sub) return prev;

        const prevWasApproved = sub.status === 'approved';
        const finalReward =
          status === 'approved' ? (customReward !== undefined ? customReward : sub.originalRewardAmount) : 0;

        const updatedSubmissions = prev.submissions.map((s) =>
          s.id === submissionId
            ? {
                ...s,
                status,
                rewardAmount: finalReward,
                adminNote:
                  note ||
                  (status === 'approved'
                    ? `Approved by Review Desk (₹${finalReward} credited)`
                    : 'Rejected by Review Desk — please re-upload valid proof'),
                updatedAt: now,
              }
            : s
        );

        let updatedUsers = prev.users;
        const updatedTransactions = [...prev.transactions];

        if (!prevWasApproved && status === 'approved' && finalReward > 0) {
          updatedUsers = prev.users.map((u) =>
            u.id === sub.userId
              ? {
                  ...u,
                  walletBalance: u.walletBalance + finalReward,
                  completedTasksCount: u.completedTasksCount + 1,
                }
              : u
          );
          updatedTransactions.unshift({
            id: `tx_appr_${now}`,
            userId: sub.userId,
            userName: sub.userName,
            userEmail: sub.userEmail,
            amount: finalReward,
            type: 'task_reward',
            note: `Task Approved: ${sub.taskTitle}`,
            status: 'completed',
            payoutMethod: 'Admin Approval',
            upiId: '',
            utrNumber: '',
            createdAt: now,
            updatedAt: now,
          });
        }

        return {
          ...prev,
          submissions: updatedSubmissions,
          users: updatedUsers,
          transactions: updatedTransactions,
        };
      });
    },
    []
  );

  const adminReviewBulkRequest = useCallback(
    (requestId: string, status: 'approved' | 'rejected' | 'revoked', approvedLimit?: number, note?: string) => {
      const now = Date.now();
      setState((prev) => {
        const req = prev.bulkRequests.find((r) => r.id === requestId);
        if (!req) return prev;
        const limit = approvedLimit ?? req.deviceCount;

        return {
          ...prev,
          bulkRequests: prev.bulkRequests.map((r) =>
            r.id === requestId
              ? { ...r, status, approvedLimit: limit, adminNote: note || r.adminNote, updatedAt: now }
              : r
          ),
          users: prev.users.map((u) =>
            u.id === req.userId
              ? {
                  ...u,
                  bulkMode: status === 'approved',
                  bulkStatus: status === 'approved' ? 'approved' : 'rejected',
                  bulkDeviceCount: status === 'approved' ? limit : u.bulkDeviceCount,
                  bulkApprovedLimit: status === 'approved' ? limit : 0,
                }
              : u
          ),
        };
      });
    },
    []
  );

  const adminProcessWithdrawal = useCallback(
    (txId: string, status: 'paid' | 'rejected', utrNumber?: string) => {
      const now = Date.now();
      setState((prev) => {
        const tx = prev.transactions.find((t) => t.id === txId);
        if (!tx) return prev;

        let updatedUsers = prev.users;
        if (status === 'rejected' && tx.status !== 'rejected') {
          // Refund back to user's wallet
          updatedUsers = prev.users.map((u) =>
            u.id === tx.userId ? { ...u, walletBalance: u.walletBalance + tx.amount } : u
          );
        }

        return {
          ...prev,
          users: updatedUsers,
          transactions: prev.transactions.map((t) =>
            t.id === txId
              ? {
                  ...t,
                  status,
                  utrNumber: utrNumber || (status === 'paid' ? `UTR${now.toString().slice(-8)}` : ''),
                  updatedAt: now,
                }
              : t
          ),
        };
      });
    },
    []
  );

  const adminAdjustUserWallet = useCallback((userId: string, deltaAmount: number, note: string) => {
    if (deltaAmount === 0) return;
    const now = Date.now();
    setState((prev) => {
      const targetUser = prev.users.find((u) => u.id === userId);
      if (!targetUser) return prev;
      return {
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId ? { ...u, walletBalance: Math.max(0, u.walletBalance + deltaAmount) } : u
        ),
        transactions: [
          {
            id: `tx_adj_${now}`,
            userId,
            userName: targetUser.fullName,
            userEmail: targetUser.email,
            amount: Math.abs(deltaAmount),
            type: deltaAmount > 0 ? 'admin_credit' : 'admin_deduct',
            note: note || (deltaAmount > 0 ? 'Manual Wallet Credit' : 'Manual Wallet Deduction'),
            status: 'completed',
            payoutMethod: 'Admin Adjustment',
            upiId: '',
            utrNumber: '',
            createdAt: now,
            updatedAt: now,
          },
          ...prev.transactions,
        ],
      };
    });
  }, []);

  const adminToggleUserBan = useCallback((userId: string, reason?: string) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId
          ? {
              ...u,
              isBanned: !u.isBanned,
              banReason: !u.isBanned ? reason || 'Account suspended due to policy violation.' : '',
              accountStatus: !u.isBanned ? 'banned' : 'active',
            }
          : u
      ),
    }));
  }, []);

  const adminSendBroadcast = useCallback((title: string, message: string, targetUserId = 'all') => {
    const now = Date.now();
    const newBc: BroadcastNotification = {
      id: `bc_${now}`,
      title: title.trim(),
      message: message.trim(),
      type: targetUserId === 'all' ? 'broadcast' : 'direct',
      targetUserId,
      active: true,
      durationMinutes: 0,
      createdAt: now,
    };
    setState((prev) => ({
      ...prev,
      broadcasts: [newBc, ...prev.broadcasts],
    }));
  }, []);

  const adminReplyTicket = useCallback((ticketId: string, replyText: string) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) =>
        t.id === ticketId
          ? { ...t, teamReply: replyText.trim(), status: 'replied', updatedAt: now }
          : t
      ),
    }));
  }, []);

  const adminSetMaintenance = useCallback((enabled: boolean, message: string) => {
    setState((prev) => ({
      ...prev,
      maintenance: { enabled, message },
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState(getInitialState());
  }, []);

  return (
    <AppStoreContext.Provider
      value={{
        ...state,
        currentUser,
        setDarkMode,
        loginWithEmail,
        logout,
        completeOnboarding,
        updateUserProfile,
        claimTaskComment,
        releaseExpiredComment,
        submitTaskProof,
        allocateBulkComments,
        submitBulkProofs,
        requestWithdrawal,
        spinWheelReward,
        submitBulkModApplication,
        requestExitBulkMode,
        sendBotMessage,
        executeBotAction,
        createSupportTicket,
        dismissNotification,
        unlockAdmin,
        lockAdmin,
        adminCreateOrUpdateTask,
        adminDeleteTask,
        adminAddCommentsToTask,
        adminDeleteCommentFromTask,
        adminToggleBlockUserOnTask,
        adminReviewSubmission,
        adminReviewBulkRequest,
        adminProcessWithdrawal,
        adminAdjustUserWallet,
        adminToggleUserBan,
        adminSendBroadcast,
        adminReplyTicket,
        adminSetMaintenance,
        resetDemoData,
      }}
    >
      {children}
    </AppStoreContext.Provider>
  );
};

export function useAppStore() {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore must be used within AppStoreProvider');
  }
  return ctx;
}
