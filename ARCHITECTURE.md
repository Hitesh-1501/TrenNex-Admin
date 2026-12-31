# TrenNex Admin architecture

## C7.6 review boundary for C7.7

The backend stores customer submissions in `trustedCustomerReviews/{reviewId}` with a deterministic purchase-item identity, private purchase evidence, `PENDING` initial status and revision 1. `customerReviewOperations/{operationId}` holds exact submission recovery evidence. Firestore Rules deny client reads and writes to both collections. Web Admin's existing `reviews` scope does not grant direct access or mutation; C7.7 must expose only reviewed, scoped callable projections and moderation transactions. No C7.6 Web feature files or public review aggregate changes are introduced.

## C7.4 Orders feature contract — local implementation

`features/orders` owns strict order and shipment schemas, the callable service, scoped Query hooks, list and detail pages, and the durable operation provider. The shared shell provides authentication and grants; the Orders provider checks current actor and grant while the trusted backend remains authoritative for revision and transition policy. The existing journal v1 stores only actor, project, order, action, revision and operation ID; MARK_PACKED records remain readable after extending its action enum. The detail response may include a validated simulated shipment and customer-safe event summaries. The Web feature does not read order Firestore documents directly. The backend C7.4 report contains the lifecycle matrix and callable payloads. Earlier architecture sections below are historical snapshots.

## Current C6.5 marketing structure (2026-12-12)

`features/marketing` owns C6.3 banners plus C6.5 campaigns, coupons and Home sections. Feature pages/components compose strict shared marketing schemas, trusted callable services, grant-scoped Query hooks and operation recovery; route composition and protected navigation remain in the app shell. The new bounded promotions-only catalog reference remains a backend callable, never a direct client Firestore read. It admits active out-of-stock campaign products while banner/Home selectors retain stock eligibility. Coupon creation codes exist only in transient dialog memory and never enter Query cache. All privileged writes remain backend-owned. See `ADMIN_C6_MARKETING_C65_IMPLEMENTATION.md`; structures below are historical snapshots.

## C6.3 banner feature boundary (local, 2026-12-11)

`features/marketing/banners` owns banner schemas, callable services, scoped Query hooks, recovery context, form helpers, presentation and pages. The app shell owns protected routes and marketing Query-cache eviction. `features/media` exposes its existing approved picker using the promotions-only banner-media callable; it never grants full media management. Only trusted backend callables mutate banners. Grant-scoped recovery markers retain an operation ID without persisting payloads. The C1 local preview remains disconnected. See `ADMIN_C6_BANNER_C63_IMPLEMENTATION.md` for the populated structure and exact contracts.

**Historical C6.1 architecture position (2026-12-11):** The backend `ADMIN_C6_MARKETING_ARCHITECTURE.md` proposes marketing-owned banners, campaigns, coupons and Home contracts; no C6 runtime module or route has been added. Future Web presentation belongs in feature-owned marketing pages/components, with hooks, services, schemas and pure utilities only as needed. Shared modules remain feature-independent; privileged mutations stay in backend callables, and the existing auth, App Check, grant-scoped Query/recovery and Obsidian & Copper boundaries remain authoritative. See `DEVELOPMENT_STATUS.md` for the current acceptance and review gate.

**Historical C5.6.4 architecture position (2026-12-11):** Product-type UI remains in `features/products`: form schema and pure patch conversion, typed service, Query hooks, route composition and presentation. Strict response envelopes remain in shared `lib/catalog`; privileged writes remain in trusted backend catalog transactions. SIMPLE products retain one backend-owned default variant and inventory record, while existing and new VARIABLE products use the established manual variant path. The Inventory route remains permission-gated. The auth, App Check, grant-scoped recovery and Obsidian & Copper boundaries remain in force. See `DEVELOPMENT_STATUS.md` for current verification and acceptance limits.

**Historical C5.1 planning position (2026-12-06):** The owner had closed C4 and authorized architecture work for Media Library and Inventory. The backend `ADMIN_MEDIA_INVENTORY_C51.md` proposed future feature-first media/inventory modules; no C5 application files existed yet. The existing Auth/App Check, scoped Query cache, catalog recovery, SDK/service and design-system boundaries remained authoritative. The earlier C4 implementation descriptions below are historical snapshots.

**Historical C4 quality gate (2026-12-04):** `CATALOG_C4_REFINEMENT.md` supersedes the C4.5 contract snapshot below. The feature-first boundaries remain: products owns variant/lifecycle/media picker UI and hooks; `catalog-view` owns grant-scoped mutation recovery; shared `lib/catalog` owns strict wire schemas; services alone invoke Firebase. New trusted backend references, readiness and reconciliation callables remain undeployed. The prior position below is historical.

**Historical C4.5 hierarchy (2026-12-04):** Major milestone C remains open → development phase C4 → sub-phase C4.5 locally implemented. C4.2 trusted backend is locally complete but undeployed. C4.6 is the next combined backend-first staging and live acceptance gate. See `CATALOG_C45_IMPLEMENTATION.md` for the populated variant/lifecycle structure and exact contracts. Earlier C4 checkpoints below are historical.

The product feature now owns product-scoped variant presentation, Query coordination, typed callable services and pure form validation, plus publication readiness and confirmation UI. Shared catalog schemas strictly validate variant detail/list/mutation and product transition envelopes. Variant filters and exact mutation attempts persist in grant-scoped memory through routine verification. The existing protected Query provider cancels/removes all product and variant data on identity/grant loss. No inventory quantity read, direct Firebase write, live C4 access or backend change was added.

The product feature owns list/detail pages, presentation, TanStack Query hooks, typed callable wrappers, form validation, pure patch/formatting utilities and tests. Shared `src/lib/catalog` validates allowlisted product list/detail responses; `features/catalog-view` retains product filters and exact mutation attempts through routine revalidation. Protected routes require catalog scope. Shared components remain feature-independent; categories/brands expose only intentional list contracts for bounded selectors. The Query provider clears product cache with other catalog data on identity/grant loss. No direct Firestore/Storage write, product lifecycle control or live C4 access was added.

The staging category and brand routes use permission-gated feature pages, feature hooks/services, shared Zod catalog transport and memory-only protected Query cache. The Query provider retains its historical filename but now clears both dashboard and catalog query families on identity/grant changes. Shared catalog presentation remains independent of features; feature-owned lifecycle handling lives in `features/catalog-view`. The six callables use the existing `asia-south1` initializer. Category lists include allowlisted approved icon metadata and descriptions; brand lists include descriptions. Grant-scoped in-memory mutation attempts retain exact operation IDs through routine authorization revalidation. No direct Firestore catalog write or live C4 access was added.

**Historical C4.1 hierarchy (2026-12-03):** Major milestone C remained open → development phase C4 Catalog Management → sub-phase C4.1 architecture/API proposal. C4.2 trusted backend was next; D remained the next major milestone. C3 retained conditional staging dashboard acceptance. A–K are major milestones and C1–C9 are phases within C. See `CATALOG_C41_UI_PLAN.md` for the historical proposed tree.

**C3 deployment boundary:** Backend PR #18 merged and the trusted callable plus three indexes were deployed to staging. Owner-confirmed live checks cover the current dashboard, authorization, App Check monitoring and Android regression. The feature-first layout, strict Zod boundary, scoped Query cache and backend-authoritative authorization remain as described below. Hosted Web App Check, query cost/latency at scale and settlement metrics remain open. See `DEVELOPMENT_STATUS.md` for acceptance evidence.

## Historical C3.3 charts and insights — local implementation

DashboardSections renders only authorized, present sections. Its lazy charts/DashboardCharts chunk uses Recharts for presentation and never imports Firebase or services. Pure chart-data transforms exact chronological UTC 7/30-day order buckets, exclusive inventory buckets, independent catalog counts and banner status. Inventory counts must reconcile; inconsistent models show unavailable. Pure operational-insights generates priority-ordered factual observations only from present sections: out of stock, unclassified, low stock, no orders in the selected window, no active banners and unavailable settlement. A UI-only timer updates a snapshot age notice without backend polling. The trusted grant, Zod boundary, Query cache isolation and C2 security controls remain unchanged. C3.1 deployment and live visual acceptance belong to C3.4.

## Historical C3.2 dashboard integration — local implementation

The staging-only Overview route composes `src/features/dashboard/pages/DashboardPage.tsx`; `components` render scoped metrics and states, `context` owns selected filters, `hooks/useAdminDashboard.ts` owns TanStack Query lifecycle, `services/dashboard.service.ts` invokes the SDK-managed `getAdminDashboard` callable, `schemas/dashboard.schema.ts` validates the strict C3.1 wire contract, `types` defines failures/options, and `utils` holds pure permission/formatting rules. Tests live alongside the feature. `src/app/providers/DashboardQueryProvider.tsx` owns the in-memory Query client inside the staging authenticated route tree, under the existing Auth and authorization providers. Local C1 preview never mounts it or initializes Firebase.

The query key includes staging environment, authenticated UID, grant version, sorted exact scopes, 7/30-day range and 1–20-unit threshold. It runs only when Auth UID equals a successful trusted C2.3 session and at least one dashboard scope exists. Stale time is 60 seconds; memory garbage collection is five minutes. No focus or mount refetch, interval polling or persistence. One retry is allowed only for transient `unavailable`; denial, expiry, invalid arguments, invalid response and offline errors do not auto-retry. Manual refresh deduplicates in-flight requests. A dashboard feature context retains selected filters across routine 45-second authorization rechecks; the existing gate hides protected content during verification, then remounts the page against the same cache without an automatic dashboard request. Account switch, logout, grant/scope change or final authorization loss cancels and removes dashboard cache. The service checks abort state after the SDK response; obsolete results cannot return as validated data. Backend permission/expiry errors trigger the existing fail-closed authorization gate.

The callable accepts only `{ days, lowStockThreshold }`; Firebase Auth/App Check are attached by the SDK, never manually. Zod requires schema version 1, UTC, INR, bounded lists, exact supported statuses/fields and permitted sections. Missing authorized sections are contract errors; real zero counts are valid. Only catalog, inventory, orders and promotions sections are rendered when granted. Media/reviews/audit-only administrators see a no-metrics state. Order totals and COD value are all-time; order activity is UTC-windowed. COD value is placed order value, not revenue. Collected payment stays unavailable without an authoritative settlement ledger. At this historical C3.2 checkpoint, C3.3 charts were locally implemented and C3.4 acceptance remained open.

At the C3.2 local checkpoint, the C3.1 callable and three indexes were not deployed, so staging showed service unavailable. Subsequent approved staging deployment and owner-confirmed live checks supersede that operational status. Local frontend tests still use isolated fixtures and do not establish hosted App Check attestation or quantify query cost/latency. Existing C2 and A+B limitations remain documented below.

> **Historical C2.4 checkpoint (2026-12-02; superseded status):** C2.4.1–C2.4.4 and development phase C2 reached conditional staging monitoring-mode acceptance. The owner confirmed private local debug-backed callable verification and manual regressions. Genuine hosted reCAPTCHA and Android Play Integrity attestation, unverified-traffic investigation and enforcement readiness remain deferred. C3 was ready to start at that checkpoint; C3.2 is now locally implemented.

## Overview and status

TrenNex Admin is a standalone React, TypeScript and Vite application at `D:\web projects\TrenNex-Admin`. It is independent of the existing Android and Firebase backend repository at `D:\AndroidStudioProjects\TrenNex`. C1 remains available in explicit local-preview mode. C2.1 added validated staging Web configuration; C2.2 added staging Firebase Authentication; C2.3 added independent trusted authorization and reached owner-reported staging core acceptance. C2.4 added monitoring-first Web App Check and retains conditional private local debug verification acceptance. The ignored `.env.local` selects staging. Development phase C2 is complete with documented limits; C3 is conditionally accepted for its current staging scope, while C4 is owner-closed, C5.1 is planning-only and C5.2–C9 remain planned.

The design goal is feature-based modularity with pragmatic Clean Architecture boundaries: presentation depends on feature contracts, feature behavior depends on explicit infrastructure interfaces, and pure domain rules stay independent of React and Firebase. Do not create a layer just to fill out a template.

## Historical populated C2.2 authentication structure

The C1/C2.1 tree below remains in place. After architecture refinement, the affected files are:

```text
src/
├── app/providers/AppProviders.tsx
├── features/auth/
│   ├── pages/{LoginPage,ForgotPasswordPage,AuthorizationPendingPage}.tsx
│   ├── components/{LoginForm,ForgotPasswordForm}.tsx
│   ├── context/{AuthContext.ts,AuthProvider.tsx}
│   ├── hooks/useAuth.ts
│   ├── services/auth.service.ts
│   ├── schemas/auth.schema.ts
│   ├── types/auth.types.ts
│   ├── utils/auth.errors.ts
│   └── index.ts
├── lib/firebase/{app,auth}.ts
├── layouts/AuthLayout.tsx
├── routes/AuthenticationGate.tsx
└── tests/{architecture,auth-service,authentication,staging-routes}.test.*
```

The earlier C1/C2.1 tree is retained below as historical context.

The following is the populated project tree after C1 architecture finalization. Generated `node_modules/`, `dist/`, and TypeScript build-info files are omitted. Supplied reference assets remain at the repository root.

```text
TrenNex-Admin/
├── AGENTS.md
├── ARCHITECTURE.md
├── DESIGN_SYSTEM.md
├── DEVELOPMENT_STATUS.md
├── PLAN.md
├── README.md
├── TRENNEX_FEATURE_ROADMAP.md
├── color-palette.png
├── color-palette_1.png
├── dashboard_layout.jpg
├── login_page.jpg
├── product_management.jpg
├── Ui Components.jpg
├── system architecture.svg
├── index.html
├── package.json
├── package-lock.json
├── eslint.config.js
├── vite.config.ts
├── tsconfig*.json
├── public/brand/trennex-logo-original.png
└── src/
    ├── app/{App.tsx,main.tsx}
    ├── components/
    │   ├── feedback/states.tsx
    │   ├── forms/fields.tsx
    │   ├── navigation/Brand.tsx
    │   └── ui/{button.tsx,dialog.tsx}
    ├── config/environment.ts
    ├── features/
    │   ├── overview/OverviewPage.tsx
    │   ├── preview/PreviewPages.tsx
    │   └── showcase/ComponentShowcase.tsx
    ├── layouts/AdminLayout.tsx
    ├── lib/firebase/app.ts
    ├── routes/navigation.ts
    ├── styles/{base.css,components.css,index.css,pages.css,responsive.css,shell.css,tokens.css,typography.css}
    ├── tests/{app.test.tsx,components.test.tsx,firebase-foundation.test.ts,setup.ts}
    └── utils/cn.ts
```

The C1 `overview` module is a preview of the future C3 dashboard. The `preview` module groups deliberately nonfunctional placeholders, login preview, unauthorized and not-found pages. Future real features should be introduced as separate modules; do not treat the preview grouping as a final feature boundary. The UI showcase is a development feature, not business functionality.

## Historical C1 target for Milestone C architecture

Create these areas when real code or documentation needs them:

| Location                       | Responsibility                                      | C1 status                                                       |
| ------------------------------ | --------------------------------------------------- | --------------------------------------------------------------- |
| `src/app/`                     | Bootstrap and genuinely shared providers            | Bootstrap and staging Auth provider composition exist           |
| `src/assets/`                  | Assets imported by the module graph                 | Not needed; TN mark is a public static asset                    |
| `src/components/ui/`           | Generic primitives without business rules           | Buttons and dialog exist                                        |
| `src/components/forms/`        | Generic form controls and validation presentation   | Field controls exist                                            |
| `src/components/feedback/`     | Loading, empty, error, offline, unauthorized states | C1 states exist                                                 |
| `src/components/navigation/`   | Shared brand and navigation presentation            | Brand exists; sidebar is still layout-local                     |
| `src/components/data-display/` | Reusable tables and data presentation               | Not needed; showcase table is illustrative only                 |
| `src/config/`                  | Validated environment and application configuration | Disconnected preview plus staging-only Web config validation    |
| `src/features/`                | Independent business modules                        | Overview preview and showcase exist; no backend feature modules |
| `src/hooks/`                   | Shared non-business React hooks                     | Not needed yet                                                  |
| `src/layouts/`                 | Admin and authentication layouts                    | AdminLayout and AuthLayout exist                                |
| `src/lib/`                     | Shared infrastructure integrations                  | Lazy staging Firebase app and Auth initialization exist         |
| `src/routes/`                  | Route metadata and client access controls           | Navigation metadata and staging AuthenticationGate exist        |
| `src/styles/`                  | Tokens, fonts, global and scoped CSS                | Implemented                                                     |
| `src/types/`                   | Truly shared contracts                              | Not needed yet                                                  |
| `src/utils/`                   | Pure, reusable helpers                              | Class-name helper exists                                        |
| `src/tests/`                   | Shared test setup and integration tests             | Implemented                                                     |
| `tests/e2e/`                   | Future browser end-to-end tests                     | Not created in C1                                               |
| `docs/`                        | Longer technical records and design references      | Not needed yet; current documents and references are at root    |

Potential C2–C9 business modules are `auth`, `dashboard`, `products`, `categories`, `brands`, `inventory`, `media`, `promotions`, `orders`, and `audit`. Create them in development-phase order as working implementation requires. Do not prebuild empty directories or install future libraries solely to express this tree.

## Feature module convention and responsibilities

A simple feature can start with one page and a test. A complex feature may add `pages/`, `components/`, `hooks/`, `services/`, `repositories/`, `models/`, `schemas/`, `mappers/`, `utils/`, `tests/`, and a public `index.ts`. Add each folder only when it has a distinct responsibility:

Before each implementation batch, read this contract, inspect the populated tree, declare the affected target structure, then place files in their responsible layers. Reuse current components and contracts. Explain necessary deviations and report the populated structure and import-boundary results afterward. The Auth module above is the current example: pages compose, forms own form interactions, context owns shared session state, the service owns feature operations, and `lib/firebase/auth.ts` alone initializes the external SDK. `AppProviders` composes the staging-only provider; `AuthenticationGate` owns the staging route boundary. No additional wrapper is required for a feature with one simple page.

- **Pages and components** render a feature and collect user intent. They do not perform privileged Firebase operations directly.
- **Hooks** coordinate React behavior and server-state hooks. Local display state remains local to the component when practical.
- **Repositories** express data access operations in feature terms and hide storage details. A repository wrapper is useful only when it gives an interface or meaningful data mapping, caching, error normalization, or test seam.
- **Services** communicate with a backend or external SDK. Do not stack a service over a repository when both merely forward the same arguments.
- **Models** express domain data and public API contracts without importing React or Firebase.
- **Schemas** validate untrusted input or transport data at a boundary. TypeScript interfaces alone are not runtime validation.
- **Mappers** translate transport shapes into domain models, including timestamp, enum and optional-field handling.
- **Utils** are pure feature-local helpers.
- **Tests** cover meaningful behavior, authorization expectations, state transitions and boundary failures.
- **`index.ts`** exposes only the feature's intentional public interface when another feature or the app shell needs it.

Keep domain decisions, e.g. whether an order transition is valid, in pure models or functions where they can be tested without mounting React or initializing Firebase. The backend remains authoritative for those decisions; client logic improves UX only.

## Dependency rules

1. `src/app` composes routes, providers and features. Feature modules do not import `src/app`.
2. Shared components, hooks, types, config and utilities do not import feature implementations.
3. Features do not import another feature's private files. A needed cross-feature contract must come from a documented public interface or a genuinely shared contract.
4. Feature presentation may call feature hooks or application services; privileged calls pass through a feature service/repository boundary and a trusted backend endpoint.
5. Avoid import cycles. Move genuinely shared code upward or introduce a narrow interface instead of making two features depend on each other.
6. The `@/` alias maps to `src/` in TypeScript and Vite, including Vitest. Use it for internal cross-directory imports. Package imports remain bare.
7. Generic UI primitives must not contain commerce policy, Firebase SDK calls or role decisions.

C1 review found no direct feature-to-feature import or import cycle. The brand used to live inside `AdminLayout`, which made the login preview import a layout implementation. It now lives in `components/navigation`. Form controls and the shared `cn` utility were similarly moved into their intended shared areas. The original `index.css` was over 1,200 lines; it was split by concern without changing selectors or rule order. `ComponentShowcase.tsx` is still a sizable C1-only demonstration; split it when independently reusable examples emerge, rather than generating wrapper components now.

## State management

- Use React state for local UI behavior such as the sidebar, dialog, showcase tabs and transient selections.
- In C2, use React Context only for authenticated session state that multiple areas truly need. A context value is never proof of admin authorization.
- Introduce TanStack Query when backend server state exists. Query keys, invalidation and cache lifetime should be defined per feature; do not cache sensitive records longer than the session permits.
- Introduce React Hook Form and Zod when complex forms need coordinated validation and reusable schemas. Do not install them for C1 placeholders.
- Use URL search parameters for shareable search, filters, sorting and pagination when real list pages arrive.
- Use Local Storage only for non-sensitive UI preferences. Do not persist tokens, grants, private profile data or credentials there.
- Do not add Redux or Zustand without an evidenced state-sharing problem that the above choices cannot handle cleanly.

## Data flow examples

**C1 navigation:** click a sidebar `NavLink` → React Router updates the URL → `src/app/App.tsx` chooses a preview page → the page renders local copy. No network or privileged operation occurs.

**Future C4 catalog read:** route and URL filters → product page → feature hook with TanStack Query → product repository/service → staging Firebase or approved backend endpoint → runtime schema validation and mapper → domain model → accessible table, loading or error state. The authenticated session may inform which controls to show; the backend decides what may be read.

**Future C7 order mutation:** form intent → validated client input → feature service invokes a trusted endpoint with the authenticated token → backend verifies nonrevoked identity, admin claim, active versioned grant and exact `orders` scope → backend validates transition, writes in a safe transaction and records audit intent → response is mapped to a domain result → query invalidation and explicit success/error feedback. Never mutate order documents directly from a presentation component.

## Firebase, errors and security

C1 had no Firebase SDK or live calls. C2.1 installed Firebase Web SDK 13.4.0 and introduced `resolveEnvironment` plus a lazy, named singleton initializer under `src/lib/firebase/app.ts`. Local preview returns before SDK import. Explicit staging mode validates the project ID, Web API key shape, auth domain, Web app ID and matching messaging sender ID before loading the SDK. Missing, inconsistent or production staging configuration fails closed. Public `VITE_` values are browser-visible identifiers, never authorization or a place for secrets. Keep Firebase Admin SDK, Cloud Functions, rules, server-managed roles and deployment workflows in the existing Android/backend repository.

### Historical C2.2 identity and route boundary

`App.tsx` resolves the runtime environment. Local mode renders the unchanged disconnected C1 route tree. Invalid staging configuration renders a safe configuration error without creating an Auth client. Explicit staging mode lazily loads `AuthenticationGate`, which mounts `AppProviders` and the Auth-only routes: `/login`, `/forgot-password`, `/authorization-pending`, plus a catch-all redirect. There is no staging route to the dashboard, management placeholders or component showcase. This route boundary is a UI safety gate; it is not backend authorization.

`lib/firebase/auth.ts` reuses the validated named Firebase app and lazily imports only `firebase/auth`. It initializes Auth with `browserSessionPersistence` before any sign-in. `features/auth/services/auth.service.ts` exposes subscription, email/password sign-in, Firebase password-reset email and sign-out without duplicating SDK initialization. The adapter stores no custom tokens or passwords. No Analytics, Firestore, Storage, Functions or App Check service is initialized. `App.tsx` loads `AuthenticationGate` only after selecting validated staging mode, so local preview does not load the Auth feature. The owner reports completing the live staging Auth checks; no administrator authorization is implemented.

The context represents `initializing → signed-out → authenticating → authorization-pending`, with `failure` for initialization/sign-out failure. An Auth listener restores and replaces identity; its unsubscribe is called on provider cleanup. Logout immediately removes account identity from application state and invalidates in-flight sign-in generations. Late sign-in results cannot restore an earlier account view after logout or a newer identity. C2.2 has no account-specific data cache; future query caches must be cleared on account changes and logout. Authenticated users remain **not authorized** until the trusted C2.3 `getAdminSession` endpoint exists. No client claim, email or local flag grants management access.

The existing B5 model combines a server-issued `trennexRole=admin` claim, an active `adminRoleGrants/{uid}` record, successful operation state, positive grant version and exact permission scope. The supported scopes are `catalog`, `inventory`, `orders`, `reviews`, `promotions`, `media` and `audit`. Backend operations must verify the nonrevoked ID token and recheck relevant grant/version state in the privileged write path. Route guards and client permission checks are usability controls only. Privileged mutations need trusted validation and immutable audit records. Do not create accounts or grants in frontend code.

Normalize infrastructure failures into feature-level, user-safe errors. Show recoverable retry where appropriate and distinguish unauthenticated, unauthorized, offline, validation and server failures. Preserve technical details in safe development diagnostics without exposing tokens, personal data, raw prompts or secrets. Never display a successful mutation until the backend confirms it. Do not retry non-idempotent mutations automatically without an idempotency key or reviewed contract.

App Check enforcement, the Android provider setup, backend rules and IAM remain unchanged. A+B verification deferrals were approved only for progression and remain open. Genuine Play Integrity, per-service classifications, enforcement readiness and the Shopping Assistant token status are not established by C1.

### Historical read-only backend review for C2.1

The staging/backend repository exports `askShoppingAssistant` and `createOrder` as v2 callable functions in `asia-south1`. It does **not** export a trusted admin session authorization endpoint. Its `requireAdminScope` helper verifies a nonrevoked ID token, matching authenticated UID, server-issued `trennexRole=admin` claim, a matching `adminRoleGrants/{uid}` document with `operationState='SUCCEEDED'`, a positive safe-integer grant `version`, and the exact requested scope. Supported scopes are `catalog`, `inventory`, `orders`, `reviews`, `promotions`, `media` and `audit`. Grant/revoke is staging-only CLI work in the backend; revocation removes the claim and revokes refresh tokens. The helper and its tests are a foundation for later backend work, not evidence that an admin endpoint already exists.

For C2.3, propose a v2 `getAdminSession` callable in `asia-south1`, implemented and tested in the backend repository only after approval. It must accept no client-supplied UID, role, grant or scopes. It must verify the bearer ID token with revocation checking, compare token UID with callable authentication, require the server-issued admin claim, and load the active, successful, versioned grant for that UID. Return only a minimal authorized scope snapshot and grant version, or a generic unauthenticated/permission-denied result. Exact response and error schemas must be agreed with the backend before web integration. Every privileged mutation must independently reauthorize its required scope and recheck grant/version inside its trusted write path; this session snapshot is never a backend permission grant.

Future client Auth should use email/password on the staging Web app, with administrator session persistence limited to the browser tab/session (`browserSessionPersistence`), explicit logout, and no tokens or grants copied into local storage. On sign-out, token refresh failure, permission denial, grant/version change or revocation, clear in-memory session and sensitive query caches, stop privileged requests and route to a safe signed-out or unauthorized state. Recheck authorization after sign-in, token refresh and resume; fail closed during uncertainty. Route guards only improve usability.

The current Firestore rules permit direct scoped client writes to catalog, variants, reviews, categories, brands, banners, home sections/items, inventory and coupons/redemptions. Storage rules permit direct scoped catalog/media writes. Those paths could bypass future trusted mutation validation or immutable audit guarantees even if the UI uses callable functions. Before live admin mutations, the backend owner must review and harden the relevant rules and provide trusted, audited endpoints; C2.1 changes no rules. Orders and audit-log client writes are already denied. Existing Android App Check uses Play Integrity by default with a private opt-in debug provider; enforcement and genuine-provider verification are deferred. A future **separate staging Web App Check registration** should use a Web provider such as reCAPTCHA Enterprise, authorized staging domains and monitored rollout. It must not reuse Android debug tokens or enable enforcement before the A+B evidence and owner approval.

## Cross-repository coordination

The web and Android applications use separate Git histories and lock/build files. Future admin features must agree with the backend repository on document/API schemas, callable names and regions, scope names, grant/version semantics, error codes, image/storage paths, and audit behavior. Treat these as versioned compatibility contracts. Review both sides before a breaking schema or endpoint change; add contract and emulator tests at the boundary. Coordinate staging deploy order so the backend supports a new web client before the client relies on it. Roll out and verify in `trennex-staging-ebbeb`; production needs a separate decision. C1 never modifies the backend repository.

## Naming and testing

Use PascalCase for React components and page files, camelCase for hooks/functions and lower-case feature folders. Name hooks `useX`. Keep CSS class names descriptive and consume centralized tokens. Use domain words consistently with the backend contract. Prefer named exports for reusable pieces and a narrow public feature index when cross-feature imports become necessary.

Use Vitest and React Testing Library for meaningful component and route behavior, keyboard interaction and disconnected-mode safety. Add pure unit tests for future models, schemas and mappers, feature integration tests for repository/service boundaries, and authorization/denial tests in the backend repository. Add browser end-to-end tests under `tests/e2e` when real flows justify them. Test failure, offline and denied paths as well as success. Required C1 checks are `npm run typecheck`, `npm run lint`, `npm run format`, `npm test`, `npm run build` and `git diff --check`.

## Introducing a future feature

1. Read this document, `DESIGN_SYSTEM.md`, `PLAN.md`, `DEVELOPMENT_STATUS.md` and `TRENNEX_FEATURE_ROADMAP.md`; confirm the current development phase and deferred gates.
2. Inspect the current backend contracts and staging rules read-only. Agree on required API/schema changes before coding either repository.
3. Define a small domain contract and page boundary. Add only the folders and dependencies the implementation needs.
4. Keep data access behind a service/repository seam that performs validation and mapping where useful. Keep pure rules React/Firebase independent.
5. Add accessible loading, empty, error, offline and denied states; use the approved tokens and components.
6. Add meaningful tests and run the verification commands. Record exact evidence and limits in `DEVELOPMENT_STATUS.md`.
7. Do not deploy, modify production, or treat deferred A+B checks as passed without their own verification and owner authorization.

## C2.4.1 Web App Check foundation

`src/lib/firebase/app-check/` owns pure configuration validation, types, development-only debug activation and the SDK runtime. `src/lib/firebase/{auth,functions}.ts` await its initializer before importing or using their respective service SDKs. The initializer obtains the single validated Firebase app, then starts `ReCaptchaEnterpriseProvider` with automatic token refresh. A global app-keyed registry deduplicates concurrent calls and survives development module reload; a changed configuration for an initialized app is rejected. The local preview returns before app or SDK acquisition.

Configuration validation requires explicit enablement, the exact `trennex-staging-ebbeb` project and registered Web app ID, Enterprise provider, a public site key, and strict boolean flags. Setup errors surface in app composition. A transient SDK failure is sanitized, reports unavailable and allows monitoring-mode Auth/RBAC to proceed; a later call may retry. Firebase SDK token attachment is used for callable requests. No presentation component initializes Firebase. `src/app/providers/AppCheckDiagnostic.tsx` observes status and offers an explicit development-only token availability probe; it never renders token text. The debug activation module is dynamically imported only in Vite development when all loopback and opt-in checks pass, before SDK initialization. Deployable builds exclude this application path. The SDK's own debug support is outside the application's bundle-isolation claim.

`initialized` means the client SDK started, not that a token was acquired or verified. `token-available` means the explicit local probe received a nonempty token, not that a backend accepted it. Disabled or unavailable states are not verified states. App Check is independent of Firebase Authentication and the server-side C2.3 grant check; no valid attestation grants an administrator scope. Enforcement remains off for Firestore, Storage, Authentication and all three existing callables. This web-only implementation changes no backend or Android code. The owner subsequently registered the staging Web provider and private local debug token, observed App Check VALID and Auth VALID for `getAdminSession` in Logs Explorer, and reported web/Android regressions passed. That evidence supports local debug-backed monitoring acceptance; it does not prove genuine hosted browser attestation or identify every unverified request. See README and DEVELOPMENT_STATUS for configuration, rollback and remaining gates.

## C2.3 implemented authorization flow

The C2.3 web tree added `features/authorization/{pages,components,context,hooks,services,schemas,types,utils,index.ts}`, `lib/firebase/functions.ts`, `routes/{AuthorizationGate,PermissionGate}.tsx`, `config/navigation.ts`, `types/permission.ts` and authorization tests. Its temporary `features/overview/StagingOverviewPage.tsx` placeholder was removed when C3.2 supplied the real staging dashboard route. `ProtectedPlaceholderPage` remains for unbuilt business routes. The shared permission type keeps navigation config independent of feature internals. `AppProviders` composes independent Auth and authorization providers. The import-graph test checks cycles, private cross-feature imports and single SDK initializer locations.

Auth identity → authorization service → lazy validated staging Functions app (`asia-south1`) → `getAdminSession` → strict Zod response → in-memory provider → staging route gate → permission gate and filtered navigation. The backend derives UID and exact scopes from verified token, server claim and B5 grant. UI state is not a backend permission. The server returns schema version 1, UID, role `admin`, scopes, positive grant version and verification time; it accepts no caller data. A changed version/scope remounts the workspace. C1 local route tree never initializes Firebase.

The provider checks immediately, on meaningful token change, when a hidden tab becomes visible after 15 seconds, and every 45 seconds while active. Protected routes unmount while checking. Stale responses are ignored, concurrent checks deduplicate, and denial, expiry or outage fails closed. Frontend revocation can lag up to its polling window; the owner did not measure the exact live detection time. Every future backend mutation must check the current grant in its own operation. Deployed staging Firestore/Storage rules deny direct privileged client writes while leaving customer-owned operations intact. No business management feature or live data is implemented in C2.3. The owner observed a brief login-screen transition when directly navigating to a restricted route; protected content was not exposed, and the transition needs investigation.
