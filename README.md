# TrenNex Admin Studio

In **local** mode, TrenNex Admin remains the disconnected C1 design preview. The ignored `.env.local` currently selects **staging**. C2.2 authentication is functionally accepted on owner-reported live tests. C2.3 is locally implemented: staging now requires a trusted `getAdminSession` response before mounting the administrator workspace. The backend callable and hardened rules are local source only; live staging authorization is not yet accepted or deployed.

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

## C2.3 local authorization

The web app calls `getAdminSession` in `asia-south1` after Auth identity restoration. The callable accepts `{}` only and returns schema version 1, UID, role `admin`, exact scopes, positive grant version, and verification time. The browser validates the response with Zod and retains it in memory. Routes and sidebar entries use the verified scopes; direct URLs are checked separately. Verification repeats on meaningful token changes, after a hidden tab returns (15-second throttle), and every 45 seconds while active. A check temporarily unmounts protected content. Denial, expiry, malformed response and service outage fail closed; retry and sign-out are available. Revocation detection can take up to the 45-second polling interval while the tab is active; every future privileged backend mutation must check the current grant independently.

Staging overview and management routes are empty, scoped placeholders, with no business data or actions. Local C1 preview routes remain disconnected. The backend rules now deny direct client mutation of admin-managed catalog, inventory, promotions, reviews, banners, orders and catalog media while preserving public catalog reads and customer-owned operations. These local rule changes must be deployed before the web app is used for live staging authorization. See [ADMIN_AUTHORIZATION_C23.md](ADMIN_AUTHORIZATION_C23.md) in the backend repository for the callable contract and operator runbook.

## Architecture

The application uses React, strict TypeScript, Vite, React Router, Tailwind CSS, Lucide icons, selected Radix-backed UI primitives, and self-hosted fonts. `src/app` owns bootstrap and staging-only provider composition. `src/routes/AuthenticationGate.tsx` owns the staging route boundary and loads lazily after environment validation. `src/features/auth` has separate pages, forms, context, hook, service, schema, types and error utility; its `index.ts` exposes the narrow route/provider contract. `src/lib/firebase/app.ts` and `auth.ts` own lazy SDK initialization. Shared controls remain in `src/components`; `src/styles` centralizes tokens and ordered CSS. Tests live in `src/tests`, including an import-boundary and cycle check. Internal cross-directory imports use `@/`.

Before adding a feature, inspect the source tree and follow the layer and dependency contract in `ARCHITECTURE.md`. Add folders only for real responsibilities and report any deviation.

The local Git repository and npm lockfile are independent of the Android repository. The supplied visual references and architecture SVG remain in the root. The original TN logo is copied from the Android app into `public/brand` and adapted by CSS for the approved palette. C2.3 changed only the authorized backend Functions, rules, emulator tests and documentation; Android application source was not changed.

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

`.env.example` keeps `VITE_PREVIEW_MODE=local` and lists commented placeholders for the staging **Web** app: project ID, API key, auth domain, app ID and messaging sender ID. The staging project is `trennex-staging-ebbeb`; production `trennex-ebbeb` is rejected. Local mode never imports or initializes Firebase. The validator requires an internally consistent staging Web identity before the C2.2 Auth service can initialize. No actual Web config values are in tracked files. `.env.local` and other local environment files are ignored.

Vite exposes every `VITE_` value to browser code. A Firebase Web API key is a public project identifier, not a secret or permission grant; never put an Admin SDK credential, service-account key, debug token or private account data in a `VITE_` variable. Do not use the Android `google-services.json` as Web app configuration.

C2.2 authenticated identity only. C2.3 now adds a local, undeployed backend endpoint and separate authorization. The model requires a verified, nonrevoked ID token with server-issued `trennexRole=admin`, an active successful versioned `adminRoleGrants/{uid}` record, and exact scopes. A client-side route check is only a usability control. Future privileged writes need current backend validation and audit records. Android App Check setup and enforcement remain unchanged.

## Staging Firebase Authentication status

The owner registered the staging Web app and supplied its Web identity in ignored `.env.local`. To review it before an approved staging connection:

1. Open Firebase Console and select **trennex-staging-ebbeb**. Confirm the project ID in **Project settings → General** before proceeding.
2. Under **Your apps**, confirm the registered TrenNex Admin **Web** app and review its **SDK setup and configuration → Config** identity against the ignored `.env.local`. Do not copy the Android configuration or guess values.

The owner reports that **Email/Password and Phone** providers are enabled in `trennex-staging-ebbeb`, and **localhost** and **127.0.0.1** are authorized domains. The password reset sender name is **TrenNex Staging**. Firebase rejected a custom reset subject, so the default subject remains; the default Firebase reset handler remains. The owner created a temporary non-admin Auth test account and completed invalid and valid login, Authorization Pending and direct dashboard denial, refresh restoration, logout, and reset followed by login. These are owner-reported live results, separate from mocked automated tests. This web application does not implement Phone sign-in.

The owner should remove the temporary staging Auth test account when it is no longer needed and check for related test data. Enabling Email/Password and Phone is project-wide and affects the Android staging app. Hiding registration in the web UI does **not** prevent account creation through Firebase's public Auth API. Review account provisioning, email-enumeration protection, API-key restrictions, authorized domains and abuse controls before broader access. Session persistence remains browser-session scoped. No administrator grant is implied by a successful login.

For later Web App Check approval, register the **separate Web app** in App Check with an appropriate Web provider such as reCAPTCHA Enterprise, configure its staging domains and site key, observe metrics and quota, and decide enforcement only after the deferred A+B verification work. Do not use Android debug tokens. No App Check provider, token or enforcement setting was changed in C2.1.

## Current limits

All sample table rows are illustrative. No live sales, order, customer or inventory figures appear. C2.2 is functionally accepted on owner-reported live staging tests, but Codex did not independently repeat them. The trusted administrator session endpoint and rule changes exist locally but are not deployed, so live staging management remains unavailable. API-key restrictions and the project-wide account-creation security policy still need review. No deployment, Android application source edit, commit or push is part of this work.

See [ARCHITECTURE.md](ARCHITECTURE.md), [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), [PLAN.md](PLAN.md), [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md), and [TRENNEX_FEATURE_ROADMAP.md](TRENNEX_FEATURE_ROADMAP.md).
