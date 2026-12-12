# C6.5 — Promotions, Coupons and Home Sections Admin UI

**12 December 2026:** implemented locally for technical review. No C6 staging deployment or live acceptance is claimed. C6.6 checkout/Android integration and C6.7 hosted validation, reviewed artifact and live acceptance remain open.

## Scope and contracts

The promotions-gated routes `/promotions`, `/promotions/:campaignId`, `/coupons`, `/coupons/:couponId`, `/home-sections` and `/home-sections/:sectionId` provide bounded list/detail, draft creation, supported editing and lifecycle actions. `src/features/marketing/{campaigns,coupons,home-sections}` owns feature pages; `marketing/shared` owns strict Zod wire/form contracts, callable services, grant-scoped Query hooks, pure form arithmetic, target/campaign pickers and operation recovery. Banners retain their feature module. App shell owns routes/navigation. No presentation component performs a direct Firestore write.

Campaigns call `list/get/save/publish/setActive/archiveAdminCampaign` using the exact C6.4 v2 DTO and `expectedRevision`. FLASH_SALE, SEASONAL and STANDARD support PRODUCT/CATEGORY/BRAND targets (1–20 IDs), percent basis points or fixed INR minor units, optional min/cap and UTC schedule. Twenty published campaigns is the backend limit; priority selects one automatic promotion, with no stacking. Coupons call `list/get/create/update/archiveAdminCoupon`; create includes no client code, while update supports only `active`, `endAt`, `globalLimit` and `perUserLimit`. List/detail display `codeLast4` only. Home sections call `list/get/save/publish/setActive/archiveAdminHomeSection`; all five reviewed types, up to 12 products and 12 published sections, optional compatible campaign and legacy read-only records are supported. Banner PROMOTION destinations now use an active published campaign picker; backend reference and schedule checks remain authoritative.

The new backend `listAdminMarketingTargets` is a bounded, promotions-only read in `functions/admin/catalog/banner-destinations.js`. Request is `{type: PRODUCT|CATEGORY|BRAND,limit:1..25,cursor?}`; response allows only `{id,name,availability?}` rows and a grant/purpose-scoped cursor. It includes active out-of-stock products because campaigns allow them. Existing banner and Home selectors still require in-stock/low-stock products. Backend local source now has **66 Functions exports**, 36 indexes and four overrides. The C5 deployment manifest remains unchanged until C6.7 review.

## Security, presentation and recovery

Banner and new marketing providers also reject new operation IDs while the other provider has unresolved recovery evidence; either provider can still reconcile its own original operation. A committed coupon CREATE response without its recoverable full code retains the marker for operator review.

Writes use trusted callable Functions, UUIDs and expected revisions. The grant-bound tab marker stores only entity, action, operation ID and owner fingerprint. Exact request retry is in memory only. UNCONFIRMED blocks new IDs; COMMITTED must match the entity before clearing evidence; collision blocks automatic retry. Confirmed success invalidates marketing/dashboard queries. Account/grant change unmounts protected state and clears protected Query data, while same-grant background checks preserve forms. Coupon full codes from CREATE or same-operation reconciliation live only in a transient confirmation dialog, never in Query, storage, URLs, logs or analytics; closing/leaving/authorization change clears the dialog. The operator must resolve evidence if the original grant is unavailable.

Integer/BigInt conversion maps human percentages to basis points and INR to minor units without floating-point parsing. Local datetime inputs are labelled with the browser timezone and sent as UTC ISO; start is inclusive, expiry exclusive. The sample discount preview is explicitly illustrative; checkout is authoritative and customer discounts await C6.6. Home preview is approximate Android presentation. Obsidian & Copper tokens, focusable native controls, Radix dialog focus, responsive form grids and horizontally scrollable tables are reused. Filtered pages can be empty before a later server cursor because C6.4 filters each bounded document-ID page.

## Verification and outstanding gates

After the full-suite run, the cross-provider and coupon-code recovery checks were added and their two affected operation suites passed **13/13**. The full-suite count below precedes this targeted final check.

Web: **277/277 tests across 47 files**, including marketing form, target, recovery, listing and architecture checks; typecheck, lint, non-writing format and production build passed; dependency audit found **0 vulnerabilities**. Backend target test **2/2** and Functions index syntax passed. Browser acceptance and hosted Node 22 were not performed. C6.6 must handle checkout idempotency, atomic order/stock/coupon redemption, historical pricing and cancellation reversal. C6.7 must review private coupon recovery retention, public Home read cost/latency, legacy content strategy, C6 artifact/export inventory, hosted validation and authenticated desktop/mobile acceptance. The earlier checkout/assistant emulator run interrupted by ambient ADC remains unverified. A+B deferrals, 17 owner requirements and prior conditional limitations remain unchanged.

## Populated structure

```text
src/features/marketing/
  banners/                         existing C6.3 feature, PROMOTION selection updated
  campaigns/pages/                 list and detail
  coupons/pages/                   list and detail
  home-sections/{components,pages}/ form, list and detail
  shared/{components,context,hooks,schemas,services,utils,tests}/
  index.ts                         narrow route/provider exports
```

## Exact C6.5 changed paths

The final recovery refinement also changed `src/features/marketing/banners/context/BannerOperationProvider.tsx` and `src/features/marketing/banners/tests/banner-operation.test.tsx`, and added `src/features/marketing/shared/utils/marketing-recovery-lock.ts`.

Web Admin modified: `ADMIN_C6_BANNER_C63_IMPLEMENTATION.md`, `ARCHITECTURE.md`, `DEVELOPMENT_STATUS.md`, `PLAN.md`, `TRENNEX_FEATURE_ROADMAP.md`, `src/config/navigation.ts`, `src/features/marketing/banners/components/BannerForm.tsx`, `src/features/marketing/banners/components/BannerPreview.tsx`, `src/features/marketing/banners/pages/BannerDetailPage.tsx`, `src/features/marketing/index.ts`, `src/routes/AuthorizationGate.tsx`, `src/styles/marketing.css`.

Web Admin added: `ADMIN_C6_MARKETING_C65_IMPLEMENTATION.md`; `src/features/marketing/campaigns/pages/{CampaignsPage,CampaignDetailPage}.tsx`; `coupons/pages/{CouponsPage,CouponDetailPage}.tsx`; `home-sections/components/SectionForm.tsx` and `home-sections/pages/{HomeSectionsPage,HomeSectionDetailPage}.tsx`; `shared/components/{CampaignPicker,CouponCodeDialog,LifecycleActions,MarketingList,MarketingRecoveryNotice,OfferForm,TargetPicker}.tsx`; `shared/context/{MarketingOperationProvider.tsx,marketing-operation-context.ts}`; `shared/hooks/useMarketingData.ts`; `shared/schemas/marketing.schema.ts`; `shared/services/marketing.service.ts`; `shared/utils/marketing-form.ts`; `shared/tests/{marketing-contract.test.ts,marketing-form-ui.test.tsx,marketing-operation.test.tsx,marketing-picker.test.tsx,marketing-ui.test.tsx}`. All abbreviated feature paths after the semicolon remain beneath `src/features/marketing/`.

Backend C6.5 changes: `functions/admin/catalog/banner-destinations.js`, `functions/admin/catalog/banner-destinations.test.js`, `functions/index.js`, `DEVELOPMENT_STATUS.md`, `PLAN.md`, `TRENNEX_FEATURE_ROADMAP.md`. Existing uncommitted C6.4 changes and six unrelated `.idea` files were preserved. No deployment manifest, workflow, Rules, Android source, environment file or dependency was modified for C6.5.
