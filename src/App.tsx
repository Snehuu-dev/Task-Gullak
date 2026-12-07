import React, { useState } from 'react';
import {
  Bell,
  Moon,
  Sun,
  Shield,
  Compass,
  Layers,
  CheckSquare,
  Wallet,
  User,
  X,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { AppStoreProvider, useAppStore } from './store/AppStoreContext';
import {
  OnboardingModal,
  AuthModal,
  LegalModal,
  MaintenanceBannerGuard,
} from './components/AuthOnboardingModals';
import { SpinWheelModal } from './components/SpinWheelModal';
import { TasksView, BulkModeView } from './components/TasksAndBulkView';
import {
  SubmissionsView,
  WalletView,
  ProfileAndSupportView,
} from './components/UserTabsView';
import { AdminPanelView } from './components/AdminPanelView';
import { AVATAR_OPTIONS } from './types/models';

type UserTab = 'offers' | 'bulk' | 'submissions' | 'wallet' | 'profile';

const TaskGullakShell: React.FC = () => {
  const {
    currentUser,
    broadcasts,
    darkMode,
    setDarkMode,
    dismissNotification,
    hasSeenOnboarding,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<UserTab>('offers');
  const [isAdminView, setIsAdminView] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(!hasSeenOnboarding);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showSpinModal, setShowSpinModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [legalModalState, setLegalModalState] = useState<{
    open: boolean;
    tab: 'terms' | 'privacy';
  }>({ open: false, tab: 'terms' });

  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const activeNotifications = broadcasts.filter(
    (b) =>
      b.active &&
      (b.targetUserId === 'all' || b.targetUserId === currentUser.id) &&
      !currentUser.dismissedNotificationIds.includes(b.id)
  );

  const currentAvatar =
    AVATAR_OPTIONS.find((a) => a.id === currentUser.avatarId) || AVATAR_OPTIONS[0];

  const navTabs: { id: UserTab; label: string; icon: React.ReactNode }[] = [
    { id: 'offers', label: 'Offers', icon: <Compass className="h-4 w-4" /> },
    { id: 'bulk', label: 'Bulk Mode', icon: <Layers className="h-4 w-4" /> },
    { id: 'submissions', label: 'Submissions', icon: <CheckSquare className="h-4 w-4" /> },
    { id: 'wallet', label: 'Wallet', icon: <Wallet className="h-4 w-4" /> },
    { id: 'profile', label: 'Refer & Profile', icon: <User className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#F6F5FA] text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      {/* Top 3-Zone Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          {/* Zone 1: Brand Identity */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setIsAdminView(false);
                setActiveTab('offers');
              }}
              className="flex items-center gap-2.5 text-left"
            >
              <img
                src="/assets/task_gullak_logo.png"
                alt="Task Gullak"
                referrerPolicy="no-referrer"
                className="h-10 w-10 rounded-2xl object-contain shadow-xs"
              />
              <div>
                <span className="block text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                  Task Gullak
                </span>
                <span className="block font-mono text-[10px] font-bold tracking-wider text-[#6738DF] uppercase dark:text-indigo-400">
                  VERIFIED REWARDS
                </span>
              </div>
            </button>
          </div>

          {/* Zone 2: Center Navigation Links (Max 5) */}
          {!isAdminView && (
            <nav className="hidden items-center gap-1 md:flex">
              {navTabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    activeTab === tab.id
                      ? 'bg-[#6738DF] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              ))}
            </nav>
          )}

          {/* Zone 3: Account Switcher, Utilities & Primary CTA */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowOnboarding(true)}
              title="App Tour"
              className="hidden rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 sm:inline-flex dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              How It Works
            </button>

            <button
              onClick={() => setShowNotifications((s) => !s)}
              aria-label="Notifications"
              className="relative rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Bell className="h-4 w-4" />
              {activeNotifications.length > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 font-mono text-[10px] font-bold text-white">
                  {activeNotifications.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setDarkMode(!darkMode)}
              aria-label="Toggle theme"
              className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              onClick={() => setShowAuthModal(true)}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 py-1 pr-3 pl-1.5 text-left transition hover:border-[#6738DF] dark:border-slate-800 dark:bg-slate-800/80"
            >
              <img
                src={currentAvatar.url}
                alt={currentUser.fullName}
                referrerPolicy="no-referrer"
                className="h-7 w-7 rounded-full object-cover"
              />
              <div className="hidden sm:block">
                <p className="max-w-24 truncate text-[11px] font-bold text-slate-900 dark:text-white">
                  {currentUser.fullName.split(' ')[0]}
                </p>
                <p className="font-mono text-[10px] font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
                  ₹{currentUser.walletBalance}
                </p>
              </div>
            </button>

            {/* Primary CTA: Switch User App / Admin Console */}
            <button
              onClick={() => setIsAdminView((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold shadow-xs transition ${
                isAdminView
                  ? 'bg-[#6738DF] text-white hover:bg-[#5528C8]'
                  : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500'
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              <span>{isAdminView ? 'User App' : 'Admin Console'}</span>
            </button>
          </div>
        </div>

        {/* Mobile Bottom-style Sub-Nav Row */}
        {!isAdminView && (
          <div className="flex items-center justify-around border-t border-slate-200/70 bg-white px-2 py-1.5 md:hidden dark:border-slate-800 dark:bg-slate-900">
            {navTabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  activeTab === tab.id
                    ? 'text-[#6738DF] dark:text-indigo-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Notifications Popover Drawer */}
      {showNotifications && (
        <div className="fixed top-16 right-4 z-50 w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Gullak Announcements ({activeNotifications.length})
            </h3>
            <button
              onClick={() => setShowNotifications(false)}
              className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 max-h-72 space-y-2.5 overflow-y-auto">
            {activeNotifications.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                All caught up! No unread announcements.
              </p>
            ) : (
              activeNotifications.map((bc) => (
                <div
                  key={bc.id}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800/60"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-extrabold text-slate-900 dark:text-white">{bc.title}</p>
                    <button
                      onClick={() => dismissNotification(bc.id)}
                      className="text-[10px] font-semibold text-slate-400 hover:text-slate-700"
                    >
                      Dismiss
                    </button>
                  </div>
                  <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
                    {bc.message}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Toast Notification Banner */}
      {toastMsg && (
        <div className="fixed right-5 bottom-5 z-50 flex items-center gap-2.5 rounded-2xl border border-emerald-500/30 bg-slate-900 px-4 py-3 text-xs font-bold text-white shadow-2xl dark:bg-indigo-950">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Main Content Container */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {isAdminView ? (
          <AdminPanelView onExitAdmin={() => setIsAdminView(false)} onNotify={notify} />
        ) : (
          <>
            {activeTab === 'offers' && (
              <TasksView
                onOpenSpinWheel={() => setShowSpinModal(true)}
                onSwitchTab={(t) => setActiveTab(t)}
                onNotify={notify}
              />
            )}
            {activeTab === 'bulk' && (
              <BulkModeView
                onNotify={notify}
                onOpenAdmin={() => setIsAdminView(true)}
              />
            )}
            {activeTab === 'submissions' && <SubmissionsView />}
            {activeTab === 'wallet' && <WalletView onNotify={notify} />}
            {activeTab === 'profile' && (
              <ProfileAndSupportView
                onNotify={notify}
                onOpenLegal={(tab) => setLegalModalState({ open: true, tab })}
              />
            )}
          </>
        )}
      </main>

      {/* Modals & Guards */}
      {!isAdminView && (
        <MaintenanceBannerGuard onOpenAdmin={() => setIsAdminView(true)} />
      )}

      <OnboardingModal
        isOpen={showOnboarding}
        onClose={() => setShowOnboarding(false)}
      />

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onNotify={notify}
      />

      <SpinWheelModal
        isOpen={showSpinModal}
        onClose={() => setShowSpinModal(false)}
        onNotify={notify}
      />

      <LegalModal
        isOpen={legalModalState.open}
        initialTab={legalModalState.tab}
        onClose={() => setLegalModalState((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
};

export function App() {
  return (
    <AppStoreProvider>
      <TaskGullakShell />
    </AppStoreProvider>
  );
}

export default App;
