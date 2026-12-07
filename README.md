# Task Gullak — Verified Micro-Task & App Feedback Rewards Platform

Task Gullak is a verified micro-task and app feedback rewards web application built with **React 19**, **TypeScript**, **Vite 6**, and **Tailwind CSS v4**.

## Key Features

- **Live One-Comment One-User Feedback Pool**: Users claim a unique review prompt from the campaign's feedback bank with an active countdown timer (`mm:ss`). Expired claims automatically return to the public pool.
- **5-Tier Instant Quality Verification**: Automated accuracy scoring compares uploaded proof screenshots against the campaign reference sample and assigned comment:
  - **>95% Match**: 100% Full Reward credited immediately
  - **90%–95% Match**: 40% Partial Credit
  - **85%–89% Match**: 15% Partial Credit
  - **80%–84% Match**: 10% Partial Credit
  - **<80% Match**: Marked for re-work with zero penalty
- **Multi-Device Bulk Access Mode**: Approved Bulk Partners can reserve up to 100 device comment slots simultaneously and upload device-specific proof screenshots sequentially.
- **Daily Gullak Lucky Spin Wheel**: Interactive 8-slice reward wheel with instant wallet cash credits and daily streak tracking.
- **5% Lifetime Refer & Earn**: Automatic 5% lifetime referral commission credited whenever a referred user completes an approved task.
- **UPI Wallet & Passbook Ledger**: Instant withdrawal requests (`₹50` minimum) with UTR payment tracking.
- **Gullak Support Bot & Helpdesk**: Interactive diagnostic bot supporting wallet checks, referral unlinking, notification toggles, and official support tickets.
- **Integrated Operations & Admin Console**: Manage campaigns, bulk-add feedback prompts, restrict users per campaign, review proofs, approve Bulk Mode limits, disburse UPI payouts with UTR references, dispatch push broadcasts, and toggle Maintenance Mode.

## Development

```bash
npm install
npm run dev
```

## Production Build & Type Check

```bash
npm run lint
npm run build
```