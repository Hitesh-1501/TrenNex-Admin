# C4.3 category and brand management UI

> **Historical C4.3 snapshot.** Current icon discovery and bounded reference contracts are in `CATALOG_C4_REFINEMENT.md`; C4.6 remains the live acceptance gate.

**Current local contract refinement, 2026-12-04.** Major milestone C remains open. C4.1 is approved; C4.2 is locally complete but undeployed. C4.3 implements the two catalog management screens against the enriched C4.2.1 callable list contract. C4.4 product UI is next. C4.6 remains the combined backend deployment, migration/index review, live catalog integration and Android compatibility acceptance gate.

## Populated structure

```text
src/
  app/providers/DashboardQueryProvider.tsx     protected memory-only Query cache lifecycle
  components/catalog/                           reusable dialog, status and recovery presentation
  features/categories/
    pages/CategoriesPage.tsx                     route composition, filters and cursor navigation
    components/CategoryForm.tsx                  Hook Form fields and parent/icon source picker
    hooks/useCategories.ts                       scoped queries and mutations
    services/categories.service.ts               three category callable wrappers
    schemas/category-form.schema.ts              creation/edit validation
    index.ts                                     page export
  features/catalog-view/
    CatalogViewContext.ts                        same-session view and mutation-attempt contracts
    CatalogViewProvider.tsx                      retain through revalidation; reset on account/grant change
    components/CatalogLifecycleDialog.tsx       feature-owned lifecycle retry handling
    index.ts                                     narrow provider/hook/dialog exports
  features/brands/
    pages/BrandsPage.tsx                          route composition, filters and cursor navigation
    components/BrandForm.tsx                     Hook Form fields
    hooks/useBrands.ts                           scoped queries and mutations
    services/brands.service.ts                   three brand callable wrappers
    schemas/brand-form.schema.ts                 creation/edit validation
    index.ts                                     page export
  lib/catalog/catalog.ts                         shared Zod wire schemas, sanitized errors, callable transport and keys
  styles/catalog.css                             Obsidian & Copper responsive presentation
  tests/catalog-*.test.*                         contract, form and page controls
```

## Screens and backend contract

Staging `/categories` and `/brands` require the existing exact `catalog` permission gate. The pages show bounded 25-item cursor lists with supported active filters; categories also use the supported parent filter. They provide create/edit forms, explicit activation and deactivation confirmation, manual refresh, loading, empty, error and offline states, and server-confirmed notices. Category child activation is disabled; root activation remains subject to the backend's approved-icon prerequisite. Deactivation dependencies are authoritative on the backend. There is no delete, search, product count or fabricated statistic.

The six wrappers call `listAdminCategories`, `saveAdminCategory`, `setAdminCategoryActive`, `listAdminBrands`, `saveAdminBrand`, and `setAdminBrandActive` through the existing staging `asia-south1` Functions initializer. The SDK attaches Auth and App Check; UI components never call Firebase. The shared transport validates strict `{schemaVersion:1,result:{...}}` envelopes with Zod before data enters Query cache. Requests contain only supported filter/patch fields. React Hook Form and Zod enforce bounded name, description and sort order; backend validation remains authoritative. IDs and slugs are server-owned. New records are inactive.

**Resolved list contract:** `listAdminCategories` now returns the existing description as a string and approved icon as an explicit `{storagePath,url,altText?}` object or `null`. `listAdminBrands` returns the existing description as a string. Missing descriptions normalize to `''`; missing or unapproved category icons normalize to `null`. The backend allowlists public fields and does not spread arbitrary Firestore data or private icon metadata. Strict frontend schemas reject additional response fields. Fresh list results directly render existing icon thumbnails, prefill both description forms, and identify which bounded root picker choices carry an approved icon. An untouched description or icon is omitted from an edit patch; the explicit clear control sends `description: ''`. Backend validation of icon sources remains authoritative. Existing fields, cursor pagination, filters, revisions and authorization checks remain intact.

## Security and mutation behavior

Query keys include staging project, verified UID, grant version, sorted exact scopes, feature, active/parent filters and cursor. The protected Query provider cancels and removes dashboard and catalog data on logout, account switch, grant/scope change or final authorization loss, while retaining same-session cache through routine revalidation. The catalog view provider retains filters, cursor position and in-flight mutation attempts through that temporary route unmount; it resets on a changed trusted grant. Reads check abort state after callable responses. No privileged response persists in browser storage. Successful mutations invalidate catalog and dashboard queries. Mutation requests use `crypto.randomUUID()` operation IDs and expected revisions for edits/lifecycle changes. The exact request and ID remain in owner/grant-scoped memory through routine revalidation; an uncertain same-payload retry reuses them. The UI blocks a different mutation while an uncertain one awaits reconciliation, preventing a fresh ID from silently duplicating a create. No optimistic success is shown. Revision conflict preserves form input and requires refresh/review; uncertain outcomes are explicitly labelled. This memory-only recovery state does not survive a full browser reload: before a later new create, the operator must reconcile the backend record or audit result. The backend, not UI gates, is the authorization authority.

## Verification and remaining gate

Local tests use mocked Functions/service boundaries and isolated fixtures. The backend catalog integration test uses only the local Firestore emulator. No C4 callable has been read or mutated in live Firebase. Local-preview mode remains the disconnected C1 experience and does not impersonate staging catalog operations. Responsive catalog tables scroll within their surface; the sidebar retains its 850px breakpoint. Browser visual evidence is recorded separately in `DEVELOPMENT_STATUS.md` when available. C4.6 must deploy/review backend callables, migration and indexes with owner approval, verify real category/brand reads and mutation lifecycle, inspect actual icon/description behavior, test mobile access and Android customer compatibility, and measure live query cost/latency. App Check enforcement, production, Hosting, temporary test-account cleanup and prior A+B/C2/C3 limitations remain separate.
