# TrenNex Admin Studio

In **local** mode, TrenNex Admin remains the disconnected C1 design preview. The ignored `.env.local` currently selects **staging**. C2.2 authentication is functionally accepted on owner-reported live tests. **C2.3 is completed: staging core acceptance passed, with documented limitations.** Backend PR #17 was merged and its staging deployment workflow passed; the owner reports successful live authorization, revocation and Android customer regressions. **C2.4.1 Web App Check is implemented locally, but live attestation and all C2.4 acceptance remain pending.** This is not a production-readiness or comprehensive security claim.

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
git diff --check
```

The C1 preview tests expect local mode. When the ignored `.env.local` selects staging, set a process-only `VITE_PREVIEW_MODE=local` override for `npm test`; the saved file does not need to change. The plain test command inherits staging mode and fails those preview assertions.

## C2.3 trusted authorization

The web app calls `getAdminSession` in `asia-south1` after Auth identity restoration. The callable accepts `{}` only and returns schema version 1, UID, role `admin`, exact scopes, positive grant version, and verification time. The browser validates the response with Zod and retains it in memory. Routes and sidebar entries use the verified scopes; direct URLs are checked separately. Verification repeats on meaningful token changes, after a hidden tab returns (15-second throttle), and every 45 seconds while active. A check temporarily unmounts protected content. Denial, expiry, malformed response and service outage fail closed; retry and sign-out are available. Revocation detection can take up to the 45-second polling interval while the tab is active; every future privileged backend mutation must check the current grant independently.

Staging overview and management routes are empty, scoped placeholders, with no business data or actions. Local C1 preview routes remain disconnected. The deployed backend rules deny direct client mutation of admin-managed catalog, inventory, promotions, reviews, banners, orders and catalog media while preserving public catalog reads and customer-owned operations. The owner verified a catalog-only grant, restricted navigation, revocation and later restoration of all seven scopes. See the backend repository's `ADMIN_AUTHORIZATION_C23.md` for the callable contract, provisioning model and acceptance record.

## Architecture

The application uses React, strict TypeScript, Vite, React Router, Tailwind CSS, Lucide icons, selected Radix-backed UI primitives, and self-hosted fonts. `src/app` owns bootstrap and staging-only provider composition. `src/routes/AuthenticationGate.tsx` and `AuthorizationGate.tsx` own the staging identity and permission boundaries after environment validation. `src/features/auth` and `src/features/authorization` are independent feature modules with narrow public exports. `src/lib/firebase/{app,auth,functions}.ts` own lazy SDK initialization. `src/config/navigation.ts` centralizes route permissions. Shared controls remain in `src/components`; `src/styles` centralizes tokens and ordered CSS. Tests live in `src/tests`, including an import-boundary and cycle check. Internal cross-directory imports use `@/`.

Before adding a feature, inspect the source tree and follow the layer and dependency contract in `ARCHITECTURE.md`. Add folders only for real responsibilities and report any deviation.

The local Git repository and npm lockfile are independent of the Android repository. The supplied visual references and architecture SVG remain in the root. The original TN logo is copied from the Android app into `public/brand` and adapted by CSS for the approved palette. C2.3 changed the authorized web and backend source, rules, tests and documentation; Android application source was not changed.

## C2.2 authentication modes (historical checkpoint)

The ignored `.env.local` contains the owner-supplied staging Web app identity and currently selects `VITE_PREVIEW_MODE=staging`. Local mode renders the unchanged C1 routes and never initializes Firebase. Staging mode validates the Web identity first, then lazily initializes only Firebase Auth with browser-session persistence. Invalid configuration fails closed. The staging route tree contains only sign-in, forgot-password and authorization-pending screens; direct URLs to the dashboard, management areas and component library redirect away. A successful sign-in never grants administrator access. No ID or refresh token is managed by application storage, and no other Firebase service is initialized.

Forms use React Hook Form and Zod. Sign-in errors use generic language so they do not reveal whether an email is registered. Password reset uses Firebase's standard email flow and gives the same confirmation for success and an unknown account. Automated tests mock Auth and send no real email. The local C1 `/login` remains a disabled preview; the functional page appears only under an approved staging mode switch.

## Preview routes

| Route                                 | Purpose                                                        | Planned milestone |
| ------------------------------------- | -------------------------------------------------------------- | ----------------- |
| `/`                                   | Commerce Overview with unavailable metrics                     | C1; real data C3  |
| `/products`, `/categories`, `/brands` | Catalog placeholders                                           | C4                |
| `/inventory`, `/media`                | Inventory and media placeholders                               | C5                |
| `/promotions`                         | Promotions placeholder                                         | C6                |
| `/orders`                             | Orders placeholder                                             | C7                |
| `/audit`                              | Audit placeholder                                              | C8                |
| `/components`                         | Interactive component library; linked in sidebar Previews      | C1                |
| `/login`                              | Nonfunctional visual login preview; linked in sidebar Previews | C2                |
| `/unauthorized`                       | Authorization state preview                                    | C2                |
| Any other path                        | Not-found page                                                 | C1                |

## Environment and security

### C2.4.1 Web App Check monitoring foundation

The staging Web app can use Firebase App Check with reCAPTCHA Enterprise. It is **disabled by default**. The ignored `.env.local` has not been changed to enable it; no live attestation is claimed. Copy the variable names from `.env.example` only after owner-controlled C2.4.2 Console setup. Set `VITE_FIREBASE_APP_CHECK_ENABLED=true`, `VITE_FIREBASE_APP_CHECK_PROVIDER=recaptcha-enterprise`, and `VITE_FIREBASE_APP_CHECK_SITE_KEY` to the genuine **public** Enterprise site key. `VITE_FIREBASE_APP_CHECK_DEBUG=false` is the normal value. Only literal lowercase `true` or `false` are accepted. Enabled mode requires the exact staging project and Web app ID; a missing key or contradictory settings show a setup error. Local preview stays disconnected regardless of these flags.

App Check starts after the validated Firebase app and before Auth or Functions. The SDK manages callable token attachment and automatic refresh. The development-only status panel distinguishes disabled, initializing, initialized, token available and token unavailable; its deliberate probe checks availability without showing a token. Initialization alone does not prove token acquisition or server acceptance. A transient SDK or token failure reports unavailable and permits Auth and server RBAC to continue in monitoring mode. It never grants administrator access. A retry can occur on the next initialization; a configuration correction requires a page reload.

For **local debug provisioning only**, run Vite on `localhost` or `127.0.0.1`, select staging, enable App Check with the genuine site key, and explicitly set `VITE_FIREBASE_APP_CHECK_DEBUG=true`. This is accepted only in a Vite development build on a loopback origin with the exact staging Web identity. The development-only module sets the SDK's boolean debug flag before App Check initializes. The Firebase SDK may log its generated debug token in the browser console; handle that token privately and register it manually only in the later owner-approved C2.4.3 step. Never copy it into a `VITE_` variable, a repository file, a screenshot, or application logs. Do not add loopback hosts to the real reCAPTCHA allowed domains. Deployable builds reject debug mode and omit the application's debug activation module.

**C2.4.2 owner Console preparation:** confirm `trennex-staging-ebbeb` and Web app `1:1022979690987:web:75d0db08dca9e46ebd49ae`; create a reCAPTCHA Enterprise site key for the actual staging Web hostnames, excluding loopback; register the Web app and key in Firebase App Check; review the existing staging billing budget and possible reCAPTCHA assessment costs; leave enforcement off for Firestore, Storage, Authentication, `getAdminSession`, `createOrder`, and `askShoppingAssistant`. Observe real token metrics and verify attestation, Auth, RBAC, callable compatibility and Android/customer regressions before any enforcement proposal. No Console work or live token registration is part of C2.4.1.

**Rollback:** set `VITE_FIREBASE_APP_CHECK_ENABLED=false` in the ignored local environment and restart Vite. For a future deployed build, rebuild/release only through an approved workflow with the feature disabled. This does not alter Auth or C2.3 authorization. See `ARCHITECTURE.md` and `DEVELOPMENT_STATUS.md` for status and limitations.

`.env.example` keeps `VITE_PREVIEW_MODE=local` and lists commented placeholders for the staging **Web** app: project ID, API key, auth domain, app ID and messaging sender ID. The staging project is `trennex-staging-ebbeb`; production `trennex-ebbeb` is rejected. Local mode never imports or initializes Firebase. The validator requires an internally consistent staging Web identity before the C2.2 Auth service can initialize. No actual Web config values are in tracked files. `.env.local` and other local environment files are ignored.

Vite exposes every `VITE_` value to browser code. A Firebase Web API key is a public project identifier, not a secret or permission grant; never put an Admin SDK credential, service-account key, debug token or private account data in a `VITE_` variable. Do not use the Android `google-services.json` as Web app configuration.

C2.2 authenticated identity only. C2.3 added a deployed staging backend endpoint and separate authorization. The model requires a verified, nonrevoked ID token with server-issued `trennexRole=admin`, an active successful versioned `adminRoleGrants/{uid}` record, and exact scopes. A client-side route check is only a usability control. Future privileged writes need current backend validation and audit records. Android App Check setup and enforcement remain unchanged.

## Staging Firebase Authentication status

The owner registered the staging Web app and supplied its Web identity in ignored `.env.local`. To review it before an approved staging connection:

1. Open Firebase Console and select **trennex-staging-ebbeb**. Confirm the project ID in **Project settings → General** before proceeding.
2. Under **Your apps**, confirm the registered TrenNex Admin **Web** app and review its **SDK setup and configuration → Config** identity against the ignored `.env.local`. Do not copy the Android configuration or guess values.

The owner reports that **Email/Password and Phone** providers are enabled in `trennex-staging-ebbeb`, and **localhost** and **127.0.0.1** are authorized domains. The password reset sender name is **TrenNex Staging**. Firebase rejected a custom reset subject, so the default subject remains; the default Firebase reset handler remains. The owner created a temporary non-admin Auth test account and completed invalid and valid login, Authorization Pending and direct dashboard denial, refresh restoration, logout, and reset followed by login. These are owner-reported live results, separate from mocked automated tests. This web application does not implement Phone sign-in.

The owner should remove the temporary staging Auth test account when it is no longer needed and check for related test data. Enabling Email/Password and Phone is project-wide and affects the Android staging app. Hiding registration in the web UI does **not** prevent account creation through Firebase's public Auth API. Review account provisioning, email-enumeration protection, API-key restrictions, authorized domains and abuse controls before broader access. Session persistence remains browser-session scoped. No administrator grant is implied by a successful login.

For later Web App Check approval, register the **separate Web app** in App Check with an appropriate Web provider such as reCAPTCHA Enterprise, configure its staging domains and site key, observe metrics and quota, and decide enforcement only after the deferred A+B verification work. Do not use Android debug tokens. No App Check provider, token or enforcement setting was changed in C2.1.

## Current limits

All sample table rows are illustrative. No live sales, order, customer or inventory figures appear. C2.3 core staging access is owner-accepted, but exact automatic revocation detection time was not measured and a brief login-screen transition during restricted direct navigation needs investigation. No live business management operations exist. API-key restrictions and the project-wide account-creation security policy still need review. C2.4 Web App Check is next; enforcement is disabled and not approved. The A+B deferrals remain open, and production readiness has not been established. This documentation update makes no source, Firebase, Android application, credential, permission, commit or push change.

See [ARCHITECTURE.md](ARCHITECTURE.md), [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), [PLAN.md](PLAN.md), [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md), and [TRENNEX_FEATURE_ROADMAP.md](TRENNEX_FEATURE_ROADMAP.md).
