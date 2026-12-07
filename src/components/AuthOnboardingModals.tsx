import React, { useState } from 'react';
import {
  X,
  ArrowRight,
  ChevronRight,
  ShieldCheck,
  Mail,
  User,
  Gift,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Lock,
  FileText,
  KeyRound,
} from 'lucide-react';
import { useAppStore } from '../store/AppStoreContext';
import { AVATAR_OPTIONS } from '../types/models';

const ONBOARDING_SLIDES = [
  {
    title: 'Earn Real Rewards for Verified App Feedback',
    subtitle: 'Complete curated app testing & review campaigns in minutes. Claim a unique comment from the pool, test the app, and earn instant INR rewards.',
    image: '/assets/img_onboarding_1.png',
    badge: 'STEP 01 · VERIFIED CAMPAIGNS',
  },
  {
    title: '5-Tier Instant Quality Verification',
    subtitle: 'Upload your screenshot proof and get instant automated quality scoring. Submissions matching >95% receive 100% instant wallet credit.',
    image: '/assets/img_onboarding_2.png',
    badge: 'STEP 02 · INSTANT PAYOUTS',
  },
  {
    title: 'Multi-Device Bulk Mode & 5% Lifetime Referrals',
    subtitle: 'Unlock Bulk Access Mode to reserve up to 100 device slots at once, plus invite friends to earn 5% lifetime commission on every task they complete.',
    image: '/assets/img_onboarding_3.png',
    badge: 'STEP 03 · SCALE EARNINGS',
  },
];

export const OnboardingModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => {
  const { completeOnboarding } = useAppStore();
  const [step, setStep] = useState(0);

  if (!isOpen) return null;

  const slide = ONBOARDING_SLIDES[step];

  const handleFinish = () => {
    completeOnboarding();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <button
          onClick={handleFinish}
          className="absolute top-4 right-4 z-10 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
        >
          Skip
        </button>

        <div className="relative flex flex-col items-center bg-gradient-to-b from-[#6738DF]/12 via-[#6738DF]/5 to-transparent px-6 pt-10 pb-6">
          <img
            src={slide.image}
            alt={slide.title}
            referrerPolicy="no-referrer"
            className="h-52 w-52 object-contain drop-shadow-xl transition-transform duration-300"
          />
          <span className="mt-4 rounded-md bg-[#6738DF]/10 px-2.5 py-1 font-mono text-[11px] font-bold tracking-wider text-[#6738DF] uppercase dark:bg-[#6738DF]/25 dark:text-indigo-300">
            {slide.badge}
          </span>
        </div>

        <div className="px-8 pb-8 text-center">
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {slide.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {slide.subtitle}
          </p>

          <div className="mt-6 flex items-center justify-center gap-2">
            {ONBOARDING_SLIDES.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setStep(idx)}
                aria-label={`Slide ${idx + 1}`}
                className={`h-2 rounded-full transition-all ${
                  idx === step
                    ? 'w-8 bg-[#6738DF]'
                    : 'w-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>

          <div className="mt-7 flex items-center gap-3">
            {step > 0 && (
              <button
                onClick={() => setStep((s) => s - 1)}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Back
              </button>
            )}
            <button
              onClick={() => {
                if (step < ONBOARDING_SLIDES.length - 1) {
                  setStep((s) => s + 1);
                } else {
                  handleFinish();
                }
              }}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#6738DF] px-6 py-3 text-sm font-bold text-white shadow-md shadow-[#6738DF]/25 transition hover:bg-[#5528C8]"
            >
              {step < ONBOARDING_SLIDES.length - 1 ? (
                <>
                  Next Step <ChevronRight className="h-4 w-4" />
                </>
              ) : (
                <>
                  Start Earning with Task Gullak <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AuthModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
}> = ({ isOpen, onClose, onNotify }) => {
  const { users, currentUser, loginWithEmail } = useAppStore();
  const [mode, setMode] = useState<'login' | 'signup' | 'recovery'>('login');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [recoverySent, setRecoverySent] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'recovery') {
      if (!email.trim()) return;
      setRecoverySent(true);
      onNotify(`Password recovery & verification link dispatched to ${email.trim()}`);
      return;
    }
    if (!email.trim()) return;
    loginWithEmail(email, fullName, referralCode);
    onNotify(`Signed in as ${fullName.trim() || email.trim()}`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3">
          <img
            src="/assets/task_gullak_logo.png"
            alt="Task Gullak"
            referrerPolicy="no-referrer"
            className="h-11 w-11 rounded-2xl object-contain"
          />
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
              {mode === 'login'
                ? 'Switch or Sign In Account'
                : mode === 'signup'
                ? 'Create Task Gullak Account'
                : 'Account Recovery & Verification'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Instant wallet sync, referral tracking, and multi-device bulk access
            </p>
          </div>
        </div>

        {/* Quick Demo Profile Switcher */}
        <div className="mt-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wider text-slate-400 uppercase">
              Quick Profile Switcher
            </span>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              Active: {currentUser.fullName}
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {users.map((u) => {
              const avatarObj = AVATAR_OPTIONS.find((a) => a.id === u.avatarId) || AVATAR_OPTIONS[0];
              const isSelected = u.id === currentUser.id;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    loginWithEmail(u.email);
                    onNotify(`Switched to ${u.fullName} (₹${u.walletBalance})`);
                    onClose();
                  }}
                  className={`flex flex-col items-start rounded-2xl border p-3 text-left transition ${
                    isSelected
                      ? 'border-[#6738DF] bg-[#6738DF]/8 dark:border-indigo-400 dark:bg-indigo-950/50'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <img
                      src={avatarObj.url}
                      alt={u.fullName}
                      referrerPolicy="no-referrer"
                      className="h-9 w-9 rounded-full object-cover"
                    />
                    <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      ₹{u.walletBalance}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-1 text-xs font-bold text-slate-900 dark:text-white">
                    {u.fullName}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {u.bulkMode
                      ? `Bulk Approved (${u.bulkDeviceCount} dev)`
                      : u.bulkStatus === 'pending'
                      ? 'Bulk Pending'
                      : 'Standard Earner'}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="mt-6 flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setRecoverySent(false);
            }}
            className={`flex-1 rounded-lg py-2 text-xs font-bold transition ${
              mode === 'login'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setRecoverySent(false);
            }}
            className={`flex-1 rounded-lg py-2 text-xs font-bold transition ${
              mode === 'signup'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            New Account (+₹25 Bonus)
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('recovery');
              setRecoverySent(false);
            }}
            className={`flex-1 rounded-lg py-2 text-xs font-bold transition ${
              mode === 'recovery'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Recovery
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'recovery' && (
            <div className="flex items-center gap-3 rounded-2xl bg-indigo-50/80 p-3.5 dark:bg-indigo-950/40">
              <img
                src="/assets/img_forgot_password.png"
                alt="Recovery"
                referrerPolicy="no-referrer"
                className="h-12 w-12 object-contain"
              />
              <div className="text-xs text-slate-600 dark:text-slate-300">
                Enter your registered email to receive an instant account verification and password reset link.
              </div>
            </div>
          )}

          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Full Name
              </label>
              <div className="relative mt-1">
                <User className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 focus:border-[#6738DF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Email Address
            </label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 focus:border-[#6738DF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Referral Invite Code (Optional — Try <span className="font-mono text-[#6738DF]">TG-SNEH2026</span> for ₹25 bonus)
              </label>
              <div className="relative mt-1">
                <Gift className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-amber-500" />
                <input
                  type="text"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value)}
                  placeholder="e.g. TG-SNEH2026"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 font-mono text-sm text-slate-900 uppercase focus:border-[#6738DF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>
          )}

          {recoverySent && (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>Verification & reset link sent! Check your inbox to complete recovery.</span>
            </div>
          )}

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#6738DF] py-3 text-sm font-bold text-white shadow-md shadow-[#6738DF]/25 transition hover:bg-[#5528C8]"
          >
            {mode === 'login' ? (
              <>
                Sign In to Task Gullak <ArrowRight className="h-4 w-4" />
              </>
            ) : mode === 'signup' ? (
              <>
                Create Account & Claim Bonus <Sparkles className="h-4 w-4" />
              </>
            ) : (
              <>
                Send Verification Link <KeyRound className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export const LegalModal: React.FC<{
  isOpen: boolean;
  initialTab?: 'terms' | 'privacy';
  onClose: () => void;
}> = ({ isOpen, initialTab = 'terms', onClose }) => {
  const [tab, setTab] = useState<'terms' | 'privacy'>(initialTab);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 text-[#6738DF]" />
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Task Gullak Legal & Compliance Policies
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 bg-slate-50 px-6 pt-3 dark:border-slate-800 dark:bg-slate-950/50">
          <button
            onClick={() => setTab('terms')}
            className={`border-b-2 px-4 pb-3 text-xs font-bold transition ${
              tab === 'terms'
                ? 'border-[#6738DF] text-[#6738DF] dark:border-indigo-400 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            Terms & Conditions
          </button>
          <button
            onClick={() => setTab('privacy')}
            className={`border-b-2 px-4 pb-3 text-xs font-bold transition ${
              tab === 'privacy'
                ? 'border-[#6738DF] text-[#6738DF] dark:border-indigo-400 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            Privacy & Data Protection Policy
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {tab === 'terms' ? (
            <>
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
                <h3 className="font-bold text-slate-900 dark:text-white">
                  1. One-Comment One-User Reservation Rule
                </h3>
                <p className="mt-1 text-xs">
                  When you claim a feedback prompt from a Task Gullak campaign pool, that prompt is exclusively reserved for your account during the active countdown timer. If the timer expires before proof upload, the comment is automatically returned to the public pool.
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
                <h3 className="font-bold text-slate-900 dark:text-white">
                  2. 5-Tier Automated Quality Verification
                </h3>
                <p className="mt-1 text-xs">
                  Task Gullak evaluates uploaded proof screenshots against the campaign reference sample and your assigned feedback prompt:
                  <br />• <strong>&gt;95% Match:</strong> 100% full task reward credited immediately.
                  <br />• <strong>90%–95% Match:</strong> 40% partial credit awarded.
                  <br />• <strong>85%–89% Match:</strong> 15% partial credit awarded.
                  <br />• <strong>80%–84% Match:</strong> 10% partial credit awarded.
                  <br />• <strong>&lt;80% Match:</strong> Submission rejected for re-work with zero penalty.
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
                <h3 className="font-bold text-slate-900 dark:text-white">
                  3. Bulk Access Mode & Multi-Device Integrity
                </h3>
                <p className="mt-1 text-xs">
                  Users approved for Bulk Access Mode must use distinct physical devices and accounts for each allocated slot. Uploading duplicate or manipulated screenshots across device slots may result in bulk access revocation.
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
                <h3 className="font-bold text-slate-900 dark:text-white">
                  4. Withdrawals & 5% Lifetime Referral Commission
                </h3>
                <p className="mt-1 text-xs">
                  Verified wallet balances can be withdrawn via UPI once the ₹50 minimum threshold is met. Referrers automatically receive a 5% lifetime bonus calculated from every approved task completed by their referred users.
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
                <h3 className="font-bold text-slate-900 dark:text-white">
                  1. Screenshot Proof & Verification Data
                </h3>
                <p className="mt-1 text-xs">
                  Screenshots uploaded for task verification are used solely to validate completion of the assigned app feedback campaign and calculate your 5-tier accuracy score.
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
                <h3 className="font-bold text-slate-900 dark:text-white">
                  2. UPI & Payout Security
                </h3>
                <p className="mt-1 text-xs">
                  Your saved UPI ID is used strictly for disbursing approved withdrawal requests and recording UTR payment references in your wallet ledger. We never share your contact or payout details with third-party advertisers.
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
                <h3 className="font-bold text-slate-900 dark:text-white">
                  3. Account Deletion & Data Removal
                </h3>
                <p className="mt-1 text-xs">
                  You may request full account removal or unlink referral associations at any time through the Gullak Support Bot or by raising a support ticket.
                </p>
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-200 px-6 py-4 dark:border-slate-800">
          <button
            onClick={onClose}
            className="rounded-xl bg-[#6738DF] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#5528C8]"
          >
            I Understand
          </button>
        </div>
      </div>
    </div>
  );
};

export const MaintenanceBannerGuard: React.FC<{
  onOpenAdmin: () => void;
}> = ({ onOpenAdmin }) => {
  const { maintenance } = useAppStore();

  if (!maintenance.enabled) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/95 p-6 text-center backdrop-blur-md">
      <div className="max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
        <img
          src="/assets/img_maintenance_robot.png"
          alt="System Maintenance"
          referrerPolicy="no-referrer"
          className="mx-auto h-40 w-40 object-contain"
        />
        <div className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-amber-500/15 px-3 py-1 font-mono text-xs font-bold text-amber-400 uppercase">
          <AlertTriangle className="h-3.5 w-3.5" /> Scheduled System Upgrade
        </div>
        <h2 className="mt-3 text-2xl font-extrabold text-white">
          Task Gullak is Under Maintenance
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          {maintenance.message}
        </p>
        <div className="mt-6 border-t border-slate-800 pt-5">
          <button
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
          >
            <Lock className="h-3.5 w-3.5 text-indigo-400" /> Open Admin Console to Disable Maintenance
          </button>
        </div>
      </div>
    </div>
  );
};
