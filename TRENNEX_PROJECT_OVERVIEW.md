# TrenNex project overview

_Repository audit snapshot: 17 December 2026. This is a handover, not a live service health check._

## Purpose and scope

TrenNex is an Android shopping application and a separate protected Web Admin studio backed by Firebase. The repository roadmap describes it as an engineering portfolio application, not a currently operating commercial store. Customers browse a catalog, search, manage account-scoped cart and wishlist data, select addresses, and place cash-on-delivery (COD) orders. The Admin studio handles trusted catalog, media, inventory and C6 marketing operations. The current development focus is Milestone C, phase C7 (order management, simulated fulfillment and reviews). The larger A–K sequence is summarized in `TRENNEX_CURRENT_STATUS.md`.

## Repositories and runtime boundaries

| Part             | Source                                                                                                     | Actual role                                                                                                               |
| ---------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Android app      | `D:\AndroidStudioProjects\TrenNex\app`                                                                     | Customer UI, local state and Firebase client calls.                                                                       |
| Firebase backend | `D:\AndroidStudioProjects\TrenNex\functions`, `firestore.rules`, `storage.rules`, `firestore.indexes.json` | Trusted callable and trigger operations, authorization, transactions, pricing, inventory, Firestore/Storage access rules. |
| Web Admin        | `D:\web projects\TrenNex-Admin\src`                                                                        | Staging administrator UI, validation, protected routes and calls to trusted Functions.                                    |

Android and Web Admin are separate clients of the **staging Firebase project `trennex-staging-ebbeb`**. The web app does not call the Android app or perform privileged Firestore writes. Firebase Auth identifies users; Cloud Functions verify current admin grants and perform privileged writes. Firebase SDKs attach credentials and App Check tokens where configured. The production project `trennex-ebbeb` is outside the authorized C6 staging release.

## Verified technology stack

**Android:** Kotlin, Android Views/XML and Fragments, Navigation/Safe Args, ViewModel and coroutines. Gradle includes Firebase Auth, Firestore, Functions, Storage, Analytics, Crashlytics and App Check; Room and WorkManager support local state/synchronization; Retrofit/Gson/OkHttp support API integration; Glide handles images. The project uses `:app` as its application module. `ui/`, `viewmodel/`, `repository/`, `data/local/`, `data/model/`, `analytics/`, `appcheck/` and `crash/` are the main source areas. The current staging build requires explicit `-PenableC6MarketingStaging=true` for C6 customer marketing; its release build keeps that flag false.

**Web Admin:** React 19, TypeScript 6, Vite 8, React Router 8, TanStack Query 5, Firebase Web SDK, React Hook Form, Zod, Radix dialog/select/toast, Lucide and Recharts. Styles combine semantic CSS tokens and Tailwind. `src/app` composes routes/providers; `src/features` owns auth, authorization, dashboard, catalog, media, inventory and marketing; `src/lib/firebase` initializes SDKs; `src/components` and `src/styles` own shared presentation. The separate C1 local-preview mode stays disconnected. Staging mode validates the project identity before Firebase initialization.

**Backend:** Node.js 22, JavaScript CommonJS, Firebase Functions v2 and Firebase Admin SDK; Sharp is used for trusted media processing. Firestore is the primary cloud database; Cloud Storage holds media. The exact schema is spread across repository/validation modules and Rules. Key collections visible in current code include `orders`, `products`, `marketingBanners`, `marketingHomeSections`, `coupons`, `couponCodes`, `couponRedemptions`, and legacy `banners`/`homeSections`. Campaigns and other records must be inspected in their repository modules before schema changes. No SQL database or production payment gateway is evidenced in this audit.

## Security and workflow decisions already in place

- An authenticated web user is not automatically an administrator. Trusted session checks require server-issued admin role, active `adminRoleGrants/{uid}`, current grant version and exact scopes. UI route guards are usability controls; backend checks are authoritative.
- Marketing writes use validated, revisioned callables, bounded queries, idempotent operation IDs/reconciliation and audit records. Checkout calculates prices on the server and couples coupon redemption to order creation.
- Admin banner publication requires an approved Media Library asset. Media upload/finalization is a C5 operation; banner management references approved assets rather than uploading an arbitrary image directly.
- Coupon codes are generated by the backend; ordinary list/detail views show masked values. Full-code recovery is constrained to the original operation and time window.
- The Admin visual system is Obsidian & Copper v1.0: light workspace, dark sidebar, TN identity, semantic tokens, focus and reduced-motion support. Do not invent dashboard statistics.
- Staging deployments are gated by reviewed source inventory, CI, protected environment and explicit project selection. Local development, staging and production are distinct; no production release is established here.

## Where to start reading

Read both repositories' `AGENTS.md`, `ARCHITECTURE.md` where present, `PLAN.md`, `DEVELOPMENT_STATUS.md` and `TRENNEX_FEATURE_ROADMAP.md`. For C6, read backend `ADMIN_C6_MARKETING_ARCHITECTURE.md`, `C6.7_FINAL_VERIFICATION_REPORT.md`, the marketing modules, Web `src/features/marketing`, and the Android marketing/Home/checkout paths. Read `TRENNEX_DEVELOPMENT_HISTORY.md`, `TRENNEX_CURRENT_STATUS.md` and `TRENNEX_C7_IMPLEMENTATION_PLAN.md` next. Historical headings in older documents describe their date, not necessarily the current state.
