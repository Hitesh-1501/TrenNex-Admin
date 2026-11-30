# TrenNex Admin development status

## A+B progression decision

On 2026-11-30, the owner explicitly approved the outstanding A+B verification deferrals **for progression into Milestone C**. This is permission to proceed, not evidence that deferred checks passed. The Android source documents retain the detailed record. Deferred work includes remaining regression and lifecycle tests, banner navigation, Analytics/Crashlytics privacy and consent checks, security and RBAC edge cases, genuine Play Integrity verification, per-service App Check classification and enforcement readiness, the 44 unexplained invalid Firestore requests, and the unconfirmed Shopping Assistant App Check token status. App Check enforcement and production changes remain unauthorized.

## C1 implementation scope

The standalone web repository contains a local-only React/TypeScript/Vite foundation, approved design tokens, responsive navigation, preview routes, a component showcase, and documentation. C1 does not connect to staging or production Firebase. The Android repository and its local changes remain untouched.

## C1 architecture finalization, 2026-11-30

The owner requested a persistent feature-based architecture before C2. Application bootstrap and route composition moved to `src/app`; the shared TN brand moved from the layout to `src/components/navigation`; form controls moved to `src/components/forms`; and the class-name utility moved to `src/utils`. A TypeScript/Vite/Vitest-compatible `@/` alias now names internal cross-directory dependencies. The original 1,230-line stylesheet was divided into ordered base, shell, component, page and responsive files without changing selectors. `ARCHITECTURE.md` and `AGENTS.md` document present code, future module conventions, dependency and security boundaries. No future feature dependency or empty folder was added.

The review found no direct feature-to-feature import or import cycle. `ComponentShowcase.tsx` remains a relatively large C1-only demonstration; split it when real reusable examples emerge. All six visual references and the architecture SVG remain at the repository root. The TN logo asset remains under `public/brand`.

## Verification record

The original C1 implementation passed typecheck, lint, formatting, eight Vitest tests and a Vite production build on Node 24.15.0. After architecture finalization, the exact results were:

| Command             | Result                                                                                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run typecheck` | Pass, exit 0. TypeScript 6 rejected the first alias configuration using deprecated `baseUrl`; the final configuration uses `paths` with `./src/*` and passes. |
| `npm run lint`      | Pass, exit 0.                                                                                                                                                 |
| `npm run format`    | Pass, exit 0; all matched files use Prettier style.                                                                                                           |
| `npm test`          | Pass, exit 0; 2 test files and 8 tests passed.                                                                                                                |
| `npm run build`     | Pass, exit 0; Vite 8.4.0 built 2,340 modules in 1.28 seconds.                                                                                                 |
| `git diff --check`  | Pass, exit 0 after adding intent-to-add entries so Git can inspect the new, uncommitted files. Git reported only LF-to-CRLF conversion warnings.              |

Browser verification during the initial C1 implementation was blocked: the in-app browser timed out on the localhost URL, and the Windows browser tool stopped because it could not determine its current URL safely. During architecture finalization, an outside-sandbox localhost HTTP request to the existing Vite process also timed out. No visual verification or screenshots are claimed, and viewport appearance remains unverified after the structural CSS split. Automated route and interaction tests continued to pass. No Android/backend tests were repeated for C1.

## C1 final UI refinement and Git readiness, 2026-11-30

The owner manually reviewed the desktop and responsive dashboard and approved the overall Obsidian & Copper theme, branding, typography, spacing and dashboard design. The remaining reported UI issue was a hamburger shown in the desktop header. A later `.icon-button` display rule overrode the desktop `.mobile-menu` hide rule. A more specific rule now hides it above 850px; the existing responsive rule shows it at 850px and below. Desktop collapse/expand remains functional. The mobile drawer closes on Escape and route selection, restores focus to its trigger on Escape, and closes when the viewport crosses to desktop. Its focus moves to the desktop collapse control when that transition occurs with focus inside the drawer.

The existing `/login` route renders the approved visual preview with disabled fields and button; it does not authenticate or connect to Firebase. The sidebar now has clearly labelled **Login preview** and **Component library** entries under Previews. A browser check confirmed both routes. At 320px, `html { min-width: 320px }` caused 14px of horizontal scrolling when the vertical scrollbar reduced available content width. Removing that minimum resolved the overflow without changing the approved dashboard layout.

Browser checks at effective CSS viewport widths **1440, 1024, 768, 390 and 320px** showed no page-wide horizontal overflow: document scroll width equaled usable client width at each size. Computed display showed the desktop sidebar with the menu hidden at 1440 and 1024px, and the mobile menu with desktop sidebar hidden at 768, 390 and 320px. Header control bounds did not overlap. Expanded and collapsed desktop sidebar widths were 248px and 72px. The mobile drawer opened and Escape dismissed it with focus returned to the trigger. At 320px, `/login` rendered its disabled controls and `/components` rendered without horizontal overflow. The in-app browser used 110% zoom; viewport override values were adjusted and results were verified using the browser's effective CSS width. These checks cover the inspected pages and states, not every future feature route or every device/browser combination.

Final automated verification after UI refinement:

| Command             | Exact result                                                                       |
| ------------------- | ---------------------------------------------------------------------------------- |
| `npm run typecheck` | Pass, exit 0.                                                                      |
| `npm run lint`      | Pass, exit 0.                                                                      |
| `npm run format`    | Pass, exit 0.                                                                      |
| `npm test`          | Pass, exit 0; 2 files, **11 tests passed**.                                        |
| `npm run build`     | Pass, exit 0; Vite 8.4.0 built 2,340 modules in 1.49 seconds.                      |
| `git diff --check`  | Pass, exit 0; no whitespace errors or line-ending warnings after `.gitattributes`. |

The standalone Git repository still has **no commits**. Its 53 pending paths are new C1 project files and preserved reference assets, all represented as intent-to-add entries so `git diff --check` can inspect them. No content is staged for a commit. `.gitignore` excludes dependencies, bundles, coverage, environment secrets except `.env.example`, caches, logs, TypeScript build info, test reports, screenshots and common key formats. `.gitattributes` sets LF text endings and marks image/font formats binary. An eligible-file scan found no private-key blocks, service-account private keys, Firebase Web API-key pattern, live payment key pattern or Firebase debug-token assignment. No supplied asset or unrelated file was deleted. No commit, push, deployment, Firebase connection, C2 implementation or Android change was made.

## C2.1 Firebase Web foundation and security preparation, 2026-11-30

The owner subsequently accepted and pushed C1. At C2.1 start, the web checkout was clean on `master` at `cbf41c1`; the requested `codex/trennex-admin-development` branch did not exist locally, so it was created and selected without a commit or push. The Android/backend checkout was inspected read-only and remains untouched, including its pre-existing modified and untracked files.

Installed `firebase@13.4.0` in the separate web package/lockfile. The initial dependency tree exposed a high-severity advisory in transitive `@grpc/grpc-js@1.9.16`; a package override now resolves `@grpc/grpc-js@1.14.7`. A fresh `npm audit --audit-level=high` reported **0 vulnerabilities**. The first audit retry failed because the sandbox could not resolve the npm registry; the approved network retry completed successfully. No Firebase Admin SDK or service-account dependency was added.

`src/config/environment.ts` now validates an explicit staging Web identity while exporting the unchanged local-preview environment to the rendered application. `src/lib/firebase/app.ts` provides a lazy, named Firebase app initializer that validates before importing the SDK and reuses only a matching app. It is **not called by the bootstrap**; no Auth, data, Functions or App Check SDK service is initialized or used in C2.1. `.env.example` contains placeholders only. No real Web app configuration was available, so validation was exercised with synthetic values; the owner must confirm an actual registered staging Web app before C2.2. C1 dashboard, login preview and component showcase code and approved design were not changed.

Read-only backend findings: `functions/index.js` exports `askShoppingAssistant` and `createOrder` in `asia-south1`, not an administrator session endpoint. `functions/admin-authorization.js` has a tested `requireAdminScope` helper enforcing a verified nonrevoked token, matching UID, server-issued admin claim, matching `adminRoleGrants/{uid}` record, `SUCCEEDED` state, positive safe-integer version and exact scope. Scopes are `catalog`, `inventory`, `orders`, `reviews`, `promotions`, `media` and `audit`. B5 grant/revoke handling is staging-only in the backend and revokes refresh tokens on role removal. A C2.3 callable contract and client invalidation policy are proposed in `ARCHITECTURE.md`; no endpoint was implemented. Existing Firestore and Storage rules allow direct scoped writes in several catalog, inventory, promotion and media paths. Those permissions need backend review before future trusted, audited mutations because they can bypass endpoint-only validation/audit; no rules were changed. Android App Check remains on its existing Play Integrity/default and private opt-in debug setup, without enforcement. A separate staging Web App Check registration is proposed for later approval.

Exact C2.1 verification:

| Command                        | Result                                                            |
| ------------------------------ | ----------------------------------------------------------------- |
| `npm run typecheck`            | Pass, exit 0.                                                     |
| `npm run lint`                 | Pass, exit 0.                                                     |
| `npm run format`               | Pass, exit 0; all matched files use Prettier style.               |
| `npm test`                     | Pass, exit 0; 3 files, **26 tests passed**.                       |
| `npm run build`                | Pass, exit 0; Vite 8.4.0 built 2,340 modules in 1.21 seconds.     |
| `git diff --check`             | Pass, exit 0; no whitespace errors.                               |
| `npm audit --audit-level=high` | Pass, exit 0; **0 vulnerabilities** on the final dependency tree. |

The 15 new tests cover local preview, accepted staging identity, missing/invalid/production values, validation before SDK load, no SDK load in preview, singleton reuse, concurrent initialization and conflicting app rejection. Existing C1 route/interaction tests still pass. No browser visual recheck was made because C2.1 changes no rendered UI; the owner's accepted C1 visual review remains the UI evidence. A source scan of eligible text files found no private-key blocks, Firebase Web API-key-shaped literal, or App Check debug-token assignment. The working tree contains only C2.1 edits and two new source files; `dist/`, dependencies and local environments remain ignored. No cloud setting, real user/grant, backend file, production resource, deployment, commit or push was changed.

**Remaining gates:** owner registration or confirmation of a dedicated staging Firebase Web app and its genuine public Web config; separate approval before C2.2 Auth workflow or any Firebase Console setting change; backend implementation/review of the trusted C2.3 session endpoint and direct-rule hardening before privileged admin behavior; separate Web App Check planning and owner approval. All previously approved A+B verification items above remain **deferred, not passed**.

## C2.1 staging Web app registration follow-up, 2026-11-30

The owner reports that a dedicated TrenNex Admin Web app has been registered in staging project `trennex-staging-ebbeb` and supplied its genuine Web SDK configuration. The existing `.env.local` was empty when first inspected. It now maps the supplied `apiKey`, `authDomain`, `projectId`, `appId` and `messagingSenderId` to the existing `VITE_FIREBASE_*` names while keeping `VITE_PREVIEW_MODE=local`. `storageBucket` and `measurementId` were not mapped because C2.1 initializes neither Storage nor Analytics. No configuration values are copied into tracked files or this status record. `git check-ignore -v .env.local` confirms `.gitignore:5:.env.*` excludes the file, and it does not appear in Git status.

The actual `.env.local` values were loaded in memory and passed to the existing `resolveEnvironment` validator with a temporary staging-mode override; it returned `staging-foundation` with privileged operations disabled. The saved local mode independently resolved to `local-preview`. This validates identity shape and internal consistency, not Firebase Console ownership or a live connection. A scan of the built preview JavaScript/HTML found none of the configured Web API key, app ID or messaging sender ID values. No Analytics, Authentication, Firestore, Storage or App Check service was initialized.

After mapping the genuine configuration, `npm run typecheck`, `npm run lint`, `npm run format`, `npm test` (3 files, 26 tests), `npm run build` (Vite 8.4.0, 2,340 modules, 1.05 seconds) and `git diff --check` all passed with exit 0. No C2.2 workflow, deployment, commit, push or Android/backend change was made. Remaining gates are owner approval for C2.2 and any Firebase Console changes, the trusted C2.3 backend endpoint and rule hardening, separate Web App Check approval, and the previously documented A+B deferrals.
