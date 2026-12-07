import React, { useState } from 'react';
import {
  LayoutDashboard,
  Briefcase,
  MessageSquarePlus,
  CheckSquare,
  Layers,
  Users,
  Wallet,
  Bell,
  Settings,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  Ban,
  Send,
  RefreshCw,
  AlertTriangle,
  ArrowLeft,
  ShieldAlert,
} from 'lucide-react';
import { useAppStore } from '../store/AppStoreContext';

type AdminSection =
  | 'overview'
  | 'tasks'
  | 'comments'
  | 'approvals'
  | 'bulk'
  | 'users'
  | 'withdrawals'
  | 'system';

export const AdminPanelView: React.FC<{
  onExitAdmin: () => void;
  onNotify: (msg: string) => void;
}> = ({ onExitAdmin, onNotify }) => {
  const {
    users,
    tasks,
    submissions,
    transactions,
    bulkRequests,
    tickets,
    broadcasts,
    maintenance,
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
  } = useAppStore();

  const [section, setSection] = useState<AdminSection>('overview');

  // Task creation state
  const [newTitle, setNewTitle] = useState('');
  const [newAppName, setNewAppName] = useState('');
  const [newCategory, setNewCategory] = useState('Finance');
  const [newReward, setNewReward] = useState(50);
  const [newDuration, setNewDuration] = useState(15);
  const [newQuantity, setNewQuantity] = useState(100);
  const [newModeType, setNewModeType] = useState<'NORMAL' | 'BULK' | 'BOTH'>('BOTH');
  const [newStoreUrl, setNewStoreUrl] = useState('https://play.google.com/store/apps/details?id=com.example.app');
  const [newCommentsBulk, setNewCommentsBulk] = useState(
    'Super clean interface and fast syncing across devices!\nBest app in this category, zero lag and helpful features.'
  );

  // Comment bank state
  const [selectedTaskIdForComments, setSelectedTaskIdForComments] = useState<string>(
    tasks[0]?.id || ''
  );
  const [bulkCommentLines, setBulkCommentLines] = useState('');

  // User wallet adjustment state
  const [walletDeltaByUser, setWalletDeltaByUser] = useState<Record<string, string>>({});

  // Withdrawal UTR state
  const [utrByTx, setUtrByTx] = useState<Record<string, string>>({});

  // Broadcast & Maintenance state
  const [bcTitle, setBcTitle] = useState('');
  const [bcMessage, setBcMessage] = useState('');
  const [bcTarget, setBcTarget] = useState('all');
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});
  const [maintMsg, setMaintMsg] = useState(maintenance.message);

  // Metrics
  const pendingSubmissions = submissions.filter((s) => s.status === 'pending');
  const pendingWithdrawals = transactions.filter((t) => t.type === 'withdrawal' && t.status === 'pending');
  const pendingBulkReqs = bulkRequests.filter((r) => r.status === 'pending');
  const openTickets = tickets.filter((t) => t.status === 'open');
  const totalWalletLiability = users.reduce((acc, u) => acc + u.walletBalance, 0);
  const totalCreditedRewards = transactions
    .filter((t) => t.type !== 'withdrawal' && t.type !== 'admin_deduct')
    .reduce((acc, t) => acc + t.amount, 0);

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const lines = newCommentsBulk
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    adminCreateOrUpdateTask({
      title: newTitle.trim(),
      appName: newAppName.trim() || newTitle.trim(),
      category: newCategory,
      rewardInr: Number(newReward) || 40,
      durationMinutes: Number(newDuration) || 15,
      totalQuantity: Number(newQuantity) || 100,
      modeType: newModeType,
      storeUrl: newStoreUrl.trim(),
      commentsList: lines,
    });
    setNewTitle('');
    setNewAppName('');
    onNotify(`Campaign "${newTitle.trim()}" published to live offers pool!`);
  };

  const handleAddComments = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTaskIdForComments || !bulkCommentLines.trim()) return;
    const lines = bulkCommentLines
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    adminAddCommentsToTask(selectedTaskIdForComments, lines);
    setBulkCommentLines('');
    onNotify(`Added ${lines.length} feedback comments to campaign pool!`);
  };

  const selectedCommentTask =
    tasks.find((t) => t.id === selectedTaskIdForComments) || tasks[0];

  const navItems: { id: AdminSection; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'tasks', label: 'Campaigns', icon: <Briefcase className="h-4 w-4" />, badge: tasks.length },
    { id: 'comments', label: 'Feedback Bank', icon: <MessageSquarePlus className="h-4 w-4" /> },
    {
      id: 'approvals',
      label: 'Approvals',
      icon: <CheckSquare className="h-4 w-4" />,
      badge: pendingSubmissions.length,
    },
    {
      id: 'bulk',
      label: 'Bulk Partners',
      icon: <Layers className="h-4 w-4" />,
      badge: pendingBulkReqs.length,
    },
    { id: 'users', label: 'Users & Wallet', icon: <Users className="h-4 w-4" />, badge: users.length },
    {
      id: 'withdrawals',
      label: 'Payouts',
      icon: <Wallet className="h-4 w-4" />,
      badge: pendingWithdrawals.length,
    },
    {
      id: 'system',
      label: 'Push & System',
      icon: <Settings className="h-4 w-4" />,
      badge: openTickets.length,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Admin Header Bar */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-indigo-600">
            <LayoutDashboard className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Task Gullak Operations & Review Console
              </h1>
              {maintenance.enabled && (
                <span className="rounded-md bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-600 uppercase dark:text-rose-400">
                  MAINTENANCE ACTIVE
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage app campaigns, feedback comment pools, 5-tier proof reviews, bulk partner limits, and UPI payouts
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              resetDemoData();
              onNotify('Reset store to fresh initial demo dataset!');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Reset Demo Data
          </button>
          <button
            onClick={onExitAdmin}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#6738DF] px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#5528C8]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Return to User App
          </button>
        </div>
      </div>

      {/* Admin Sub-Navigation Bar */}
      <div className="flex flex-wrap gap-2">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setSection(item.id)}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              section === item.id
                ? 'bg-slate-900 text-white shadow-xs dark:bg-indigo-600'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.badge !== undefined && item.badge > 0 && (
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-extrabold tabular-nums ${
                  section === item.id
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* SECTION 1: OVERVIEW */}
      {section === 'overview' && (
        <div className="space-y-6">
          {/* KPI Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <span className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                Registered Users & Balances
              </span>
              <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                {users.length} Users
              </p>
              <p className="mt-1 font-mono text-xs font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                ₹{totalWalletLiability} Total Active Wallet Balance
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <span className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                Live App Campaigns
              </span>
              <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                {tasks.filter((t) => t.status === 'active').length} Active
              </p>
              <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                {tasks.reduce((a, t) => a + t.commentItems.length, 0)} Feedback Prompts in Bank
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <span className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                Submissions & Bulk Queue
              </span>
              <p className="mt-2 font-mono text-2xl font-extrabold text-amber-600 tabular-nums dark:text-amber-400">
                {pendingSubmissions.length} Pending Proofs
              </p>
              <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                {pendingBulkReqs.length} Pending Bulk Partner Requests
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <span className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                Total Rewards Disbursed
              </span>
              <p className="mt-2 font-mono text-2xl font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
                ₹{totalCreditedRewards}
              </p>
              <p className="mt-1 font-mono text-xs text-amber-600 tabular-nums dark:text-amber-400">
                {pendingWithdrawals.length} UPI Withdrawals Awaiting UTR
              </p>
            </div>
          </div>

          {/* Activity Chart + Quick Access Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    7-Day Rewards & Submission Velocity
                  </h3>
                  <p className="text-xs text-slate-500">
                    Daily verified task payouts (INR) across Normal & Bulk campaigns
                  </p>
                </div>
                <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  +18.4% vs last week
                </span>
              </div>

              <div className="mt-6 grid grid-cols-7 items-end gap-3 pt-4">
                {[
                  { day: 'Mon', val: 320, pct: 45 },
                  { day: 'Tue', val: 480, pct: 68 },
                  { day: 'Wed', val: 410, pct: 58 },
                  { day: 'Thu', val: 590, pct: 82 },
                  { day: 'Fri', val: 520, pct: 74 },
                  { day: 'Sat', val: 680, pct: 95 },
                  { day: 'Today', val: totalCreditedRewards, pct: 100 },
                ].map((bar) => (
                  <div key={bar.day} className="flex flex-col items-center gap-2">
                    <span className="font-mono text-[10px] font-bold text-slate-600 tabular-nums dark:text-slate-300">
                      ₹{bar.val}
                    </span>
                    <div className="flex h-36 w-full items-end rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                      <div
                        className="w-full rounded-lg bg-gradient-to-t from-[#6738DF] to-indigo-400 transition-all"
                        style={{ height: `${bar.pct}%` }}
                      />
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-slate-500">
                      {bar.day}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Quick Operational Actions
              </h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  onClick={() => setSection('tasks')}
                  className="flex flex-col items-start rounded-2xl border border-slate-200 p-3.5 text-left transition hover:border-[#6738DF] hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                >
                  <span className="font-mono text-xs font-bold text-[#6738DF] dark:text-indigo-400">
                    + NEW CAMPAIGN
                  </span>
                  <span className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                    Publish App Task
                  </span>
                </button>
                <button
                  onClick={() => setSection('comments')}
                  className="flex flex-col items-start rounded-2xl border border-slate-200 p-3.5 text-left transition hover:border-[#6738DF] hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                >
                  <span className="font-mono text-xs font-bold text-[#6738DF] dark:text-indigo-400">
                    FEEDBACK POOL
                  </span>
                  <span className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                    Add Review Prompts
                  </span>
                </button>
                <button
                  onClick={() => setSection('approvals')}
                  className="flex flex-col items-start rounded-2xl border border-slate-200 p-3.5 text-left transition hover:border-[#6738DF] hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                >
                  <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-400">
                    {pendingSubmissions.length} PENDING
                  </span>
                  <span className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                    Review Task Proofs
                  </span>
                </button>
                <button
                  onClick={() => setSection('withdrawals')}
                  className="flex flex-col items-start rounded-2xl border border-slate-200 p-3.5 text-left transition hover:border-[#6738DF] hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                >
                  <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    {pendingWithdrawals.length} PAYOUTS
                  </span>
                  <span className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                    Disburse UPI UTRs
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: CAMPAIGN / TASK MANAGEMENT */}
      {section === 'tasks' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateTask}
            className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Create New App Feedback Campaign
            </h3>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Campaign Title
              </label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. QuickLedger UPI Expense Tracker"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-[#6738DF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  App Name
                </label>
                <input
                  type="text"
                  value={newAppName}
                  onChange={(e) => setNewAppName(e.target.value)}
                  placeholder="QuickLedger"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Category
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option>Finance</option>
                  <option>Productivity</option>
                  <option>Health & Fitness</option>
                  <option>Photography</option>
                  <option>Education</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Reward (₹)
                </label>
                <input
                  type="number"
                  min={1}
                  value={newReward}
                  onChange={(e) => setNewReward(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Timer (Min)
                </label>
                <input
                  type="number"
                  min={1}
                  value={newDuration}
                  onChange={(e) => setNewDuration(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Total Slots
                </label>
                <input
                  type="number"
                  min={1}
                  value={newQuantity}
                  onChange={(e) => setNewQuantity(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Campaign Mode Availability
              </label>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {(['NORMAL', 'BULK', 'BOTH'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setNewModeType(m)}
                    className={`rounded-xl border py-2 font-mono text-xs font-bold transition ${
                      newModeType === m
                        ? 'border-[#6738DF] bg-[#6738DF]/10 text-[#6738DF] dark:border-indigo-400 dark:text-indigo-300'
                        : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Store Listing URL
              </label>
              <input
                type="url"
                value={newStoreUrl}
                onChange={(e) => setNewStoreUrl(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Initial Feedback Comments Pool (One per line)
              </label>
              <textarea
                rows={3}
                value={newCommentsBulk}
                onChange={(e) => setNewCommentsBulk(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#6738DF] py-3 text-xs font-extrabold text-white shadow-md transition hover:bg-[#5528C8]"
            >
              <Plus className="h-4 w-4" /> Publish Campaign
            </button>
          </form>

          {/* Existing Campaigns List */}
          <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Active Campaigns ({tasks.length})
            </h3>
            <div className="space-y-3">
              {tasks.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 p-4 sm:flex-row sm:items-center dark:border-slate-800"
                >
                  <div className="flex items-center gap-3.5">
                    <img
                      src={t.iconUrl}
                      alt={t.title}
                      referrerPolicy="no-referrer"
                      className="h-11 w-11 rounded-xl bg-slate-100 p-1.5 object-contain dark:bg-slate-800"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-indigo-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#6738DF] dark:text-indigo-300">
                          {t.modeType}
                        </span>
                        <span className="font-mono text-xs font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
                          ₹{t.rewardInr}
                        </span>
                      </div>
                      <h4 className="mt-0.5 text-sm font-extrabold text-slate-900 dark:text-white">
                        {t.title}
                      </h4>
                      <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {t.commentItems.length} comments · {t.completedCount}/{t.totalQuantity} completed · {t.durationMinutes}m timer
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setSelectedTaskIdForComments(t.id);
                        setSection('comments');
                      }}
                      className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      Manage Comments
                    </button>
                    <button
                      onClick={() => {
                        adminDeleteTask(t.id);
                        onNotify(`Deleted campaign "${t.title}"`);
                      }}
                      className="rounded-xl bg-rose-500/10 p-2 text-rose-600 hover:bg-rose-500/20 dark:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: FEEDBACK COMMENT BANK & USER ACCESS CONTROL */}
      {section === 'comments' && selectedCommentTask && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Select Campaign to Manage
              </label>
              <select
                value={selectedCommentTask.id}
                onChange={(e) => setSelectedTaskIdForComments(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.commentItems.length} comments)
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={handleAddComments} className="space-y-3">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Bulk Add Feedback Prompts (One comment per line)
              </label>
              <textarea
                rows={4}
                required
                value={bulkCommentLines}
                onChange={(e) => setBulkCommentLines(e.target.value)}
                placeholder="Paste unique review comments here, one per line..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#6738DF] py-2.5 text-xs font-extrabold text-white transition hover:bg-[#5528C8]"
              >
                <Plus className="h-4 w-4" /> Add Prompts to Pool
              </button>
            </form>

            {/* Block/Unblock Specific Users on this Campaign */}
            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Per-Campaign User Access Guard
              </h4>
              <p className="text-[11px] text-slate-500">
                Restrict specific users from viewing or claiming comments on this campaign:
              </p>
              <div className="mt-2.5 space-y-2">
                {users.map((u) => {
                  const isBlocked = selectedCommentTask.blockedUserIds.includes(u.id);
                  return (
                    <div
                      key={u.id}
                      className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/60"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {u.fullName}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          adminToggleBlockUserOnTask(selectedCommentTask.id, u.id);
                          onNotify(
                            `${isBlocked ? 'Unblocked' : 'Restricted'} ${u.fullName} on ${selectedCommentTask.title}`
                          );
                        }}
                        className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold ${
                          isBlocked
                            ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {isBlocked ? 'Blocked (Click to Unblock)' : 'Allowed'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Feedback Pool Status for {selectedCommentTask.title}
            </h3>
            <div className="mt-4 space-y-2.5">
              {selectedCommentTask.commentItems.map((cm) => (
                <div
                  key={cm.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 p-3.5 text-xs dark:border-slate-800"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                          cm.status === 'available'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : cm.status === 'reserved'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                        }`}
                      >
                        {cm.status}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">ID: {cm.id}</span>
                      {cm.assignedUser && (
                        <span className="font-mono text-[11px] text-slate-500">
                          Assigned: {cm.assignedUser}
                        </span>
                      )}
                    </div>
                    <p className="text-slate-800 dark:text-slate-200">"{cm.commentText}"</p>
                  </div>
                  <button
                    onClick={() => {
                      adminDeleteCommentFromTask(selectedCommentTask.id, cm.id);
                      onNotify('Removed comment from pool');
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-slate-800"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: APPROVALS / SUBMISSION REVIEW DESK */}
      {section === 'approvals' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            Submission Verification & Review Desk ({submissions.length})
          </h3>
          <div className="mt-4 space-y-4">
            {submissions.map((sub) => (
              <div
                key={sub.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 p-4 lg:flex-row lg:items-center dark:border-slate-800"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        sub.status === 'approved'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : sub.status === 'pending'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {sub.status}
                    </span>
                    <span className="font-mono text-xs font-bold text-[#6738DF] dark:text-indigo-400">
                      {sub.aiCompletionPercent}% Match ({sub.aiVerdict})
                    </span>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      User: {sub.userName} ({sub.userEmail})
                    </span>
                  </div>
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {sub.taskTitle} — Credited: ₹{sub.rewardAmount} / Full: ₹{sub.originalRewardAmount}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    <strong>Comment:</strong> "{sub.assignedComment}"
                  </p>
                  <p className="text-xs text-slate-500">
                    <strong>Note:</strong> {sub.adminNote}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {sub.screenshotBase64 && (
                    <img
                      src={sub.screenshotBase64}
                      alt="Proof"
                      referrerPolicy="no-referrer"
                      className="h-14 w-14 rounded-xl border border-slate-200 object-contain p-1 dark:border-slate-700"
                    />
                  )}
                  <button
                    onClick={() => {
                      adminReviewSubmission(sub.id, 'approved', sub.originalRewardAmount);
                      onNotify(`Approved submission for ${sub.userName} (100% reward ₹${sub.originalRewardAmount})`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve 100% (₹{sub.originalRewardAmount})
                  </button>
                  <button
                    onClick={() => {
                      adminReviewSubmission(sub.id, 'rejected', 0, 'Rejected by Admin Review Desk');
                      onNotify(`Rejected submission ${sub.id}`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-500"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 5: BULK ACCESS REQUESTS */}
      {section === 'bulk' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            Multi-Device Bulk Mode Partner Applications ({bulkRequests.length})
          </h3>
          <div className="mt-4 space-y-4">
            {bulkRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 p-4 sm:flex-row sm:items-center dark:border-slate-800"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        req.status === 'approved'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : req.status === 'pending'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {req.status}
                    </span>
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {req.userName} ({req.userEmail})
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    <strong>Requested Fleet:</strong>{' '}
                    <span className="font-mono font-bold">{req.deviceCount} Devices</span> — "{req.reason}"
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      adminReviewBulkRequest(req.id, 'approved', req.deviceCount, 'Approved by Admin');
                      onNotify(`Approved Bulk Access for ${req.userName} (${req.deviceCount} devices)!`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve ({req.deviceCount} Devices)
                  </button>
                  <button
                    onClick={() => {
                      adminReviewBulkRequest(req.id, 'rejected', 0, 'Rejected');
                      onNotify(`Revoked/Rejected Bulk Access for ${req.userName}`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-500"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject / Revoke
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 6: USERS & WALLET MANAGEMENT */}
      {section === 'users' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            User Directory & Manual Wallet Adjustments ({users.length})
          </h3>
          <div className="mt-4 space-y-3">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 p-4 lg:flex-row lg:items-center dark:border-slate-800"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {u.fullName}
                    </h4>
                    <span className="font-mono text-xs text-slate-500">({u.email})</span>
                    {u.isBanned && (
                      <span className="rounded-md bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-600 uppercase">
                        BANNED
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-3 font-mono text-xs text-slate-500 tabular-nums">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      Balance: ₹{u.walletBalance}
                    </span>
                    <span>Tasks: {u.completedTasksCount}</span>
                    <span>Code: {u.referralCode}</span>
                    <span>Bulk: {u.bulkMode ? `Yes (${u.bulkDeviceCount} dev)` : u.bulkStatus}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    placeholder="Amount ₹"
                    value={walletDeltaByUser[u.id] || ''}
                    onChange={(e) =>
                      setWalletDeltaByUser((prev) => ({ ...prev, [u.id]: e.target.value }))
                    }
                    className="w-28 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <button
                    onClick={() => {
                      const amt = Number(walletDeltaByUser[u.id]) || 50;
                      adminAdjustUserWallet(u.id, Math.abs(amt), 'Admin Bonus Credit');
                      onNotify(`Credited +₹${Math.abs(amt)} to ${u.fullName}'s wallet`);
                    }}
                    className="rounded-xl bg-emerald-600 px-3 py-1.5 font-mono text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    + Credit
                  </button>
                  <button
                    onClick={() => {
                      const amt = Number(walletDeltaByUser[u.id]) || 25;
                      adminAdjustUserWallet(u.id, -Math.abs(amt), 'Admin Wallet Deduction');
                      onNotify(`Deducted -₹${Math.abs(amt)} from ${u.fullName}'s wallet`);
                    }}
                    className="rounded-xl bg-amber-600 px-3 py-1.5 font-mono text-xs font-bold text-white hover:bg-amber-500"
                  >
                    - Deduct
                  </button>
                  <button
                    onClick={() => {
                      adminToggleUserBan(u.id);
                      onNotify(`${u.isBanned ? 'Unbanned' : 'Banned'} user ${u.fullName}`);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                  >
                    <Ban className="h-3.5 w-3.5" /> {u.isBanned ? 'Unban' : 'Ban'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 7: WITHDRAWALS & UPI PAYOUT DISBURSEMENT */}
      {section === 'withdrawals' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            UPI Withdrawal & Payout Ledger
          </h3>
          <div className="mt-4 space-y-3">
            {transactions
              .filter((t) => t.type === 'withdrawal')
              .map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 p-4 lg:flex-row lg:items-center dark:border-slate-800"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                          tx.status === 'paid'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : tx.status === 'pending'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {tx.status}
                      </span>
                      <span className="font-mono text-base font-extrabold text-slate-900 tabular-nums dark:text-white">
                        ₹{tx.amount}
                      </span>
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        {tx.userName} ({tx.upiId})
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-xs text-slate-500">
                      Requested: {new Date(tx.createdAt).toLocaleString()}{' '}
                      {tx.utrNumber && `· UTR: ${tx.utrNumber}`}
                    </p>
                  </div>

                  {tx.status === 'pending' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Enter UTR Ref #"
                        value={utrByTx[tx.id] || ''}
                        onChange={(e) =>
                          setUtrByTx((prev) => ({ ...prev, [tx.id]: e.target.value }))
                        }
                        className="w-40 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                      <button
                        onClick={() => {
                          const utr = utrByTx[tx.id] || `UTR${Date.now().toString().slice(-8)}`;
                          adminProcessWithdrawal(tx.id, 'paid', utr);
                          onNotify(`Marked ₹${tx.amount} withdrawal as Paid (${utr})`);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark Paid
                      </button>
                      <button
                        onClick={() => {
                          adminProcessWithdrawal(tx.id, 'rejected');
                          onNotify(`Rejected withdrawal & refunded ₹${tx.amount} to user wallet`);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-500"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject & Refund
                      </button>
                    </div>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}

      {/* SECTION 8: PUSH NOTIFICATIONS, SUPPORT TICKETS & MAINTENANCE MODE */}
      {section === 'system' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Push Broadcasts + Maintenance Mode */}
          <div className="space-y-6 lg:col-span-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!bcTitle.trim() || !bcMessage.trim()) return;
                adminSendBroadcast(bcTitle, bcMessage, bcTarget);
                setBcTitle('');
                setBcMessage('');
                onNotify('Push notification dispatched to users!');
              }}
              className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#6738DF]" />
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Dispatch Push Notification
                </h3>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Target Audience
                </label>
                <select
                  value={bcTarget}
                  onChange={(e) => setBcTarget(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="all">All Task Gullak Users (Broadcast)</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      Direct: {u.fullName} ({u.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Notification Title
                </label>
                <input
                  type="text"
                  required
                  value={bcTitle}
                  onChange={(e) => setBcTitle(e.target.value)}
                  placeholder="e.g. Weekend Bonus Campaign Live!"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Message Body
                </label>
                <textarea
                  rows={3}
                  required
                  value={bcMessage}
                  onChange={(e) => setBcMessage(e.target.value)}
                  placeholder="Enter announcement details..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#6738DF] py-2.5 text-xs font-extrabold text-white hover:bg-[#5528C8]"
              >
                <Send className="h-3.5 w-3.5" /> Send Push Notification
              </button>
            </form>

            {/* Maintenance Mode Guard Control */}
            <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-amber-500" />
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    App Maintenance Mode
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !maintenance.enabled;
                    adminSetMaintenance(next, maintMsg);
                    onNotify(
                      next
                        ? 'Maintenance Mode ENABLED (User App shows maintenance guard)'
                        : 'Maintenance Mode DISABLED'
                    );
                  }}
                  className={`rounded-xl px-3.5 py-1.5 font-mono text-xs font-extrabold transition ${
                    maintenance.enabled
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {maintenance.enabled ? 'ENABLED (Click to Turn Off)' : 'OFF (Click to Enable)'}
                </button>
              </div>

              <textarea
                rows={3}
                value={maintMsg}
                onChange={(e) => {
                  setMaintMsg(e.target.value);
                  adminSetMaintenance(maintenance.enabled, e.target.value);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          {/* Support Tickets Helpdesk */}
          <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              User Support Tickets Helpdesk ({tickets.length})
            </h3>
            <div className="space-y-3">
              {tickets.map((tkt) => (
                <div
                  key={tkt.id}
                  className="space-y-2.5 rounded-2xl border border-slate-200 p-4 text-xs dark:border-slate-800"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-extrabold text-[#6738DF] dark:text-indigo-400">
                      {tkt.ticketId} · {tkt.userName} ({tkt.walletIdCode})
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        tkt.status === 'replied'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {tkt.status}
                    </span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-200">{tkt.message}</p>
                  {tkt.teamReply && (
                    <p className="rounded-xl bg-emerald-500/10 p-2.5 text-emerald-800 dark:text-emerald-300">
                      <strong>Current Reply:</strong> {tkt.teamReply}
                    </p>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Write official helpdesk reply..."
                      value={ticketReplies[tkt.id] || ''}
                      onChange={(e) =>
                        setTicketReplies((prev) => ({ ...prev, [tkt.id]: e.target.value }))
                      }
                      className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                    <button
                      onClick={() => {
                        const txt = ticketReplies[tkt.id];
                        if (!txt?.trim()) return;
                        adminReplyTicket(tkt.id, txt);
                        setTicketReplies((prev) => ({ ...prev, [tkt.id]: '' }));
                        onNotify(`Replied to ticket ${tkt.ticketId}`);
                      }}
                      className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white dark:bg-indigo-600"
                    >
                      Send Reply
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
