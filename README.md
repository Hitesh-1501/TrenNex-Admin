# TrenNex Admin Studio

Milestone C1 is a **local, disconnected web preview** of the future protected TrenNex admin application. C2.1 adds a dormant Firebase Web SDK foundation for the approved staging project. The current UI is still unauthenticated, makes no Firebase calls, and cannot read or change Firebase data.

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

## Architecture

The application uses React, strict TypeScript, Vite, React Router, Tailwind CSS, Lucide icons, selected Radix-backed UI primitives, and self-hosted fonts. `src/app` owns bootstrap and route composition; `src/layouts` holds the responsive shell; `src/routes` owns the navigation model; `src/features` contains the overview, placeholders, login preview, and component library. Shared controls live in `src/components/ui`, `forms`, `feedback`, and `navigation`. `src/styles` centralizes tokens, typography, and ordered presentation styles. `src/config/environment.ts` keeps the rendered app disconnected and validates future staging configuration. `src/lib/firebase/app.ts` provides a lazy initializer that the current bootstrap never calls. Tests live in `src/tests`. Internal cross-directory imports use the `@/` alias.

The local Git repository and npm lockfile are independent of the Android repository. The supplied visual references and architecture SVG remain in the root. The original TN logo is copied from the Android app into `public/brand` and adapted by CSS for the approved palette. No Android file was changed.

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

`.env.example` keeps `VITE_PREVIEW_MODE=local` and lists commented placeholders for the future staging **Web** app: project ID, API key, auth domain, app ID and messaging sender ID. The staging project is `trennex-staging-ebbeb`; production `trennex-ebbeb` is rejected. Local mode never imports or initializes Firebase. The validator requires an internally consistent staging Web identity before the initializer can run, but C2.1 never invokes it from the UI. No actual Web config values are in this repository. `.env.local` and other local environment files are ignored.

Vite exposes every `VITE_` value to browser code. A Firebase Web API key is a public project identifier, not a secret or permission grant; never put an Admin SDK credential, service-account key, debug token or private account data in a `VITE_` variable. Do not use the Android `google-services.json` as Web app configuration.

C2.2 and C2.3 require separate authorization: the existing backend has the B5 helper but no exported administrator session endpoint. The model requires a verified, nonrevoked ID token with server-issued `trennexRole=admin`, an active successful versioned `adminRoleGrants/{uid}` record, and an exact permission scope. A client-side role check is only a usability hint. Privileged writes need trusted validation and audit records. See `ARCHITECTURE.md` for the proposed endpoint and direct-rule hardening findings. Android App Check setup and enforcement remain unchanged.

## Owner Firebase Console preparation (staging only)

No Web app registration or Firebase settings were changed during C2.1. To supply the Web identity for a later approved staging connection:

1. Open Firebase Console and select **trennex-staging-ebbeb**. Confirm the project ID in **Project settings → General** before proceeding.
2. Under **Your apps**, check whether a dedicated TrenNex Admin **Web** app already exists. If not, choose **Add app → Web (`</>`)**, give it a staging-specific nickname such as **TrenNex Admin Staging**, and register it. Hosting setup is unnecessary for C2.1.
3. Open that Web app's **SDK setup and configuration → Config**. Copy its `apiKey`, `authDomain`, `projectId`, `appId` and `messagingSenderId` values. Keep them outside Git; use an ignored `.env.local` only when a later milestone explicitly enables staging. Do not copy the Android configuration or guess values.

For later C2.2 approval, review **Authentication → Sign-in method** for Email/Password, and **Authentication → Settings → Authorized domains** for localhost and the approved staging admin hostname only. Review the password-reset email template and its authorized action URL before implementing reset. The proposed administrator policy is session-scoped browser persistence, explicit sign-out, and no locally stored role/grant snapshot. These are preparation decisions, not settings changed by this repository.

For later Web App Check approval, register the **separate Web app** in App Check with an appropriate Web provider such as reCAPTCHA Enterprise, configure its staging domains and site key, observe metrics and quota, and decide enforcement only after the deferred A+B verification work. Do not use Android debug tokens. No App Check provider, token or enforcement setting was changed in C2.1.

## Current limits

All sample table rows are explicitly illustrative component patterns. No live sales, order, customer, or inventory figures appear. Buttons in the component library demonstrate only local state. The login preview has disabled fields and no sign-in action. C2.1 adds no real Auth, data access, App Check enforcement, deployment, Android edits, commit, or push.

See [ARCHITECTURE.md](ARCHITECTURE.md), [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), [PLAN.md](PLAN.md), [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md), and [TRENNEX_FEATURE_ROADMAP.md](TRENNEX_FEATURE_ROADMAP.md).
