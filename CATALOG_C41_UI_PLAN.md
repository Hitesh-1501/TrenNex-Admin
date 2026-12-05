# C4.1 Web Admin catalog UI architecture proposal

> **Historical C4.1 proposal.** Approved and superseded for category/brand implementation by `CATALOG_C43_IMPLEMENTATION.md`. C4.2 is locally complete but undeployed; C4.3 is locally implemented; C4.4 is next. The original proposal and its earlier open decisions below are preserved as history.

**Status, 2026-12-03: reviewed proposal pending owner approval; no UI implemented.** Major milestone C remains open. C4.1 plans the catalog experience; C4.2 trusted backend is next. The canonical existing schema, lifecycle, callable, security, index and acceptance proposal is `D:\AndroidStudioProjects\TrenNex\ADMIN_CATALOG_C41.md`. This document covers the Web Admin feature boundary and screens without duplicating that contract. C3 remains conditionally accepted for its staging dashboard scope.

## Existing structure and boundary

The current web tree has `src/features/{auth,authorization,dashboard,overview,preview,showcase}`, `src/app/providers/DashboardQueryProvider.tsx`, shared `src/components/{ui,forms,feedback,navigation}`, `src/config/navigation.ts`, `src/routes`, and `src/lib/firebase/functions.ts`. Staging `/products`, `/categories` and `/brands` are permission-gated `ProtectedPlaceholderPage` routes, while local-preview routes remain disconnected. Dashboard uses validated callable service → TanStack Query hook → page/components; authorization and dashboard cache are in-memory. Cross-directory `src` imports use `@/`. Shared components do not import a feature. The catalog plan retains these boundaries, the TN brand, Obsidian & Copper tokens, visible focus, reduced motion and the existing 850px navigation breakpoint. No new design system is proposed.

## Proposed populated structure (create only during approved C4.3–C4.5)

```text
src/
  features/
    categories/
      pages/CategoriesPage.tsx                 # route composition and permission state
      components/{CategoryList,CategoryForm}.tsx
      hooks/useCategories.ts                   # scoped Query lists/mutations
      services/categories.service.ts           # catalog callables through shared Functions SDK
      schemas/categories.schema.ts             # Zod wire and form contracts
      types/categories.types.ts                # public feature contracts
      utils/category-tree.ts                   # pure bounded hierarchy presentation
      tests/*.test.*
      index.ts                                  # narrow page/type exports only
    brands/
      pages/BrandsPage.tsx
      components/{BrandList,BrandForm}.tsx
      hooks/useBrands.ts
      services/brands.service.ts
      schemas/brands.schema.ts
      types/brands.types.ts
      tests/*.test.*
      index.ts
    products/
      pages/{ProductsPage,ProductDetailPage}.tsx
      components/{ProductList,ProductForm,VariantList,VariantForm,PublishConfirm}.tsx
      hooks/{useProducts,useVariants}.ts
      services/{products,variants}.service.ts
      schemas/{products,variants}.schema.ts
      types/{products,variants}.types.ts
      utils/product-format.ts                  # pure INR minor-unit presentation
      tests/*.test.*
      index.ts
  app/providers/                               # reuse existing scoped Query lifecycle
  components/                                  # reuse existing shared UI/states
  config/navigation.ts                         # existing permission-gated entries
  lib/firebase/functions.ts                    # existing staging SDK initializer
```

Variants stay inside `products` because every variant is product-scoped; no independent variant route or cross-feature private import is needed. The shown files are responsibility examples, not scaffolding to create all at once. Reuse the existing shared Query provider only after confirming catalog cache ownership can be isolated by UID, grant version and scope without destabilizing dashboard cache. Pages compose routes; components render; hooks own server state; services call Functions; Zod validates the versioned wire; pure utilities have no React/Firebase dependency. No privileged SDK call appears in presentation.

## Screen and interaction plan

| Phase and screen          | Planned behavior                                                                                                                                                                 | Boundary and states                                                                                                                                                                                                           |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C4.3 Categories           | Bounded cursor list or hierarchy page, create/edit drawer/dialog, parent selector, active state and order controls.                                                              | Show parent path and descendant constraints; active child creation is disabled until Android hierarchy compatibility is approved. Empty/loading/offline/error/unauthorized and pending mutation states use shared components. |
| C4.3 Brands               | Bounded list, create/edit, active toggle, optional reference summary only if an exact bounded aggregate is approved.                                                             | Deactivation confirmation explains active product dependency; no invented product count.                                                                                                                                      |
| C4.4 Products             | Paginated list with supported status/category/brand filters and name-prefix search; draft creation, detail and edit.                                                             | C4.4 does **not** expose publish until C4.5 variants and backend zero-stock initialization exist. `DRAFT` and `ACTIVE` are distinct; `ARCHIVED` is proposed pending approval. No arbitrary full-text search or offset pages.  |
| C4.5 Variants and publish | Product-specific bounded variants, SKU/attributes/INR minor-unit pricing, active toggle, read-only stock if separate inventory scope is verified; publish/archive confirmations. | Show exact publish prerequisites, zero-stock outcome and cart/order effects. Catalog scope alone never reveals inventory quantities. No stock adjustment or image upload.                                                     |

Forms label required inputs, show field-level and form-level errors, preserve draft values through retry, disable duplicate submissions, and retain the same `operationId` for a retry of one intent. Backend validation remains authoritative. Optimistic concurrency errors show a reload-and-review path, never silently overwrite another administrator. Archive/deactivation dialogs name affected references only when the backend has a verified bounded result. Status is conveyed with text and icons, not color alone. Keyboard users can reach tables, filters, dialogs and confirmations; focus moves into dialogs and returns to the triggering control. Mobile layouts stack filters/forms, use an internally scrollable table/card list and keep action controls visible without page-wide horizontal overflow. Reduced-motion preferences remain respected.

## Query state, test and phase gates

Key each catalog query by staging project, Auth UID, trusted grant version, exact scopes, entity, filters and cursor. Cancel/remove privileged caches on logout, account switch, scope/grant change or authorization loss; discard late callable responses. Successful mutations invalidate the relevant entity list/detail, dependent product references and C3 dashboard catalog counts. Never display optimistic success before the audited backend response. The backend reads/writes only through the validated callable service; direct client Firestore writes stay denied.

Frontend tests in C4.3–C4.5 should cover Zod rejection, form validation, pagination/filter cursor reset, stale revision and idempotent retry, permission-gated stock, cache invalidation and late responses, keyboard/focus, accessible errors and responsive widths. C4.6 performs one approved staging acceptance cycle after backend-first deployment and index readiness, including Android customer regressions. C5 media upload/stock changes, C6 promotions, C7 orders, C8 audit viewer, C9 Hosting and Milestone D scale remain separate.

**Open owner decisions:** approve the backend status/legacy-ID/zero-stock/media and hierarchy choices in `ADMIN_CATALOG_C41.md`; choose which bounded admin filters and prefix search to include first. Web Admin PR #2 is verified merged to master as `a86b5eb`; the later C3 documentation commit `0dac697` remains on the development branch and is not in master. Existing records do not confirm temporary scoped test account/grant cleanup. Resolve that governance item without changing Firebase grants during C4.1.
