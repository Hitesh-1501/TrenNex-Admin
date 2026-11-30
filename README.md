# TrenNex Admin Studio

Milestone C1 is a **local, disconnected web preview** of the future protected TrenNex admin application. It is not an authenticated administrator tool and cannot read or change Firebase data.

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

The application uses React, strict TypeScript, Vite, React Router, Tailwind CSS, Lucide icons, selected Radix-backed UI primitives, and self-hosted fonts. `src/app` owns bootstrap and route composition; `src/layouts` holds the responsive shell; `src/routes` owns the navigation model; `src/features` contains the overview, placeholders, login preview, and component library. Shared controls live in `src/components/ui`, `forms`, `feedback`, and `navigation`. `src/styles` centralizes tokens, typography, and ordered presentation styles. `src/config/environment.ts` fixes C1 to a disconnected mode. Tests live in `src/tests`. Internal cross-directory imports use the `@/` alias.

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

`.env.example` describes local preview mode only. C1 does not install or initialize the Firebase Web SDK, use Firebase project configuration, issue credentials, make privileged requests, grant roles, or guard routes as though authentication existed. The staging project `trennex-staging-ebbeb` is an **architectural future integration target**, not a C1 connection. Production `trennex-ebbeb` is out of scope.

C2 must register and validate a staging-only web app, implement real authentication, and coordinate server-side authorization. The existing backend requires a verified, nonrevoked ID token with server-issued `trennexRole=admin`, an active versioned `adminRoleGrants/{uid}` record, and an exact permission scope. A client-side role check is only a usability hint and cannot replace that boundary. Privileged writes need server-side validation and audit records. The Android App Check setup and enforcement state remain unchanged.

## C1 limits

All sample table rows are explicitly illustrative component patterns. No live sales, order, customer, or inventory figures appear. Buttons in the component library demonstrate only local state. The login preview has disabled fields and no sign-in action. No Firebase Hosting deployment, CI changes, Android edits, commit, or push are part of C1.

See [ARCHITECTURE.md](ARCHITECTURE.md), [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), [PLAN.md](PLAN.md), [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md), and [TRENNEX_FEATURE_ROADMAP.md](TRENNEX_FEATURE_ROADMAP.md).
