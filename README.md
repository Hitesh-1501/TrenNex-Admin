# TrenNex Admin Studio

**Current C4 quality gate (2026-12-04):** C4.1–C4.5 are locally implemented and the consolidated pre-deployment refinement is locally verified. C4.6 staging deployment and live acceptance remain pending; C and development phase C4 are open. See `CATALOG_C4_REFINEMENT.md`. The C4.5 position immediately below is a historical implementation snapshot.

**Historical C4.5 project position (2026-12-04):** Major milestone **C** remains open. Development phase **C4 — Catalog Management** is at **C4.5**, with product-scoped variant management and guarded publication/archival UI locally implemented after C4.4. C4.2 trusted backend remains undeployed. C4.6 is the combined staging acceptance gate; **D** is the next major milestone. C3 retains conditional staging dashboard acceptance. See `CATALOG_C45_IMPLEMENTATION.md` for exact contracts and limitations. No live C4 catalog operation is claimed.

**C3 acceptance:** The trusted dashboard callable and three indexes are deployed in staging. Backend PR #18 merged as `7437332`; its CI passed 4/4 and the staging workflow passed 5/5 jobs by owner report. Web Admin PR #2 hosted validation passed by owner report; its merge status is unconfirmed. The owner confirmed nine live dashboard/security/Android checks. See `DEVELOPMENT_STATUS.md` for the historical 3 December snapshot, evidence boundaries and remaining limits. Milestone C remains open.

**Historical local C3.3 and C3.2 checkpoints below:** Their undeployed and pending statements describe the 2 December state and are superseded by the C3 acceptance record above.

**Historical C3.3 local implementation (2026-12-02):** Recharts visualizes authorized, validated order activity, exclusive inventory buckets, independent catalog counts and banner activation status. Deterministic insights use those same scoped sections. The chart chunk loads lazily and never fetches independently. Seven- and thirty-day activity is UTC-windowed; order totals and placed COD value remain all-time. Inventory categories reconcile to tracked variants. Text summaries and a daily order table provide alternatives to SVG. The last successful update and an age notice explain snapshot freshness. At this checkpoint, C3.1 remained undeployed and live verification belonged to C3.4.

**Historical C3.2 local implementation (2026-12-02):** Staging Overview now requests the read-only `getAdminDashboard` callable after trusted C2.3 authorization and validates its versioned response. The C3.1 callable and indexes are **not deployed to staging**; until an approved deployment, the staging dashboard reports service unavailable rather than showing sample metrics. The disconnected C1 local preview remains separate. C3 and Milestone C remain open.

The dashboard uses TanStack Query in memory only. Its key includes staging project, UID, grant version, canonical scopes and filters. It has a 60-second stale time, five-minute garbage collection, no focus or mount refetch or polling, at most one transient automatic retry, and manual refresh. Selected filters persist across routine authorization rechecks. Account changes, logout, denial and grant changes remove privileged cache. Confirmed placed COD order value is shown in INR, never as collected revenue; collected payment remains unavailable without a settlement ledger. See [ARCHITECTURE.md](ARCHITECTURE.md) and the backend `ADMIN_DASHBOARD_C31.md` contract.

In **local** mode, TrenNex Admin remains the disconnected C1 design preview. The ignored `.env.local` selects **staging**. C1 and C2.1–C2.3 are complete at their documented acceptance levels. **C2.4 and development phase C2 retain conditional staging monitoring-mode acceptance.** Genuine hosted browser attestation, genuine Android Play Integrity attestation, unverified-traffic investigation, billing review and enforcement readiness remain deferred. C3 is conditionally accepted for its current staging dashboard scope; this is not production readiness.

## Requirements and local development

- Node.js 22.12 or newer (verified locally with Node 24.15.0)
- npm 11 or another npm version compatible with the lockfile

```powershell
npm ci
npm run dev
```

Open the URL reported by Vite, normally `http://127.0.0.1:5173/`. Deep links are handled by the Vite development server.

## Verification

```powershell
npm run typecheck
npm run lint
npm run format
npm test
npm run build
npm audit --audit-level=low
git diff --check
```

Plain `npm test` uses isolated local-preview defaults and explicit staging fixtures. Vitest does not load `.env.local`, so the developer's private preview and App Check selections do not change test behavior. Production builds continue to use the validated runtime environment.

Pull requests targeting `master` run [Web Admin PR validation](.github/workflows/pr-validation.yml) on Ubuntu with Node 22, `npm ci`, all checks above except the local Git diff check, and a disconnected local-preview build. The workflow sets no Firebase identity, private environment file or deployment credential. `npm run format` is a read-only Prettier check; `npm run format:write` is a separate developer command. The workflow has no deploy step. It has not passed on GitHub until a pull request runs it; hosted deployment remains C9 work.

## C2.3 trusted authorization

The web app calls `getAdminSession` in `asia-south1` after Auth identity restoration. The callable accepts `{}` only and returns schema version 1, UID, role `admin`, exact scopes, positive grant version, and verification time. The browser validates the response with Zod and retains it in memory. Routes and sidebar entries use the verified scopes; direct URLs are checked separately. Verification repeats on meaningful token changes, after a hidden tab returns (15-second throttle), and every 45 seconds while active. A check temporarily unmounts protected content. Denial, expiry, malformed response and service outage fail closed; retry and sign-out are available. Revocation detection can take up to the 45-second polling interval while the tab is active; every future privileged backend mutation must check the current grant independently.

Staging Overview uses the deployed C3.1 endpoint through the C3.2 integration and C3.3 charts. Staging Categories, Brands and Products have permission-gated management pages wired to the **undeployed** C4.2 callables; they are locally tested with mocks and cannot be live-verified until C4.6. Product management includes listing, detail, draft metadata, variants and guarded publication/archival controls. Other management routes remain scoped placeholders. Local C1 preview routes remain disconnected. The deployed backend rules deny direct client mutation of admin-managed catalog, inventory, promotions, reviews, banners, orders and catalog media while preserving public catalog reads and customer-owned operations. See `CATALOG_C45_IMPLEMENTATION.md` for feature structure and limitations.

## Architecture

The application uses React, strict TypeScript, Vite, React Router, Tailwind CSS, Lucide icons, selected Radix-backed UI primitives, and self-hosted fonts. `src/app` owns bootstrap and staging-only provider composition. `src/routes/AuthenticationGate.tsx` and `AuthorizationGate.tsx` own the staging identity and permission boundaries after environment validation. `src/features/auth` and `src/features/authorization` are independent feature modules with narrow public exports. `src/lib/firebase/{app,auth,functions}.ts` own lazy SDK initialization. `src/config/navigation.ts` centralizes route permissions. Shared controls remain in `src/components`; `src/styles` centralizes tokens and ordered CSS. Tests live in `src/tests`, including an import-boundary and cycle check. Internal cross-directory imports use `@/`.

Before adding a feature, inspect the source tree and follow the layer and dependency contract in `ARCHITECTURE.md`. Add folders only for real responsibilities and report any deviation.

The local Git repository and npm lockfile are independent of the Android repository. The supplied visual references and architecture SVG remain in the root. The original TN logo is copied from the Android app into `public/brand` and adapted by CSS for the approved palette. C2.3 changed the authorized web and backend source, rules, tests and documentation; Android application source was not changed.

## C2.2 authentication modes (historical checkpoint)

The ignored `.env.local` contains the owner-supplied staging Web app identity and currently selects `VITE_PREVIEW_MODE=staging`. Local mode renders the unchanged C1 routes and never initializes Firebase. Staging mode validates the Web identity first, then lazily initializes only Firebase Auth with browser-session persistence. Invalid configuration fails closed. The staging route tree contains only sign-in, forgot-password and authorization-pending screens; direct URLs to the dashboard, management areas and component library redirect away. A successful sign-in never grants administrator access. No ID or refresh token is managed by application storage, and no other Firebase service is initialized.

Forms use React Hook Form and Zod. Sign-in errors use generic language so they do not reveal whether an email is registered. Password reset uses Firebase's standard email flow and gives the same confirmation for success and an unknown account. Automated tests mock Auth and send no real email. The local C1 `/login` remains a disabled preview; the functional page appears only under an approved staging mode switch.

## Preview routes

| Route                                 | Purpose                                                        | Planned development phase |
| ------------------------------------- | -------------------------------------------------------------- | ------------------------- |
| `/`                                   | Commerce Overview with unavailable metrics                     | C1; real data C3          |
| `/products`, `/categories`, `/brands` | Catalog placeholders                                           | C4                        |
| `/inventory`, `/media`                | Inventory and media placeholders                               | C5                        |
| `/promotions`                         | Promotions placeholder                                         | C6                        |
| `/orders`                             | Orders placeholder                                             | C7                        |
| `/audit`                              | Audit placeholder                                              | C8                        |
| `/components`                         | Interactive component library; linked in sidebar Previews      | C1                        |
| `/login`                              | Nonfunctional visual login preview; linked in sidebar Previews | C2                        |
| `/unauthorized`                       | Authorization state preview                                    | C2                        |
| Any other path                        | Not-found page                                                 | C1                        |

## Environment and security

### C2.4 Web App Check — conditional monitoring acceptance

The staging Web app integrates Firebase App Check with reCAPTCHA Enterprise, displayed in Console as Fraud Defense. The owner reports that the staging Web app is registered with a score-based Web key for `trennex-staging-ebbeb.web.app` and that a private local debug token was registered and verified. The Hosting domain is intended for a future staging deployment; **Hosting deployment and genuine hosted browser attestation are not verified**. App Check enforcement remains disabled. The default example configuration is disabled; this status does not disclose or assert the current private `.env.local` values. To enable a reviewed local session, set `VITE_FIREBASE_APP_CHECK_ENABLED=true`, `VITE_FIREBASE_APP_CHECK_PROVIDER=recaptcha-enterprise`, and `VITE_FIREBASE_APP_CHECK_SITE_KEY` to the genuine **public** Enterprise site key. Use `VITE_FIREBASE_APP_CHECK_DEBUG=false` outside private local debugging. Only literal lowercase `true` or `false` are accepted. Enabled mode requires the exact staging project and Web app ID; a missing key or contradictory settings show a setup error. Local preview stays disconnected regardless of these flags.

App Check starts after the validated Firebase app and before Auth or Functions. The SDK manages callable token attachment and automatic refresh. The development-only status panel distinguishes disabled, initializing, initialized, token available and token unavailable; its deliberate probe checks availability without showing a token. Initialization alone does not prove token acquisition or server acceptance. A transient SDK or token failure reports unavailable and permits Auth and server RBAC to continue in monitoring mode. It never grants administrator access. A retry can occur on the next initialization; a configuration correction requires a page reload.

For **private local debugging only**, run Vite on `localhost` or `127.0.0.1`, select staging, enable App Check with the genuine site key, and explicitly set `VITE_FIREBASE_APP_CHECK_DEBUG=true`. This is accepted only in a Vite development build on a loopback origin with the exact staging Web identity. The development-only module sets the SDK's boolean debug flag before App Check initializes. The owner registered the locally generated token privately for C2.4.3; never copy a token into a `VITE_` variable, repository file, screenshot or application log. Do not add loopback hosts to the real reCAPTCHA allowed domains. Deployable builds reject debug mode and omit the application's debug activation module.

**Recorded staging configuration:** project `trennex-staging-ebbeb`; Web app **TrenNex Admin Staging** (`1:1022979690987:web:75d0db08dca9e46ebd49ae`); score-based Web key; allowed domain `trennex-staging-ebbeb.web.app`; domain verification enabled; CAPTCHA challenges, test key and WAF integration disabled; token TTL one hour; app risk threshold Medium (0.5). The owner reports private debug-token registration and a `getAdminSession` Logs Explorer entry at 12:28:21 IST on December 2, 2026 with App Check **VALID**, Auth **VALID** and “Callable request verification passed.” This verifies that local debug-backed callable request, not genuine hosted reCAPTCHA attestation. Project-wide monitoring showed Firestore 93% verified/7% unverified, Storage 33%/67%, and Authentication 21%/79%; the cause of unverified traffic is unknown. Enforcement stays off for these services and `getAdminSession`, `createOrder`, and `askShoppingAssistant`.

The next review must measure genuine hosted reCAPTCHA attestation, investigate unverified traffic, review reCAPTCHA assessment usage and the staging billing budget, and assess enforcement separately for each service. Genuine Android Play Integrity attestation remains deferred. Do not infer that project-wide metrics are solely Web Admin traffic.

**Rollback:** set `VITE_FIREBASE_APP_CHECK_ENABLED=false` in the ignored local environment and restart Vite. For a future deployed build, rebuild/release only through an approved workflow with the feature disabled. This does not alter Auth or C2.3 authorization. See `ARCHITECTURE.md` and `DEVELOPMENT_STATUS.md` for status and limitations.

`.env.example` keeps `VITE_PREVIEW_MODE=local` and lists commented placeholders for the staging **Web** app: project ID, API key, auth domain, app ID and messaging sender ID. The staging project is `trennex-staging-ebbeb`; production `trennex-ebbeb` is rejected. Local mode never imports or initializes Firebase. The validator requires a consistent staging Web identity before Auth initializes; App Check additionally requires the exact registered Web app ID. The genuine Web API key and private local configuration are not tracked. `.env.local` and other local environment files are ignored.

Vite exposes every `VITE_` value to browser code. A Firebase Web API key is a public project identifier, not a secret or permission grant; never put an Admin SDK credential, service-account key, debug token or private account data in a `VITE_` variable. Do not use the Android `google-services.json` as Web app configuration.

C2.2 authenticated identity only. C2.3 added a deployed staging backend endpoint and separate authorization. The model requires a verified, nonrevoked ID token with server-issued `trennexRole=admin`, an active successful versioned `adminRoleGrants/{uid}` record, and exact scopes. A client-side route check is only a usability control. Future privileged writes need current backend validation and audit records. Android App Check setup and enforcement remain unchanged.

## Staging Firebase Authentication status

The owner registered the staging Web app and supplied its Web identity in ignored `.env.local`. To review it before an approved staging connection:

1. Open Firebase Console and select **trennex-staging-ebbeb**. Confirm the project ID in **Project settings → General** before proceeding.
2. Under **Your apps**, confirm the registered TrenNex Admin **Web** app and review its **SDK setup and configuration → Config** identity against the ignored `.env.local`. Do not copy the Android configuration or guess values.

The owner reports that **Email/Password and Phone** providers are enabled in `trennex-staging-ebbeb`, and **localhost** and **127.0.0.1** are authorized domains. The password reset sender name is **TrenNex Staging**. Firebase rejected a custom reset subject, so the default subject remains; the default Firebase reset handler remains. The owner created a temporary non-admin Auth test account and completed invalid and valid login, Authorization Pending and direct dashboard denial, refresh restoration, logout, and reset followed by login. These are owner-reported live results, separate from mocked automated tests. This web application does not implement Phone sign-in.

The owner should remove the temporary staging Auth test account when it is no longer needed and check for related test data. Enabling Email/Password and Phone is project-wide and affects the Android staging app. Hiding registration in the web UI does **not** prevent account creation through Firebase's public Auth API. Review account provisioning, email-enumeration protection, API-key restrictions, authorized domains and abuse controls before broader access. Session persistence remains browser-session scoped. No administrator grant is implied by a successful login.

The separate Web app is now registered in staging App Check. Its private Web debug token is distinct from Android debug tokens. The C2.1 historical checkpoint changed no provider or enforcement setting.

## Current limits

All local-preview sample table rows are illustrative. The staging dashboard displays validated callable data; its 3 December 2026 figures in `DEVELOPMENT_STATUS.md` are a historical snapshot. Collected payment value is unavailable without a settlement ledger. Actual dashboard latency/billing and larger catalog scalability are unquantified. C2.3 core staging access is owner-accepted, but exact automatic revocation detection time was not measured and a brief login-screen transition during restricted direct navigation needs investigation. No live business management operations exist. API-key restrictions, temporary scoped test account/grant cleanup confirmation, and the project-wide account-creation security policy still need review. C2.4 is conditionally accepted for staging monitoring only; hosted Web attestation, genuine Play Integrity, unverified traffic and enforcement readiness remain open. App Check enforcement is unchanged. Firebase Hosting remains C9 work; production is untouched. The A+B deferrals remain open, and production readiness has not been established.

See [ARCHITECTURE.md](ARCHITECTURE.md), [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), [PLAN.md](PLAN.md), [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md), and [TRENNEX_FEATURE_ROADMAP.md](TRENNEX_FEATURE_ROADMAP.md).
