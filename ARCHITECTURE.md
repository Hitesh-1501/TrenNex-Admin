# TrenNex Admin architecture

## Overview and status

TrenNex Admin is a standalone React, TypeScript and Vite application at `D:\web projects\TrenNex-Admin`. It is independent of the existing Android and Firebase backend repository at `D:\AndroidStudioProjects\TrenNex`. The applications may eventually share the **staging** Firebase project, but the current C1 web application is a disconnected, unauthenticated design preview. This document distinguishes implemented C1 code from the architecture intended for C2–C9.

The design goal is feature-based modularity with pragmatic Clean Architecture boundaries: presentation depends on feature contracts, feature behavior depends on explicit infrastructure interfaces, and pure domain rules stay independent of React and Firebase. Do not create a layer just to fill out a template.

## Actual C1 directory tree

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
    ├── routes/navigation.ts
    ├── styles/{base.css,components.css,index.css,pages.css,responsive.css,shell.css,tokens.css,typography.css}
    ├── tests/{app.test.tsx,components.test.tsx,setup.ts}
    └── utils/cn.ts
```

The C1 `overview` module is a preview of the future C3 dashboard. The `preview` module groups deliberately nonfunctional placeholders, login preview, unauthorized and not-found pages. Future real features should be introduced as separate modules; do not treat the preview grouping as a final feature boundary. The UI showcase is a development feature, not business functionality.

## Target Milestone C architecture

Create these areas when real code or documentation needs them:

| Location                       | Responsibility                                      | C1 status                                                       |
| ------------------------------ | --------------------------------------------------- | --------------------------------------------------------------- |
| `src/app/`                     | Bootstrap and genuinely shared providers            | Bootstrap and route composition exist; no auth provider yet     |
| `src/assets/`                  | Assets imported by the module graph                 | Not needed; TN mark is a public static asset                    |
| `src/components/ui/`           | Generic primitives without business rules           | Buttons and dialog exist                                        |
| `src/components/forms/`        | Generic form controls and validation presentation   | Field controls exist                                            |
| `src/components/feedback/`     | Loading, empty, error, offline, unauthorized states | C1 states exist                                                 |
| `src/components/navigation/`   | Shared brand and navigation presentation            | Brand exists; sidebar is still layout-local                     |
| `src/components/data-display/` | Reusable tables and data presentation               | Not needed; showcase table is illustrative only                 |
| `src/config/`                  | Validated environment and application configuration | Fixed disconnected C1 environment exists                        |
| `src/features/`                | Independent business modules                        | Overview preview and showcase exist; no backend feature modules |
| `src/hooks/`                   | Shared non-business React hooks                     | Not needed yet                                                  |
| `src/layouts/`                 | Admin and future authentication layouts             | AdminLayout exists; login remains preview-only                  |
| `src/lib/`                     | Shared infrastructure integrations                  | Not needed; no Firebase or network integration                  |
| `src/routes/`                  | Route metadata and future client access controls    | Navigation metadata exists; no guard yet                        |
| `src/styles/`                  | Tokens, fonts, global and scoped CSS                | Implemented                                                     |
| `src/types/`                   | Truly shared contracts                              | Not needed yet                                                  |
| `src/utils/`                   | Pure, reusable helpers                              | Class-name helper exists                                        |
| `src/tests/`                   | Shared test setup and integration tests             | Implemented                                                     |
| `tests/e2e/`                   | Future browser end-to-end tests                     | Not created in C1                                               |
| `docs/`                        | Longer technical records and design references      | Not needed yet; current documents and references are at root    |

Potential C2–C9 business modules are `auth`, `dashboard`, `products`, `categories`, `brands`, `inventory`, `media`, `promotions`, `orders`, and `audit`. Create them in milestone order as working implementation requires. Do not prebuild empty directories or install future libraries solely to express this tree.

## Feature module convention and responsibilities

A simple feature can start with one page and a test. A complex feature may add `pages/`, `components/`, `hooks/`, `services/`, `repositories/`, `models/`, `schemas/`, `mappers/`, `utils/`, `tests/`, and a public `index.ts`. Add each folder only when it has a distinct responsibility:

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

C1 has no Firebase SDK, no Firebase initialization and no live calls. In C2, centralize staging-only Firebase Web initialization under `src/lib/` with validated `src/config/` values. Fail closed on missing or non-staging configuration; do not silently select production. Keep Firebase Admin SDK, Cloud Functions, Firestore and Storage rules, server-managed roles, and deployment workflows in the existing Android/backend repository.

The existing B5 model combines a server-issued `trennexRole=admin` claim, an active `adminRoleGrants/{uid}` record, successful operation state, positive grant version and exact permission scope. The supported scopes are `catalog`, `inventory`, `orders`, `reviews`, `promotions`, `media` and `audit`. Backend operations must verify the nonrevoked ID token and recheck relevant grant/version state in the privileged write path. Route guards and client permission checks are usability controls only. Privileged mutations need trusted validation and immutable audit records. Do not create accounts or grants in frontend code.

Normalize infrastructure failures into feature-level, user-safe errors. Show recoverable retry where appropriate and distinguish unauthenticated, unauthorized, offline, validation and server failures. Preserve technical details in safe development diagnostics without exposing tokens, personal data, raw prompts or secrets. Never display a successful mutation until the backend confirms it. Do not retry non-idempotent mutations automatically without an idempotency key or reviewed contract.

App Check enforcement, the Android provider setup, backend rules and IAM remain unchanged. A+B verification deferrals were approved only for progression and remain open. Genuine Play Integrity, per-service classifications, enforcement readiness and the Shopping Assistant token status are not established by C1.

## Cross-repository coordination

The web and Android applications use separate Git histories and lock/build files. Future admin features must agree with the backend repository on document/API schemas, callable names and regions, scope names, grant/version semantics, error codes, image/storage paths, and audit behavior. Treat these as versioned compatibility contracts. Review both sides before a breaking schema or endpoint change; add contract and emulator tests at the boundary. Coordinate staging deploy order so the backend supports a new web client before the client relies on it. Roll out and verify in `trennex-staging-ebbeb`; production needs a separate decision. C1 never modifies the backend repository.

## Naming and testing

Use PascalCase for React components and page files, camelCase for hooks/functions and lower-case feature folders. Name hooks `useX`. Keep CSS class names descriptive and consume centralized tokens. Use domain words consistently with the backend contract. Prefer named exports for reusable pieces and a narrow public feature index when cross-feature imports become necessary.

Use Vitest and React Testing Library for meaningful component and route behavior, keyboard interaction and disconnected-mode safety. Add pure unit tests for future models, schemas and mappers, feature integration tests for repository/service boundaries, and authorization/denial tests in the backend repository. Add browser end-to-end tests under `tests/e2e` when real flows justify them. Test failure, offline and denied paths as well as success. Required C1 checks are `npm run typecheck`, `npm run lint`, `npm run format`, `npm test`, `npm run build` and `git diff --check`.

## Introducing a future feature

1. Read this document, `DESIGN_SYSTEM.md`, `PLAN.md`, `DEVELOPMENT_STATUS.md` and `TRENNEX_FEATURE_ROADMAP.md`; confirm the milestone and deferred gates.
2. Inspect the current backend contracts and staging rules read-only. Agree on required API/schema changes before coding either repository.
3. Define a small domain contract and page boundary. Add only the folders and dependencies the implementation needs.
4. Keep data access behind a service/repository seam that performs validation and mapping where useful. Keep pure rules React/Firebase independent.
5. Add accessible loading, empty, error, offline and denied states; use the approved tokens and components.
6. Add meaningful tests and run the verification commands. Record exact evidence and limits in `DEVELOPMENT_STATUS.md`.
7. Do not deploy, modify production, or treat deferred A+B checks as passed without their own verification and owner authorization.
