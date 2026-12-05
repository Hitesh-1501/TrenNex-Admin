# C4 consolidated pre-deployment refinement — 2026-12-04

**Status:** Major milestone C remains open; C4 is the current development phase. C4.1–C4.5 are locally implemented and this consolidated quality gate is complete at the local-test level. C4.6 deployment and live acceptance are pending. Earlier C4 documents remain dated implementation history; this report describes the current contracts.

## Resolved local limitations

- Category, brand and product references outside selector pages resolve through a bounded, trusted ID lookup. Product list/detail/form labels show the actual names without downloading the entire catalog; existing selected values remain visible during edit.
- Product/variant media selection now browses bounded existing product pages and variant pages with names and approved previews. Selection sends only trusted source IDs; the backend validates/copies existing approved media. Missing media and network/error states are explicit. Variant lists show their validated approved images without N+1 detail calls. Upload and media management remain C5.
- Server-derived publication readiness now returns fixed, actionable reason codes bound to the product revision. The UI enables publishing only after the current revision is verified ready. The actual publish callable remains transactionally authoritative; zero stock is allowed.
- An uncertain mutation stores only UID/grant-scoped operation identifiers and expiry in session storage, with no payload, token or business record. After reload, the catalog blocks further mutation until trusted reconciliation confirms `COMMITTED`; an `UNCONFIRMED` result stays blocked for operator review. Same-grant 45-second authorization revalidation preserves the in-memory exact attempt. Changed grants/accounts cannot reconcile another identity's operation.
- Product/variant mutation invalidation now targets protected product queries and dashboard statistics, while the parent detail and variant state refresh. No persistent privileged Query cache was introduced.
- The intermittent lazy chart assertion was traced to test-worker resource contention. Vitest now uses four workers; the chart and route lazy modules are preloaded before timed assertions. Meaningful assertions were retained.

## Architecture and security

The populated feature tree remains `src/features/{categories,brands,products,catalog-view}`. Products owns `pages`, `components`, `hooks`, `services`, `schemas`, `types`, `utils`, `variants` and `lifecycle` where populated. Shared `src/lib/catalog` validates strict versioned callable responses; `src/components/catalog` and `src/styles/catalog.css` own shared presentation and tokens. `src/app/providers` owns the protected memory-only Query cache. Presentation does not call Firebase directly. All staging callables require backend verified Auth, current exact catalog grant and SDK-managed App Check. No live Firebase call, new runtime package, backend bypass, direct Storage write or design-system redesign was added.

## Local verification

- `npm run typecheck`, `npm run lint`, `npm run format` (`prettier --check`), `npm run build`: pass (exit 0).
- Full `npm test` three consecutive final runs after the icon-picker regression test: **167/167 in 25 files** each, exits **0, 0, 0**. Before the worker cap, one full run had a lazy-chart timeout (165/166) and an earlier run had five outdated test-mock failures (161/166); both were corrected and are not counted among the three passes.
- `npm audit --audit-level=low`: **0 vulnerabilities**, exit 0 on the final advisory query.
- Backend Functions 51/51, rules 38/38, catalog/demo integrations and Android staging build/lint passed as recorded in backend `ADMIN_CATALOG_C4_REFINEMENT.md`.
- Browser width-by-width C4 verification remains pending: the in-app browser timed out reaching the local fixture and Windows computer use stopped because it could not confidently verify the active browser URL. The temporary disconnected fixture was removed. CSS and component tests passed, but they are not visual acceptance evidence.

## Changed-file inventory

Documentation: `ARCHITECTURE.md`, `CATALOG_C43_IMPLEMENTATION.md`, `CATALOG_C44_IMPLEMENTATION.md`, `CATALOG_C45_IMPLEMENTATION.md`, `DEVELOPMENT_STATUS.md`, `PLAN.md`, `README.md`, `TRENNEX_FEATURE_ROADMAP.md`, and this report.

Application: `src/features/catalog-view/CatalogViewProvider.tsx`, `recovery.ts`, `tests/recovery.test.tsx`; `src/features/categories/components/CategoryForm.tsx`; `src/features/dashboard/tests/dashboard-page.test.tsx`; `src/features/products/components/ApprovedMediaPicker.tsx`, `ProductForm.tsx`; `src/features/products/hooks/useApprovedMedia.ts`, `useProductReferences.ts`, `useProducts.ts`; `src/features/products/lifecycle/components/ProductLifecycle.tsx`, `hooks/useProductReadiness.ts`; `src/features/products/pages/ProductDetailPage.tsx`, `ProductsPage.tsx`; `src/features/products/services/products.service.ts`; `src/features/products/tests/approved-media.test.tsx`, `product-detail.test.tsx`, `product-form.test.tsx`, `products.test.tsx`, `variant-contract.test.ts`, `variant-ui.test.tsx`, `variants-section.test.tsx`; `src/features/products/variants/components/VariantForm.tsx`, `VariantsSection.tsx`, `hooks/useVariants.ts`; `src/lib/catalog/catalog.ts`; `src/styles/catalog.css`; `src/tests/catalog-forms.test.tsx`, `setup.ts`, `staging-routes.test.tsx`; and `vite.config.ts`. Nothing is staged or committed.

## Pending acceptance

C4.6 must deploy reviewed backend/indexes after a guarded staging migration, then verify real category/brand/product/variant flows, grant changes, browser widths, Android physical-device compatibility and cloud cost/latency. Hosted Web App Check and the prior A+B/C2/C3 limitations remain open. C5 owns inventory quantity and new media workflows; no live permission, grant, resource, commit or push was changed.
