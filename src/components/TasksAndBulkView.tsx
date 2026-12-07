import React, { useState, useEffect } from 'react';
import {
  Search,
  Clock,
  Star,
  Copy,
  Check,
  Upload,
  Sparkles,
  Layers,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ShieldCheck,
  Flame,
  Smartphone,
  Plus,
  Minus,
  X,
  ArrowRight,
  Lock,
  RefreshCw,
} from 'lucide-react';
import { useAppStore } from '../store/AppStoreContext';
import {
  AvailableTask,
  TaskCommentItem,
  AiTaskVerificationResult,
  BulkCommentAllocation,
} from '../types/models';

export const TasksView: React.FC<{
  onOpenSpinWheel: () => void;
  onSwitchTab: (tab: 'offers' | 'bulk' | 'submissions' | 'wallet' | 'profile') => void;
  onNotify: (msg: string) => void;
}> = ({ onOpenSpinWheel, onSwitchTab, onNotify }) => {
  const { tasks, currentUser } = useAppStore();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [activeTask, setActiveTask] = useState<AvailableTask | null>(null);

  const visibleTasks = tasks.filter(
    (t) =>
      t.status === 'active' &&
      !t.blockedUserIds.includes(currentUser.id) &&
      (t.modeType === 'NORMAL' || t.modeType === 'BOTH')
  );

  const categories = ['All', ...Array.from(new Set(visibleTasks.map((t) => t.category)))];

  const filteredTasks = visibleTasks.filter((t) => {
    const matchesCat = selectedCategory === 'All' || t.category === selectedCategory;
    const matchesSearch =
      !search.trim() ||
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      t.appName.toLowerCase().includes(search.toLowerCase()) ||
      t.category.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const dailyQuotaMax = 5;
  const dailyDone = Math.min(dailyQuotaMax, currentUser.dailyTasksCompletedCount);
  const dailyPercent = Math.round((dailyDone / dailyQuotaMax) * 100);

  return (
    <div className="space-y-6">
      {/* Top Hero Banner + Daily Quota */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#6738DF] via-[#5328C4] to-[#3B1B99] p-6 text-white shadow-xl lg:col-span-8">
          <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-md bg-white/15 px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-amber-300 uppercase backdrop-blur-xs">
                <Flame className="h-3.5 w-3.5 text-amber-300" /> {currentUser.dailyStreakDays} Day Active Earner Streak
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Welcome back, {currentUser.fullName.split(' ')[0]}!
              </h1>
              <p className="max-w-xl text-sm text-indigo-100/90">
                Complete verified app testing & feedback campaigns. Claim a unique comment from the live pool, upload your proof screenshot, and get instant 5-tier wallet payouts.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  onClick={onOpenSpinWheel}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#FFB800] px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-md transition hover:bg-amber-400"
                >
                  <Sparkles className="h-4 w-4" /> Spin Daily Gullak Wheel
                </button>
                <button
                  onClick={() => onSwitchTab('bulk')}
                  className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-xs transition hover:bg-white/25"
                >
                  <Layers className="h-4 w-4" />
                  {currentUser.bulkMode
                    ? `Bulk Mode Active (${currentUser.bulkDeviceCount} Devices)`
                    : 'Explore Multi-Device Bulk Mode'}
                </button>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md sm:flex-col sm:items-end sm:text-right">
              <img
                src="/assets/rupee_coin_3d.png"
                alt="Rupee Coin"
                referrerPolicy="no-referrer"
                className="h-14 w-14 object-contain drop-shadow-md"
              />
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-indigo-200 uppercase">
                  Verified Balance
                </p>
                <p className="font-mono text-3xl font-extrabold tracking-tight text-white tabular-nums">
                  ₹{currentUser.walletBalance}
                </p>
                <button
                  onClick={() => onSwitchTab('wallet')}
                  className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-amber-300 hover:underline"
                >
                  Withdraw via UPI <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Daily Task Quota & 5-Tier Quality Card */}
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                Daily Task Quota
              </span>
              <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 font-mono text-xs font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                {dailyDone} / {dailyQuotaMax} Completed
              </span>
            </div>
            <h3 className="mt-2 text-lg font-extrabold text-slate-900 dark:text-white">
              Instant 5-Tier Verification
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Upload proof matching the sample screenshot for automatic wallet credit:
            </p>

            <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#6738DF] to-emerald-500 transition-all duration-500"
                style={{ width: `${Math.max(12, dailyPercent)}%` }}
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">&gt;95% Match</span>
                <p className="font-semibold text-slate-700 dark:text-slate-300">100% Full Reward</p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">90–95% Match</span>
                <p className="font-semibold text-slate-700 dark:text-slate-300">40% Partial Credit</p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
                <span className="font-mono font-bold text-amber-600 dark:text-amber-400">80–89% Match</span>
                <p className="font-semibold text-slate-700 dark:text-slate-300">10%–15% Credit</p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
                <span className="font-mono font-bold text-rose-600 dark:text-rose-400">&lt;80% Match</span>
                <p className="font-semibold text-slate-700 dark:text-slate-300">Re-work Required</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                selectedCategory === cat
                  ? 'bg-[#6738DF] text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-2.5 left-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search app campaigns..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-4 pl-10 text-xs text-slate-900 focus:border-[#6738DF] focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Offers Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filteredTasks.map((task) => {
          const availableComments = task.commentItems.filter(
            (c) =>
              c.status === 'available' ||
              (c.status === 'reserved' && c.claimExpiresAtMillis > 0 && Date.now() > c.claimExpiresAtMillis)
          ).length;
          const userReserved = task.commentItems.find(
            (c) =>
              c.assignedUser === currentUser.id &&
              c.status === 'reserved' &&
              c.claimExpiresAtMillis > Date.now()
          );

          return (
            <div
              key={task.id}
              onClick={() => setActiveTask(task)}
              className="group flex cursor-pointer flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-[#6738DF]/50 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/50"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 p-2 dark:bg-indigo-950/60">
                      <img
                        src={task.iconUrl}
                        alt={task.appName}
                        referrerPolicy="no-referrer"
                        className="h-10 w-10 object-contain"
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#6738DF] dark:text-indigo-400">
                          {task.category}
                        </span>
                        {userReserved && (
                          <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-600 dark:text-amber-400">
                            COMMENT RESERVED
                          </span>
                        )}
                      </div>
                      <h3 className="mt-0.5 text-base font-extrabold text-slate-900 group-hover:text-[#6738DF] dark:text-white dark:group-hover:text-indigo-400">
                        {task.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{task.subtitle}</p>
                    </div>
                  </div>

                  {/* Reward Tag */}
                  <div className="shrink-0 rounded-2xl bg-emerald-500/10 px-3.5 py-2 text-right dark:bg-emerald-500/15">
                    <span className="block text-[10px] font-bold text-emerald-700 uppercase dark:text-emerald-300">
                      Reward
                    </span>
                    <span className="font-mono text-lg font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
                      ₹{task.rewardInr}
                    </span>
                  </div>
                </div>

                {/* Progress & Metadata Row */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-700 dark:text-slate-300">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {task.rating} ({task.ratingCountLabel})
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock className="h-3.5 w-3.5 text-slate-400" /> {task.durationMinutes}m window
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums dark:text-slate-300">
                      {availableComments} comments open · {task.remainingQuantity} slots left
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-[#6738DF] dark:text-indigo-400">
                      Start Task <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Offer Detail Modal */}
      {activeTask && (
        <OfferDetailModal
          task={tasks.find((t) => t.id === activeTask.id) || activeTask}
          onClose={() => setActiveTask(null)}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};

const OfferDetailModal: React.FC<{
  task: AvailableTask;
  onClose: () => void;
  onNotify: (msg: string) => void;
}> = ({ task, onClose, onNotify }) => {
  const { currentUser, claimTaskComment, releaseExpiredComment, submitTaskProof } = useAppStore();

  // Check if user currently has a reserved comment for this task
  const existingReserved = task.commentItems.find(
    (c) =>
      c.assignedUser === currentUser.id &&
      c.status === 'reserved' &&
      c.claimExpiresAtMillis > Date.now()
  );

  const [claimedComment, setClaimedComment] = useState<TaskCommentItem | null>(existingReserved || null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [copied, setCopied] = useState(false);
  const [screenshotData, setScreenshotData] = useState<string>('');
  const [proofNote, setProofNote] = useState('');
  const [simulatedAccuracy, setSimulatedAccuracy] = useState<number>(98);
  const [verificationResult, setVerificationResult] = useState<AiTaskVerificationResult | null>(null);
  const [claimError, setClaimError] = useState<string>('');

  // Sync existing claim
  useEffect(() => {
    const found = task.commentItems.find(
      (c) =>
        c.assignedUser === currentUser.id &&
        c.status === 'reserved' &&
        c.claimExpiresAtMillis > Date.now()
    );
    setClaimedComment(found || null);
  }, [task.commentItems, currentUser.id]);

  // Countdown timer effect
  useEffect(() => {
    if (!claimedComment || !claimedComment.claimExpiresAtMillis) {
      setSecondsLeft(0);
      return;
    }

    const updateTimer = () => {
      const diff = Math.max(0, Math.floor((claimedComment.claimExpiresAtMillis - Date.now()) / 1000));
      setSecondsLeft(diff);
      if (diff === 0) {
        releaseExpiredComment(task.id, claimedComment.id);
        setClaimedComment(null);
        onNotify('Comment reservation timer expired. Comment returned to public pool.');
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [claimedComment, task.id, releaseExpiredComment, onNotify]);

  const handleClaimComment = () => {
    setClaimError('');
    const res = claimTaskComment(task.id);
    if (res.error || !res.comment) {
      setClaimError(res.error || 'Could not claim comment');
      return;
    }
    setClaimedComment(res.comment);
    onNotify(`Reserved unique comment for ${task.durationMinutes} minutes!`);
  };

  const handleCopyComment = (text: string) => {
    navigator.clipboard?.writeText(text);
    setCopied(true);
    onNotify('Assigned feedback comment copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setScreenshotData(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitProof = (e: React.FormEvent) => {
    e.preventDefault();
    const commentUsed = claimedComment?.commentText || task.assignedComment;
    const finalScreenshot = screenshotData || task.referenceScreenshotUrl;
    const result = submitTaskProof({
      taskId: task.id,
      proofText: proofNote || 'Completed app rating with assigned comment',
      screenshotBase64: finalScreenshot,
      assignedComment: commentUsed,
      simulatedAccuracy,
    });
    setVerificationResult(result);
    if (result.status === 'approved') {
      onNotify(
        `Verified (${result.completionPercentage}% match)! ₹${result.creditedRewardInr} credited to your wallet.`
      );
    } else {
      onNotify(
        `Submission scored ${result.completionPercentage}% (<80% threshold). Please re-work and re-submit.`
      );
    }
  };

  const formatMmSs = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3.5">
            <img
              src={task.iconUrl}
              alt={task.appName}
              referrerPolicy="no-referrer"
              className="h-11 w-11 rounded-2xl bg-indigo-50 p-1.5 object-contain dark:bg-indigo-950"
            />
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">{task.title}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {task.appName} · <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">₹{task.rewardInr} Full Reward</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Store Link & Campaign Info */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="space-y-0.5">
              <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Target Store Listing
              </span>
              <p className="font-mono text-xs text-slate-700 dark:text-slate-300">{task.storeUrl}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(task.storeUrl);
                onNotify(`Store link copied: ${task.storeUrl}`);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-[#6738DF] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#5528C8]"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Open / Copy Store Link
            </button>
          </div>

          {/* Step-by-Step Instructions */}
          <div>
            <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
              Campaign Instructions
            </h3>
            <ol className="mt-2.5 space-y-2">
              {task.instructions.map((inst, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 dark:bg-slate-800/60 dark:text-slate-300"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#6738DF]/15 font-mono text-[11px] font-bold text-[#6738DF] dark:bg-indigo-500/20 dark:text-indigo-300">
                    {idx + 1}
                  </span>
                  <span className="pt-0.5 leading-relaxed">{inst}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* Step 2: One-Comment One-User Claim Pool & Countdown Timer */}
          <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-5 dark:border-indigo-900/50 dark:bg-indigo-950/25">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold tracking-wider text-[#6738DF] uppercase dark:text-indigo-400">
                  Live Feedback Pool (1 Comment = 1 User)
                </span>
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Reserve Your Assigned Review Comment
                </h4>
              </div>

              {claimedComment && (
                <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/15 px-3 py-1.5 font-mono text-xs font-extrabold text-amber-700 tabular-nums dark:text-amber-300">
                  <Clock className="h-4 w-4 animate-pulse" />
                  Expires in {formatMmSs(secondsLeft)}
                </div>
              )}
            </div>

            {claimError && (
              <p className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400">{claimError}</p>
            )}

            {claimedComment ? (
              <div className="mt-3 space-y-3">
                <div className="rounded-xl border border-indigo-200 bg-white p-3.5 text-xs leading-relaxed font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                  "{claimedComment.commentText}"
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    Slot ID: {claimedComment.id} · Reserved exclusively for {currentUser.fullName}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyComment(claimedComment.commentText)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#6738DF] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#5528C8]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied!' : 'Copy Assigned Comment'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Click to lock an available comment from this campaign's feedback bank. Timer starts immediately upon claim.
                </p>
                <button
                  type="button"
                  onClick={handleClaimComment}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#6738DF] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#5528C8]"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Claim Comment & Start {task.durationMinutes}m Timer
                </button>
              </div>
            )}
          </div>

          {/* Step 3: Reference Sample vs Proof Screenshot Upload */}
          <form onSubmit={handleSubmitProof} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Reference Sample */}
              <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
                <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  Admin Reference Sample
                </span>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Your uploaded screenshot is compared against this sample:
                </p>
                <div className="mt-3 flex h-44 items-center justify-center overflow-hidden rounded-xl bg-slate-100 p-2 dark:bg-slate-800">
                  <img
                    src={task.referenceScreenshotUrl}
                    alt="Reference Sample"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                </div>
              </div>

              {/* Upload Proof */}
              <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                    Your Proof Screenshot
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setScreenshotData(task.referenceScreenshotUrl);
                      onNotify('Loaded sample proof image for testing!');
                    }}
                    className="text-[11px] font-bold text-[#6738DF] hover:underline dark:text-indigo-400"
                  >
                    Use Sample Image
                  </button>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {task.proofRequirement}
                </p>

                <label className="mt-3 flex h-44 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-3 text-center transition hover:border-[#6738DF] dark:border-slate-700 dark:bg-slate-800/50">
                  {screenshotData ? (
                    <img
                      src={screenshotData}
                      alt="Uploaded Proof"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <>
                      <Upload className="h-7 w-7 text-slate-400" />
                      <span className="mt-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                        Click to Upload Proof Screenshot
                      </span>
                      <span className="mt-0.5 text-[11px] text-slate-400">
                        PNG, JPG or click "Use Sample Image" above
                      </span>
                    </>
                  )}
                  <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                </label>
              </div>
            </div>

            {/* 5-Tier Quality Match Accuracy Simulator */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    5-Tier Verification Match Score Simulator
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Test how Task Gullak's 5-tier verification engine calculates payouts across accuracy thresholds
                  </p>
                </div>
                <span className="rounded-lg bg-[#6738DF]/10 px-2.5 py-1 font-mono text-xs font-extrabold text-[#6738DF] tabular-nums dark:bg-indigo-500/20 dark:text-indigo-300">
                  {simulatedAccuracy}% Match Score
                </span>
              </div>
              <input
                type="range"
                min={70}
                max={100}
                value={simulatedAccuracy}
                onChange={(e) => setSimulatedAccuracy(Number(e.target.value))}
                className="mt-3 w-full accent-[#6738DF]"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-400">
                <span>70% (Reject &lt;80%)</span>
                <span>80% (10% Credit)</span>
                <span>85% (15% Credit)</span>
                <span>90% (40% Credit)</span>
                <span>96%+ (100% Full ₹{task.rewardInr})</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Optional Note / Play Store Display Name
              </label>
              <input
                type="text"
                value={proofNote}
                onChange={(e) => setProofNote(e.target.value)}
                placeholder="e.g. Posted review under username Sneh Verma"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 focus:border-[#6738DF] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            {verificationResult && (
              <div
                className={`rounded-2xl border p-4 ${
                  verificationResult.status === 'approved'
                    ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-900/60 dark:bg-emerald-950/40'
                    : 'border-rose-200 bg-rose-50 dark:border-rose-900/60 dark:bg-rose-950/40'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    {verificationResult.status === 'approved' ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                    )}
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {verificationResult.status === 'approved'
                          ? `Verified (${verificationResult.completionPercentage}% Match) — ₹${verificationResult.creditedRewardInr} Credited!`
                          : `Re-Work Required (${verificationResult.completionPercentage}% Match — Below 80% Threshold)`}
                      </h4>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                        {verificationResult.adminNote}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md bg-white/80 px-2.5 py-1 font-mono text-xs font-extrabold text-slate-900 tabular-nums dark:bg-slate-900 dark:text-white">
                    {verificationResult.aiVerdict}
                  </span>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                Close
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-[#6738DF] px-6 py-2.5 text-xs font-extrabold text-white shadow-md shadow-[#6738DF]/25 transition hover:bg-[#5528C8]"
              >
                <ShieldCheck className="h-4 w-4" /> Submit Proof for Instant 5-Tier Verification
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export const BulkModeView: React.FC<{
  onNotify: (msg: string) => void;
  onOpenAdmin: () => void;
}> = ({ onNotify, onOpenAdmin }) => {
  const {
    currentUser,
    tasks,
    submitBulkModApplication,
    requestExitBulkMode,
    allocateBulkComments,
    submitBulkProofs,
  } = useAppStore();

  const [reason, setReason] = useState(
    'I manage multiple Android devices with unique Google Play accounts for app feedback testing.'
  );
  const [applyDeviceCount, setApplyDeviceCount] = useState(5);

  // Active Bulk Execution modal state
  const [selectedBulkTask, setSelectedBulkTask] = useState<AvailableTask | null>(null);
  const [selectedSlotCount, setSelectedSlotCount] = useState<number>(
    Math.min(3, Math.max(1, currentUser.bulkDeviceCount || 3))
  );
  const [activeAllocations, setActiveAllocations] = useState<BulkCommentAllocation[]>([]);
  const [deviceScreenshots, setDeviceScreenshots] = useState<Record<number, string>>({});
  const [copiedDeviceIdx, setCopiedDeviceIdx] = useState<number | null>(null);

  const bulkTasks = tasks.filter(
    (t) =>
      t.status === 'active' &&
      !t.blockedUserIds.includes(currentUser.id) &&
      (t.modeType === 'BULK' || t.modeType === 'BOTH' || t.isBulk)
  );

  const handleApplyBulk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    submitBulkModApplication(reason, applyDeviceCount);
    onNotify(`Bulk Mode application for ${applyDeviceCount} devices submitted for Admin approval!`);
  };

  const handleStartBulkExecution = (task: AvailableTask) => {
    const count = Math.min(selectedSlotCount, Math.max(1, currentUser.bulkDeviceCount || 5));
    const res = allocateBulkComments(task.id, count);
    if (res.error) {
      onNotify(res.error);
      return;
    }
    setActiveAllocations(res.allocations);
    setDeviceScreenshots({});
    setSelectedBulkTask(task);
  };

  const handleDeviceScreenshotUpload = (deviceIndex: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDeviceScreenshots((prev) => ({ ...prev, [deviceIndex]: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCompleteBulkBatch = () => {
    if (!selectedBulkTask) return;
    const earned = submitBulkProofs(selectedBulkTask.id, activeAllocations, deviceScreenshots);
    if (earned > 0) {
      onNotify(
        `Bulk Campaign Verified! ₹${earned} total reward credited across ${
          Object.keys(deviceScreenshots).length
        } devices.`
      );
      setSelectedBulkTask(null);
      setActiveAllocations([]);
      setDeviceScreenshots({});
    } else {
      onNotify('Please attach proof screenshots for at least one device slot before submitting.');
    }
  };

  // Case 1: User is NOT approved yet
  if (!currentUser.bulkMode && currentUser.bulkStatus !== 'approved') {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-[#6738DF]/10 text-[#6738DF] dark:bg-indigo-500/20 dark:text-indigo-300">
                <Layers className="h-6 w-6" />
              </div>
              <div>
                <span className="font-mono text-xs font-bold tracking-wider text-[#6738DF] uppercase dark:text-indigo-400">
                  MULTI-DEVICE PARTNER PROGRAM
                </span>
                <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                  Task Gullak Bulk Access Mode
                </h2>
              </div>
            </div>
            <img
              src="/assets/img_offer_ribbon_3d.png"
              alt="Bulk Mode"
              referrerPolicy="no-referrer"
              className="h-16 w-16 object-contain"
            />
          </div>

          {currentUser.bulkStatus === 'pending' ? (
            <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/70 p-6 dark:border-amber-900/60 dark:bg-amber-950/30">
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Bulk Access Application Under Review ({currentUser.bulkDeviceCount} Devices Requested)
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    Your application to reserve up to {currentUser.bulkDeviceCount} simultaneous device comments is currently queued at the Admin Review Desk. You can approve it immediately from the Admin Console or switch to Sneh Kumar Verma's pre-approved Bulk Partner profile.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      onClick={onOpenAdmin}
                      className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                    >
                      <Lock className="h-3.5 w-3.5" /> Approve Now in Admin Console
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleApplyBulk} className="mt-6 space-y-5">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Have access to multiple physical Android phones or tablets? Apply for Bulk Access Mode to reserve up to 100 unique feedback comments in a single click and submit device proofs sequentially.
              </p>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
                  <span className="font-mono text-xs font-bold text-[#6738DF] dark:text-indigo-400">01 · BATCH CLAIM</span>
                  <p className="mt-1 text-xs font-bold text-slate-900 dark:text-white">Reserve N Slots at Once</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">Lock distinct comments for every device in your fleet.</p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
                  <span className="font-mono text-xs font-bold text-[#6738DF] dark:text-indigo-400">02 · SEQUENTIAL UPLOAD</span>
                  <p className="mt-1 text-xs font-bold text-slate-900 dark:text-white">Slot-by-Slot Proof</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">Copy Device #1..#N comment and upload matching screenshots.</p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
                  <span className="font-mono text-xs font-bold text-[#6738DF] dark:text-indigo-400">03 · MULTIPLIED PAYOUT</span>
                  <p className="mt-1 text-xs font-bold text-slate-900 dark:text-white">Instant Bulk Credit</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">Earn ₹{60} × Devices in one unified wallet payout.</p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Number of Physical Devices You Manage (1 – 100)
                </label>
                <div className="mt-1.5 flex items-center gap-3">
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={applyDeviceCount}
                    onChange={(e) =>
                      setApplyDeviceCount(Math.min(100, Math.max(1, Number(e.target.value) || 1)))
                    }
                    className="w-32 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-mono text-sm font-bold text-slate-900 focus:border-[#6738DF] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <span className="text-xs text-slate-500">
                    Estimated payout per campaign: <strong className="font-mono text-emerald-600">₹{applyDeviceCount * 45} – ₹{applyDeviceCount * 60}</strong>
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Describe Your Device Setup & Testing Experience
                </label>
                <textarea
                  rows={3}
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-900 focus:border-[#6738DF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-[#6738DF] px-6 py-3 text-xs font-extrabold text-white shadow-md shadow-[#6738DF]/25 transition hover:bg-[#5528C8]"
              >
                <Sparkles className="h-4 w-4" /> Submit Bulk Access Application
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Case 2: Approved Bulk Partner Dashboard
  const maxApprovedDevices = Math.max(1, currentUser.bulkDeviceCount || currentUser.bulkApprovedLimit || 5);

  return (
    <div className="space-y-6">
      {/* Bulk Header Card */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-indigo-200/80 bg-gradient-to-r from-indigo-950 via-[#2E1675] to-indigo-900 p-6 text-white shadow-lg sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 rounded-md bg-emerald-500/20 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300 uppercase">
            <CheckCircle2 className="h-3.5 w-3.5" /> Verified Bulk Partner · Up to {maxApprovedDevices} Devices
          </div>
          <h2 className="text-2xl font-extrabold">Multi-Device Bulk Campaign Console</h2>
          <p className="max-w-2xl text-xs text-indigo-200">
            Select your active device quantity below, reserve unique comments for every slot in one click, and upload device screenshots sequentially.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Device Count Selector */}
          <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2 backdrop-blur-xs">
            <span className="text-xs font-semibold text-indigo-200">Active Devices:</span>
            <button
              onClick={() => setSelectedSlotCount((c) => Math.max(1, c - 1))}
              className="rounded-lg bg-white/15 p-1 hover:bg-white/25"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="w-7 text-center font-mono text-sm font-extrabold tabular-nums">
              {selectedSlotCount}
            </span>
            <button
              onClick={() => setSelectedSlotCount((c) => Math.min(maxApprovedDevices, c + 1))}
              className="rounded-lg bg-white/15 p-1 hover:bg-white/25"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            onClick={() => {
              requestExitBulkMode();
              onNotify('Switched back to standard single-device mode.');
            }}
            className="rounded-xl border border-white/20 px-3.5 py-2 text-xs font-semibold text-indigo-200 transition hover:bg-white/10"
          >
            Exit Bulk Mode
          </button>
        </div>
      </div>

      {/* Bulk Campaigns Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {bulkTasks.map((task) => {
          const totalBatchReward = task.rewardInr * selectedSlotCount;
          return (
            <div
              key={task.id}
              className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <img
                      src={task.iconUrl}
                      alt={task.appName}
                      referrerPolicy="no-referrer"
                      className="h-13 w-13 rounded-2xl bg-indigo-50 p-2 object-contain dark:bg-indigo-950"
                    />
                    <div>
                      <span className="font-mono text-[11px] font-bold text-[#6738DF] uppercase dark:text-indigo-400">
                        BULK CAMPAIGN · ₹{task.rewardInr} / DEVICE
                      </span>
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                        {task.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {task.remainingQuantity} bulk slots available in pool
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 rounded-2xl bg-emerald-500/10 px-3.5 py-2 text-right dark:bg-emerald-500/15">
                    <span className="block text-[10px] font-bold text-emerald-700 uppercase dark:text-emerald-300">
                      {selectedSlotCount} Devices Payout
                    </span>
                    <span className="font-mono text-lg font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
                      ₹{totalBatchReward}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  Allocates {selectedSlotCount} distinct comments
                </span>
                <button
                  onClick={() => handleStartBulkExecution(task)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#6738DF] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#5528C8]"
                >
                  <Smartphone className="h-3.5 w-3.5" /> Reserve {selectedSlotCount} Device Slots
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Sequential Multi-Device Execution Modal */}
      {selectedBulkTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <div>
                <span className="font-mono text-[11px] font-bold text-[#6738DF] uppercase dark:text-indigo-400">
                  SEQUENTIAL MULTI-DEVICE EXECUTION
                </span>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {selectedBulkTask.title} ({activeAllocations.length} Devices Reserved)
                </h3>
              </div>
              <button
                onClick={() => setSelectedBulkTask(null)}
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-indigo-50/70 px-4 py-3 text-xs dark:bg-indigo-950/40">
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  Copy each device's assigned comment and attach its proof screenshot below:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const filled: Record<number, string> = {};
                    activeAllocations.forEach((a) => {
                      filled[a.deviceIndex] = selectedBulkTask.referenceScreenshotUrl;
                    });
                    setDeviceScreenshots(filled);
                    onNotify(`Auto-populated sample proof screenshots for all ${activeAllocations.length} devices!`);
                  }}
                  className="inline-flex items-center gap-1.5 font-bold text-[#6738DF] hover:underline dark:text-indigo-400"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Fill All Slots with Sample Proof
                </button>
              </div>

              {activeAllocations.map((alloc) => {
                const hasShot = Boolean(deviceScreenshots[alloc.deviceIndex]);
                return (
                  <div
                    key={alloc.id}
                    className={`rounded-2xl border p-4 transition ${
                      hasShot
                        ? 'border-emerald-300 bg-emerald-50/30 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#6738DF]/10 px-2.5 py-1 font-mono text-xs font-extrabold text-[#6738DF] dark:bg-indigo-500/20 dark:text-indigo-300">
                          <Smartphone className="h-3.5 w-3.5" /> Device #{alloc.deviceIndex}
                        </span>
                        <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          +₹{selectedBulkTask.rewardInr}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(alloc.commentText);
                            setCopiedDeviceIdx(alloc.deviceIndex);
                            onNotify(`Copied comment for Device #${alloc.deviceIndex}`);
                            setTimeout(() => setCopiedDeviceIdx(null), 1800);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          {copiedDeviceIdx === alloc.deviceIndex ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" /> Copy Comment #{alloc.deviceIndex}
                            </>
                          )}
                        </button>

                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#6738DF] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#5528C8]">
                          <Upload className="h-3.5 w-3.5" />
                          {hasShot ? 'Replace Proof' : 'Upload Proof'}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleDeviceScreenshotUpload(alloc.deviceIndex, e)}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    <p className="mt-2.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                      "{alloc.commentText}"
                    </p>

                    {hasShot && (
                      <div className="mt-2.5 flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" /> Proof screenshot attached for Device #{alloc.deviceIndex}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-6 py-4 dark:border-slate-800">
              <div className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                Ready Slots: {Object.keys(deviceScreenshots).length} / {activeAllocations.length} · Payout:{' '}
                <span className="text-emerald-600 dark:text-emerald-400">
                  ₹{Object.keys(deviceScreenshots).length * selectedBulkTask.rewardInr}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedBulkTask(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCompleteBulkBatch}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-md transition hover:bg-emerald-500"
                >
                  <CheckCircle2 className="h-4 w-4" /> Submit Bulk Batch & Credit Wallet
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
