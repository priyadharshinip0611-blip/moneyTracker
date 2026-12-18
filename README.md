# DuoTrack — Shared Personal Finance & Expense Tracker

DuoTrack is a private, real-time personal finance and expense tracking web application built specifically for two partners. Each person maintains their own account, login credentials, dashboard, transactions, budgets, categories, and settings — and can link with their partner via a private one-time invitation code (`DUO-XXXX`) to view each other's financial activities, combined totals, split settlements, and shared savings goals in real time.

## Architecture & Free-Tier Design (Firebase Spark Plan)

DuoTrack is engineered to run **100% within Firebase's free Spark Plan** (no paid Blaze Cloud Functions required):
- **Authentication**: Firebase Auth (Email/Password, Google Sign-In, Password Reset).
- **Database**: Cloud Firestore with persistent offline local cache (`persistentLocalCache`) and real-time `onSnapshot` listeners.
- **Security**: Strict `firestore.rules` enforce that:
  - Users can only create, edit, or delete their own personal records (`ownerUid == request.auth.uid`).
  - Only members listed in an active `couples/{coupleId}` space can read each other's transactions, categories, budgets, and goals.
  - Shared savings goals allow contributions from both partners.
  - Invite codes (`invites/{code}`) are single-use, time-limited, and never listable.
- **Hosting**: Static Vite SPA ready for Firebase Hosting, Vercel, Cloudflare Pages, or Netlify free tiers.

## Local Setup

1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Copy `.env.example` to `.env` and fill in your Firebase Web App credentials (or paste them directly in the app's **Connect Firebase** dialog):
   ```bash
   cp .env.example .env
   ```
3. Start development server:
   ```bash
   pnpm dev
   ```
4. Run tests and production build:
   ```bash
   pnpm test
   pnpm build
   ```

## Deploying Firebase Rules & Hosting (Free Spark Plan)

1. In [Firebase Console](https://console.firebase.google.com/), create a project (Spark Free Plan).
2. Enable **Authentication** → Sign-in methods: **Email/Password** (and optionally **Google**).
3. Create a **Cloud Firestore** database in production mode.
4. Copy the contents of [`firestore.rules`](./firestore.rules) into **Firestore → Rules** and click **Publish** (or deploy via Firebase CLI: `npx firebase-tools deploy --only firestore:rules,hosting`).

## Local Multi-Tab Sandbox Mode

If you want to test DuoTrack before creating a Firebase project, click **Try Local Multi-Tab Sandbox** on the login screen. Open two browser tabs, register Partner A in Tab 1 and Partner B in Tab 2, generate an invitation code in Tab 1, redeem it in Tab 2, and watch real-time sync across tabs!
