import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  XCircle,
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  Copy,
  Check,
  Gift,
  Users,
  MessageSquare,
  Send,
  Ticket,
  UserCheck,
  ShieldCheck,
  Sparkles,
  FileText,
  Save,
} from 'lucide-react';
import { useAppStore } from '../store/AppStoreContext';
import { AVATAR_OPTIONS } from '../types/models';

export const SubmissionsView: React.FC = () => {
  const { submissions, currentUser } = useAppStore();
  const [filter, setFilter] = useState<'all' | 'approved' | 'pending' | 'rejected'>('all');

  const mySubmissions = submissions.filter((s) => s.userId === currentUser.id);
  const filtered = mySubmissions.filter((s) => (filter === 'all' ? true : s.status === filter));

  const counts = {
    all: mySubmissions.length,
    approved: mySubmissions.filter((s) => s.status === 'approved').length,
    pending: mySubmissions.filter((s) => s.status === 'pending').length,
    rejected: mySubmissions.filter((s) => s.status === 'rejected').length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            My Task Submissions & Quality Reports
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track 5-tier verification accuracy scores, assigned comments, and reward credits
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['all', 'approved', 'pending', 'rejected'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setFilter(st)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold capitalize transition ${
                filter === st
                  ? 'bg-[#6738DF] text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {st} <span className="ml-1 font-mono opacity-80">({counts[st]})</span>
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
            No submissions found in this filter.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Complete an offer from the Offers or Bulk Mode tab to see your 5-tier verification report here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((sub) => (
            <div
              key={sub.id}
              className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase ${
                        sub.status === 'approved'
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : sub.status === 'pending'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {sub.status === 'approved' && <CheckCircle2 className="h-3 w-3" />}
                      {sub.status === 'pending' && <Clock className="h-3 w-3" />}
                      {sub.status === 'rejected' && <XCircle className="h-3 w-3" />}
                      {sub.status}
                    </span>

                    <span className="rounded-md bg-indigo-500/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#6738DF] tabular-nums dark:text-indigo-300">
                      {sub.aiCompletionPercent}% Match · {sub.aiVerdict}
                    </span>

                    <span className="font-mono text-xs text-slate-400">
                      {new Date(sub.createdAt).toLocaleString()}
                    </span>
                  </div>

                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    {sub.taskTitle}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    <strong>Assigned Feedback:</strong> "{sub.assignedComment}"
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <strong>Quality Desk Note:</strong> {sub.adminNote}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-4">
                  {sub.screenshotBase64 && (
                    <img
                      src={sub.screenshotBase64}
                      alt="Submitted Proof"
                      referrerPolicy="no-referrer"
                      className="h-16 w-16 rounded-xl border border-slate-200 bg-slate-50 object-contain p-1 dark:border-slate-700 dark:bg-slate-800"
                    />
                  )}
                  <div className="rounded-2xl bg-slate-50 px-4 py-2.5 text-right dark:bg-slate-800">
                    <span className="block text-[10px] font-bold text-slate-400 uppercase">
                      Credited
                    </span>
                    <span className="font-mono text-lg font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
                      ₹{sub.rewardAmount}
                    </span>
                    <span className="block font-mono text-[10px] text-slate-400 tabular-nums">
                      of ₹{sub.originalRewardAmount}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const WalletView: React.FC<{
  onNotify: (msg: string) => void;
}> = ({ onNotify }) => {
  const { currentUser, transactions, requestWithdrawal } = useAppStore();
  const [amount, setAmount] = useState<number>(100);
  const [payoutMethod, setPayoutMethod] = useState('UPI Instant');
  const [upiId, setUpiId] = useState(currentUser.upiId || 'snehverma@okaxis');
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const myTransactions = transactions.filter((t) => t.userId === currentUser.id);

  const totalWithdrawn = myTransactions
    .filter((t) => t.type === 'withdrawal' && (t.status === 'paid' || t.status === 'completed'))
    .reduce((acc, t) => acc + t.amount, 0);

  const pendingWithdrawals = myTransactions
    .filter((t) => t.type === 'withdrawal' && t.status === 'pending')
    .reduce((acc, t) => acc + t.amount, 0);

  const handleWithdraw = (e: React.FormEvent) => {
    e.preventDefault();
    const res = requestWithdrawal(Number(amount), payoutMethod, upiId);
    setFeedbackMsg({ type: res.success ? 'ok' : 'err', text: res.message });
    onNotify(res.message);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Balance Summary + Withdrawal Form */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-3xl bg-gradient-to-br from-[#6738DF] via-indigo-700 to-slate-900 p-6 text-white shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-mono text-xs font-bold tracking-wider text-indigo-200 uppercase">
                  TASK GULLAK VERIFIED WALLET
                </span>
                <p className="mt-2 font-mono text-4xl font-extrabold tracking-tight tabular-nums">
                  ₹{currentUser.walletBalance}
                </p>
              </div>
              <img
                src="/assets/rupee_coin_3d.png"
                alt="Wallet Coin"
                referrerPolicy="no-referrer"
                className="h-16 w-16 object-contain drop-shadow-lg"
              />
            </div>

            <div className="mt-6 grid grid-cols-3 gap-3 border-t border-white/15 pt-4 text-xs">
              <div>
                <span className="text-indigo-200">Total Paid Out</span>
                <p className="mt-0.5 font-mono text-sm font-extrabold tabular-nums">₹{totalWithdrawn}</p>
              </div>
              <div>
                <span className="text-indigo-200">In Payout Queue</span>
                <p className="mt-0.5 font-mono text-sm font-extrabold tabular-nums">₹{pendingWithdrawals}</p>
              </div>
              <div>
                <span className="text-indigo-200">5% Referral Bonus</span>
                <p className="mt-0.5 font-mono text-sm font-extrabold tabular-nums">
                  ₹{currentUser.totalLifetimeCommissionEarned}
                </p>
              </div>
            </div>
          </div>

          {/* UPI Withdrawal Request Card */}
          <form
            onSubmit={handleWithdraw}
            className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Request UPI Withdrawal
              </h3>
              <span className="font-mono text-xs font-bold text-slate-400">Min ₹50</span>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Payout Channel
                </label>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {['UPI Instant', 'Paytm Wallet', 'Bank IMPS'].map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPayoutMethod(method)}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        payoutMethod === method
                          ? 'border-[#6738DF] bg-[#6738DF]/10 text-[#6738DF] dark:border-indigo-400 dark:text-indigo-300'
                          : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  UPI ID / VPA Address
                </label>
                <input
                  type="text"
                  required
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="yourname@okaxis"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:border-[#6738DF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Withdrawal Amount (INR)
                  </label>
                  <div className="flex gap-1.5">
                    {[50, 100, 250].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAmount(preset)}
                        className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                      >
                        ₹{preset}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setAmount(Math.max(50, currentUser.walletBalance))}
                      className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-bold text-[#6738DF] dark:bg-indigo-950 dark:text-indigo-300"
                    >
                      Max
                    </button>
                  </div>
                </div>
                <input
                  type="number"
                  min={50}
                  required
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-extrabold text-slate-900 tabular-nums focus:border-[#6738DF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              {feedbackMsg && (
                <div
                  className={`rounded-xl p-3 text-xs font-semibold ${
                    feedbackMsg.type === 'ok'
                      ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                  }`}
                >
                  {feedbackMsg.text}
                </div>
              )}

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#6738DF] py-3 text-xs font-extrabold text-white shadow-md shadow-[#6738DF]/25 transition hover:bg-[#5528C8]"
              >
                <Wallet className="h-4 w-4" /> Submit Withdrawal Request
              </button>
            </div>
          </form>
        </div>

        {/* Right: Complete Transaction Ledger */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Wallet Passbook & Payout Ledger
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time history of task rewards, 5% referral commissions, spin bonuses, and UPI payouts
              </p>
            </div>
            <span className="font-mono text-xs font-bold text-slate-400 tabular-nums">
              {myTransactions.length} entries
            </span>
          </div>

          <div className="mt-5 space-y-3">
            {myTransactions.map((tx) => {
              const isDebit = tx.type === 'withdrawal' || tx.type === 'admin_deduct';
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        isDebit
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {isDebit ? (
                        <ArrowUpRight className="h-4 w-4" />
                      ) : (
                        <ArrowDownLeft className="h-4 w-4" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                          {tx.note}
                        </p>
                        <span
                          className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                            tx.status === 'paid' || tx.status === 'completed' || tx.status === 'approved'
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : tx.status === 'pending'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {tx.status}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{new Date(tx.createdAt).toLocaleString()}</span>
                        {tx.upiId && <span>UPI: {tx.upiId}</span>}
                        {tx.utrNumber && (
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            UTR: {tx.utrNumber}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 font-mono text-sm font-extrabold tabular-nums ${
                      isDebit
                        ? 'text-slate-900 dark:text-white'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {isDebit ? '-' : '+'}₹{tx.amount}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ProfileAndSupportView: React.FC<{
  onNotify: (msg: string) => void;
  onOpenLegal: (tab: 'terms' | 'privacy') => void;
}> = ({ onNotify, onOpenLegal }) => {
  const {
    currentUser,
    users,
    referralEvents,
    botMessages,
    tickets,
    updateUserProfile,
    sendBotMessage,
    executeBotAction,
    createSupportTicket,
  } = useAppStore();

  const [copiedCode, setCopiedCode] = useState(false);
  const [fullName, setFullName] = useState(currentUser.fullName);
  const [username, setUsername] = useState(currentUser.username);
  const [bio, setBio] = useState(currentUser.bio);
  const [upiId, setUpiId] = useState(currentUser.upiId);
  const [botInput, setBotInput] = useState('');
  const [newTicketMsg, setNewTicketMsg] = useState('');

  const myReferredUsers = users.filter((u) => u.referredByUserId === currentUser.id);
  const myRefEvents = referralEvents.filter((e) => e.referrerUserId === currentUser.id);
  const myBotMessages = botMessages.filter((m) => m.userId === currentUser.id);
  const myTickets = tickets.filter((t) => t.userId === currentUser.id);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateUserProfile({ fullName, username, bio, upiId });
    onNotify('Profile settings & UPI details saved!');
  };

  const handleSendBot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!botInput.trim()) return;
    sendBotMessage(botInput);
    setBotInput('');
  };

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTicketMsg.trim()) return;
    createSupportTicket(newTicketMsg);
    setNewTicketMsg('');
    onNotify('Priority support ticket submitted to Admin Helpdesk!');
  };

  return (
    <div className="space-y-8">
      {/* Section 1: 5% Lifetime Refer & Earn Hero + Commission Tracker */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#6738DF] via-[#4C24B5] to-indigo-950 p-6 text-white shadow-xl lg:col-span-7">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 rounded-md bg-amber-400/20 px-2.5 py-1 font-mono text-xs font-bold text-amber-300 uppercase">
                <Gift className="h-3.5 w-3.5" /> 5% Lifetime Referral Commission
              </div>
              <h2 className="text-2xl font-extrabold">Invite Friends & Earn 5% Forever</h2>
              <p className="text-xs leading-relaxed text-indigo-100/90">
                Share your personal Task Gullak referral code. Every time a referred friend completes an app task, 5% of their reward is automatically credited to your wallet for life!
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <div className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 backdrop-blur-xs">
                  <span className="text-xs text-indigo-200">Your Code:</span>
                  <span className="font-mono text-sm font-extrabold tracking-wider text-amber-300">
                    {currentUser.referralCode}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(currentUser.referralCode);
                    setCopiedCode(true);
                    onNotify(`Referral code ${currentUser.referralCode} copied!`);
                    setTimeout(() => setCopiedCode(false), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFB800] px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-400"
                >
                  {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedCode ? 'Copied Code!' : 'Copy Invite Code'}
                </button>
              </div>
            </div>

            <img
              src="/assets/img_referral_characters.png"
              alt="Refer & Earn"
              referrerPolicy="no-referrer"
              className="h-36 w-36 shrink-0 object-contain drop-shadow-xl"
            />
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3 border-t border-white/15 pt-4 text-xs">
            <div>
              <span className="text-indigo-200">Referred Friends</span>
              <p className="mt-0.5 font-mono text-base font-extrabold tabular-nums">
                {myReferredUsers.length} Users
              </p>
            </div>
            <div>
              <span className="text-indigo-200">Commission Rate</span>
              <p className="mt-0.5 font-mono text-base font-extrabold tabular-nums">
                {currentUser.referralCommissionRatePercent}% Lifetime
              </p>
            </div>
            <div>
              <span className="text-indigo-200">Commission Earned</span>
              <p className="mt-0.5 font-mono text-base font-extrabold text-amber-300 tabular-nums">
                ₹{currentUser.totalLifetimeCommissionEarned}
              </p>
            </div>
          </div>
        </div>

        {/* Referral Commission Feed */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Lifetime Referral Earnings Log
            </h3>
            <Users className="h-4 w-4 text-[#6738DF]" />
          </div>
          <div className="mt-4 space-y-2.5">
            {myRefEvents.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No referral commission events yet. Invite friends with code{' '}
                <strong className="font-mono">{currentUser.referralCode}</strong>!
              </p>
            ) : (
              myRefEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between rounded-2xl bg-slate-50 p-3.5 text-xs dark:bg-slate-800/60"
                >
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {ev.referredUserName} completed {ev.taskTitle}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {ev.commissionPercent}% of ₹{ev.taskRewardAmount} ·{' '}
                      {new Date(ev.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
                    +₹{ev.commissionAmount}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Section 2: 3D Avatar Picker & Profile Editor + Gullak Support Bot */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Profile & 3D Avatar Settings */}
        <form
          onSubmit={handleSaveProfile}
          className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                3D Avatar & Earner Profile
              </h3>
              <p className="text-xs text-slate-500">Customize your 3D Gullak avatar and payout details</p>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#6738DF] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#5528C8]"
            >
              <Save className="h-3.5 w-3.5" /> Save Changes
            </button>
          </div>

          {/* 10 3D Avatars Grid */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Select 3D Character Avatar
            </label>
            <div className="mt-2 grid grid-cols-5 gap-2.5">
              {AVATAR_OPTIONS.map((av) => {
                const selected = currentUser.avatarId === av.id;
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => {
                      updateUserProfile({ avatarId: av.id });
                      onNotify(`Selected ${av.label} 3D Avatar!`);
                    }}
                    className={`flex flex-col items-center rounded-2xl border p-2 transition ${
                      selected
                        ? 'border-[#6738DF] bg-[#6738DF]/10 dark:border-indigo-400 dark:bg-indigo-950/60'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800'
                    }`}
                  >
                    <img
                      src={av.url}
                      alt={av.label}
                      referrerPolicy="no-referrer"
                      className="h-11 w-11 rounded-full object-cover"
                    />
                    <span className="mt-1 text-[10px] font-bold text-slate-700 dark:text-slate-300">
                      {av.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-[#6738DF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-xs text-slate-900 focus:border-[#6738DF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Default UPI ID for Withdrawals
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-xs text-slate-900 focus:border-[#6738DF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Bio / Status
              </label>
              <input
                type="text"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-[#6738DF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenLegal('terms')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#6738DF] dark:text-slate-400"
              >
                <FileText className="h-3.5 w-3.5" /> Terms & Conditions
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal('privacy')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#6738DF] dark:text-slate-400"
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Privacy Policy
              </button>
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              Account ID: {currentUser.id}
            </span>
          </div>
        </form>

        {/* Interactive Gullak Support Bot & Helpdesk Tickets */}
        <div className="flex flex-col justify-between space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6738DF]/10 text-[#6738DF] dark:bg-indigo-500/20 dark:text-indigo-300">
                  <MessageSquare className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Gullak Support Desk & Diagnostic Bot
                  </h3>
                  <p className="text-xs text-slate-500">
                    Try: "check wallet balance", "unlink referral", or "raise ticket"
                  </p>
                </div>
              </div>
              <div className="flex gap-1.5">
                {['Check Wallet', 'Raise Ticket', 'Referral Info'].map((quick) => (
                  <button
                    key={quick}
                    type="button"
                    onClick={() => sendBotMessage(quick)}
                    className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {quick}
                  </button>
                ))}
              </div>
            </div>

            {/* Chat Feed */}
            <div className="mt-4 max-h-56 space-y-2.5 overflow-y-auto rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/50">
              {myBotMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.sender === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.sender === 'user'
                        ? 'bg-[#6738DF] text-white'
                        : 'border border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    <p>{msg.text}</p>
                    {msg.actionType !== 'none' && !msg.actionExecuted && (
                      <button
                        type="button"
                        onClick={() => {
                          executeBotAction(msg.id, msg.actionType, msg.actionData);
                          onNotify('Support action confirmed and executed!');
                        }}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#6738DF] px-3 py-1.5 text-[11px] font-bold text-white shadow-xs hover:bg-[#5528C8]"
                      >
                        <Sparkles className="h-3 w-3" /> Confirm & Execute Action
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleSendBot} className="mt-3 flex gap-2">
              <input
                type="text"
                value={botInput}
                onChange={(e) => setBotInput(e.target.value)}
                placeholder="Ask Gullak Support Bot..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-[#6738DF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#6738DF] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#5528C8]"
              >
                <Send className="h-3.5 w-3.5" /> Send
              </button>
            </form>
          </div>

          {/* Priority Tickets Section */}
          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                My Support Tickets ({myTickets.length})
              </span>
            </div>

            <div className="mt-2.5 max-h-36 space-y-2 overflow-y-auto">
              {myTickets.map((tkt) => (
                <div
                  key={tkt.id}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[#6738DF] dark:text-indigo-400">
                      {tkt.ticketId}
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
                  <p className="mt-1 text-slate-700 dark:text-slate-300">{tkt.message}</p>
                  {tkt.teamReply && (
                    <p className="mt-1.5 rounded-lg bg-emerald-500/10 p-2 text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                      <strong>Admin Team Reply:</strong> {tkt.teamReply}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleCreateTicket} className="mt-3 flex gap-2">
              <input
                type="text"
                value={newTicketMsg}
                onChange={(e) => setNewTicketMsg(e.target.value)}
                placeholder="Or raise a direct admin helpdesk ticket..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-[#6738DF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Ticket className="h-3.5 w-3.5" /> Raise Ticket
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
