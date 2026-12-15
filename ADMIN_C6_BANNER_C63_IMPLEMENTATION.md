# C6.3 — Banner Management Admin UI

> **Historical C6.3 snapshot:** C6.5 now supports published PROMOTION banner destinations through trusted campaign selection. The draft-only statements below describe the earlier C6.3 checkpoint; see `ADMIN_C6_MARKETING_C65_IMPLEMENTATION.md` for current local behavior.

**Status (11 December 2026):** locally implemented for technical review. No C6 staging deployment or live acceptance is claimed. The backend C6.2 source and C6.3 followups must be integrated and deployed before authenticated browser acceptance.

## Feature ownership and routes

`src/features/marketing/banners/` owns the strict wire and form schemas, trusted callable service, scoped Query hooks, grant-scoped operation recovery, form utilities, components, pages and tests. `src/features/marketing/index.ts` exports only route pages and their provider. Shared routing, navigation and Query-cache clearing remain in the application shell. The reusable approved-media picker remains in `features/media` and selects the promotions-scoped `listAdminApprovedBannerMedia` callable without granting full media management. No presentation component performs a direct Firestore write.

Protected staging routes: `/banners` (cursor-paged list), `/banners/new` (draft), `/banners/:bannerId` (managed detail/edit/lifecycle or legacy read-only detail). They require the existing `promotions` grant. C1 disconnected preview stays disconnected. The `/promotions` C6.4 placeholder is unchanged.

## Exact trusted contracts

The UI calls `listAdminBanners`, `getAdminBanner`, `saveAdminBanner`, `publishAdminBanner`, `setAdminBannerActive`, `archiveAdminBanner`, `reconcileAdminMarketingOperation`, `listAdminApprovedBannerMedia`, and the new read-only `listAdminBannerDestinations`. Responses use `{schemaVersion:1,result:…}` and strict Zod parsing. The destination call takes `{type:PRODUCT|CATEGORY|BRAND,limit:1..25,cursor?}` and returns allowlisted `{id,name,availability?}` rows in bounded document-ID pages. It requires the promotions scope and revalidates the same grant after reading; it does not expose catalog mutation or Media Library management. Only eligible active targets appear in the selector. The server rechecks eligibility at publication. No arbitrary URL destination is accepted.

The editor collects title, subtitle, image, alt text, placement, typed destination, display order, and optional local start/end times; it converts the browser's local time to UTC ISO for the backend. PROMOTION targets are labelled draft only. The mobile Home composition uses the Android image carousel's center-cropped 239dp proportions; title/subtitle are shown as editorial context below the image because the current Android Home renders only the image. It is an approximate preview. Existing legacy v1 banners appear separately and remain read only. Filters are limited to server-supported status and activation; cursor pagination uses the server's cursor without invented totals or global search.

## Security and recovery

All writes pass through the trusted callable and include a new UUID and expected revision. The operation provider stores only the operation ID, action and grant fingerprint in tab session storage. An uncertain response blocks new mutations until trusted reconciliation confirms COMMITTED; an identical request may be retried only while its exact payload remains in memory. UNCONFIRMED never authorizes a replacement operation. A backend operation-ID reuse response marks the tab evidence for operator review; automatic retry and reconciliation are blocked because the prior committed result could belong to a different payload. Confirmed success clears only the matching marker and invalidates marketing/dashboard queries. Definite validation or revision errors clear the marker and require a fresh review. Account or grant changes unmount the provider and cancel/remove marketing queries. Same-grant background revalidation leaves route/form state mounted. Backend RBAC, revision, audit, idempotency and App Check remain authoritative.

The related backend followup adds a capacity document to serialize concurrent first-time publications and a promotions-only destination list callable. The Firestore rule denies client reads/writes to the capacity document. These change the future C6 export inventory from 45 to **46**; existing C5 artifact/deployment manifests remain intentionally unchanged and must be replaced by a separately reviewed C6.7 manifest. No composite index was added; the source still declares 36.

## Verification and limits

Focused Web banner/navigation/media tests, full Web suite, typecheck, lint, non-writing formatting, build, architecture tests and dependency audit are recorded with exact counts in `DEVELOPMENT_STATUS.md`. Backend affected unit/syntax checks passed. The banner emulator integration and Firestore Rules regression were added but could not execute locally because `java` is absent from PATH; PR CI now includes banner integration and must run it on Linux/Node 22. Authenticated desktop/mobile banner browser verification and staging acceptance remain C6.7 work after reviewed backend deployment. Existing C5 and A+B deferred limitations remain unchanged.

## Populated structure

```text
src/features/marketing/
  index.ts
  banners/
    components/{BannerForm,BannerPreview,BannerRecoveryNotice}.tsx
    context/{banner-operation-context.ts,BannerOperationProvider.tsx}
    hooks/{useBannerOperation,useBanners}.ts
    pages/{BannersPage,BannerDetailPage}.tsx
    schemas/banner.schema.ts
    services/banner.service.ts
    utils/{banner-form,banner-message,banner-recovery}.ts
    tests/{banner-contract,banner-operation,banner-recovery,banner-ui,fixtures}.*
src/styles/marketing.css
```

## Exact C6.3 changed paths

Web Admin (the four top-level status/architecture files already had C6.1 edits, which were preserved and updated):

```text
ARCHITECTURE.md
DEVELOPMENT_STATUS.md
PLAN.md
TRENNEX_FEATURE_ROADMAP.md
ADMIN_C6_BANNER_C63_IMPLEMENTATION.md
src/app/providers/DashboardQueryProvider.tsx
src/config/navigation.ts
src/features/media/components/ApprovedAssetPicker.tsx
src/features/media/hooks/useMedia.ts
src/features/media/services/media.service.ts
src/features/media/tests/media-ui.test.tsx
src/features/marketing/index.ts
src/features/marketing/banners/components/BannerForm.tsx
src/features/marketing/banners/components/BannerPreview.tsx
src/features/marketing/banners/components/BannerRecoveryNotice.tsx
src/features/marketing/banners/context/BannerOperationProvider.tsx
src/features/marketing/banners/context/banner-operation-context.ts
src/features/marketing/banners/hooks/useBannerOperation.ts
src/features/marketing/banners/hooks/useBanners.ts
src/features/marketing/banners/pages/BannerDetailPage.tsx
src/features/marketing/banners/pages/BannersPage.tsx
src/features/marketing/banners/schemas/banner.schema.ts
src/features/marketing/banners/services/banner.service.ts
src/features/marketing/banners/tests/banner-contract.test.ts
src/features/marketing/banners/tests/banner-operation.test.tsx
src/features/marketing/banners/tests/banner-recovery.test.ts
src/features/marketing/banners/tests/banner-ui.test.tsx
src/features/marketing/banners/tests/fixtures.ts
src/features/marketing/banners/utils/banner-form.ts
src/features/marketing/banners/utils/banner-message.ts
src/features/marketing/banners/utils/banner-recovery.ts
src/routes/AuthorizationGate.tsx
src/styles/index.css
src/styles/marketing.css
src/tests/authorization.test.tsx
src/tests/navigation.test.tsx
```

Backend C6.3 followups (the existing C6.1/C6.2 uncommitted implementation remains in the worktree):

```text
.github/workflows/pr-validation.yml
ADMIN_C6_BANNER_C62_IMPLEMENTATION.md
DEVELOPMENT_STATUS.md
PLAN.md
TRENNEX_FEATURE_ROADMAP.md
firebase-tests/tests/firestore.rules.test.mjs
firestore.rules
functions/admin/catalog/banner-destinations.js
functions/admin/catalog/banner-destinations.test.js
functions/admin/marketing/banner-repository.js
functions/admin/marketing/banner-integration-test.js
functions/index.js
functions/package.json
```
