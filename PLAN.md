# TrenNex Admin plan

## C7.8A fresh staging environment

A separate provisional `trennex-c7-staging` mode is prepared locally. It requires genuine Firebase app configuration after separate owner-approved project creation. Existing C6 staging and demo modes remain available. The backend fresh bootstrap, release evidence and deployed acceptance remain pending; this Web configuration does not authorize deployment.

## C7.8 normal app local testing available

Run `npm run dev:emulator` against the guarded `demo-trennex` Auth/Firestore/Functions/Storage emulators and synthetic grant fixture. The real protected dashboard, Orders and Reviews routes loaded with synthetic admin sign-in. This enables owner-assisted local workflows; substantive browser acceptance and staging release remain open. The companion C7.8 report records review reconciliation and unresolved release barriers.

## C7.8 local integration checkpoint — release blocked

The Web Admin functional source is unchanged. Its C7.7 Orders, Reviews and dashboard contracts remain locally testable; the companion backend/Android repository adds batch customer review eligibility and Android public review paging. The C7.8 report documents the unresolved old-writer barrier, trusted attestation and live evidence collector, rating reconciliation and owner acceptance gates. The C7 staging workflows remain disabled.

## C7.7 trusted review moderation — local implementation

Protected Reviews routes now use scoped Admin callables, strict DTO validation, bounded list filters and pagination, confirmation reasons and a project/actor/grant-bound durable recovery journal. Backend moderation and Android publication are described in the companion C7.7 report. Manual browser acceptance, hosted Node 22 and reviewed staging release remain C7.8 gates.

## C7.6 trusted reviews — compatibility checkpoint

The companion backend/Android repository adds private customer review callables and pending moderation records. Web Admin's existing `reviews` permission remains a grant scope only; no direct review reads or moderation UI are added. C7.7 will use trusted scoped moderation APIs and public projections. See the companion `C7_6_TRUSTED_CUSTOMER_REVIEW_IMPLEMENTATION.md`. C7.8 owns consolidated browser acceptance and staging release.

## C7.5 local implementation — locally verified

Orders now presents trusted cancellation and return actions, reason/disposition confirmations, status filters, lifecycle events and simulated refund summaries. The existing project/actor-bound durable recovery flow includes exact C7.5 request identity while retaining older packing and shipment entries. Backend and Android changes are recorded in the companion `C7_5_CANCELLATION_RETURNS_AND_SIMULATED_REFUNDS_IMPLEMENTATION.md`. Manual browser acceptance and staging release remain deferred to C7.8. Earlier checkpoints below are historical.

## C7.4 local implementation checkpoint

Orders now validates the expanded lifecycle, displays simulated shipment and recorded progress, and offers only trusted allowed actions. The existing operation journal and explicit reconciliation flow cover each action while preserving older packing entries. Backend lifecycle and Android timeline are in the companion repository. See `C7_4_SHIPMENT_TRACKING_AND_DELIVERY_IMPLEMENTATION.md` there for verification and C7.8 gates. Earlier sections below are historical checkpoints.

## C7.3.4/C7.3.5 local checkpoint — conditional

Final local functional closure check: the actor-isolation regression and restored-UNCONFIRMED notice correction are covered by the 355-pass, 2-skip Web suite; typecheck, lint, format and build pass. Manual browser, hosted Node 22 and staging gates remain pending. The 20-slot unresolved-journal capacity policy awaits owner acceptance. See the C7.3.4/C7.3.5 reports.

The Orders detail page has guarded MARK_PACKED confirmation and a bounded, minimal localStorage recovery journal. Reloaded operations are reconciliation-only; a failed journal write blocks mutation. Actual Web SDK service and Zod contracts passed against guarded `demo-trennex` emulators. Manual browser UI and authenticated browser workflows, hosted Node 22 CI and staging acceptance remain pending. No C7.4 work is implied. See `ADMIN_C7_3_4_PACKING_AND_OPERATION_RECOVERY.md` and `ADMIN_C7_3_5_CONSOLIDATED_ORDERS_VERIFICATION.md`; previous checkpoints below are historical.

## Current C7.3 position — Orders listing and detail

C7.3.2 and C7.3.3 now provide protected staging Orders listing, detail and recorded PACKED timeline pages using the existing C7.3.1 read contracts. C7.3.4 packing/recovery controls and C7.3.5 consolidated verification remain open. This is local Web implementation, not staging acceptance; no backend or Android functional source changed. See `ADMIN_C7_3_2_ORDERS_LISTING_PAGE.md` and `ADMIN_C7_3_3_ORDER_DETAILS_AND_TIMELINE.md`. Earlier checkpoints below remain historical.

## Current C7.3 position — API foundation

C7.3.1 adds strict Web Admin order callable contracts, service wrappers, scoped read hooks and a pure operation-recovery foundation without replacing the `/orders` placeholder. C7.3.2 listing, C7.3.3 detail/timeline, C7.3.4 packing/recovery UI and C7.3.5 consolidated verification remain separate owner-review steps. No C7 staging deployment or C7.3 completion is implied. See `ADMIN_C7_3_1_ORDER_API_FOUNDATION.md`.

## Latest local position — C7.2.5 verification

Dashboard v2 remains explicitly unverified and v3 renders distinct current, as-of, pending, initializing, reconciliation, invalid and unavailable states. The presentation matrix and targeted backend recovery checks pass locally; C7.2 local technical closure is recommended pending owner approval. Staging release and environmental gates remain separate. `/orders` is still a protected placeholder, C7.3 has not started, and no staging action is authorized.

## Current project position — C7.2.5 local outbox metrics

The owner approved a local transactional outbox design. The backend now has a local checkout contribution, bounded processor, generation/reconciliation tools and dashboard v3 response; Web Dashboard accepts v2 as unverified and v3 with explicit coverage states. This is not deployed or staging accepted. C7.2/C7/Milestone C remain open; C7.3 has not started. See the backend `C7_2_5_TRUSTED_DASHBOARD_METRICS_AND_FINAL_VERIFICATION.md` for verification and outstanding gates.

## Previous project position — C7.2.3 dashboard compatibility, C7.2.4 local verification

C7.2.1 and C7.2.2 are owner-approved local backend implementations. C7.2.3 locally coordinates dashboard response schema v2, corrected placement labels, backend Rules and indexes. The Web `/orders` placeholder is unchanged. Query-matched historical counts are explicitly unverified, and nonempty monetary values stay unavailable pending a separately approved integrity design. C7.2.4 local verification found a dashboard integrity blocker; hosted/staging/owner gates remain open. C7.3, C7 and Milestone C are not complete; C6 and A+B deferrals stand.

## Current project position — C7.2.2 backend local technical review

C7.1 is owner approved. The backend locally implements C7.2.1 reads and C7.2.2 packing/reconciliation; see its `C7_2_2_TRUSTED_ORDER_MUTATIONS_AND_RECOVERY.md`. Web `/orders` remains a protected placeholder with no source/UI change. C7.2.3 must close direct Admin order Rules reads, dashboard v1/v2 compatibility and indexes before C7.2.4 reviewed staging rollout. C7.2, C7 and major Milestone C remain open, with C6 and A+B deferrals unchanged.

## Historical project position — C7.2.1 trusted backend reads in technical review

The owner closed C7.1 architecture and authorized only C7.2.1. The backend repository locally registers `listAdminOrders`, `getAdminOrder` and `listAdminOrderEvents` with validation, signed cursors and rechecked orders-scope authorization. No Web Admin source/UI change occurred; `/orders` remains a protected placeholder. Backend C7.2.2 mutation, C7.2.3 Rules/dashboard/index work and C7.2.4 reviewed staging rollout are pending. The named signing secret is not provisioned. See backend `C7_2_1_TRUSTED_ORDER_BACKEND_FOUNDATION.md`. C7.2, C7 and Milestone C remain open; C6 and A+B deferrals are unchanged. No production access.

## Historical project position — 2026-12-17, C7.1 architecture finalized awaiting owner closure

The backend `C7_1_ORDER_MANAGEMENT_ARCHITECTURE.md` and local `ADMIN_C7_1_ORDER_MANAGEMENT_ARCHITECTURE.md` integrate five owner-approved decisions: `CONFIRMED`/single `status`, inclusive v1/v2 dashboard metrics with no invented revenue, callable-only Admin access and C7.2 Rules closure preserving owner reads, C7.2 `MARK_PACKED` only, and validated current/legacy order treatment without migration. Revision zero, customer-safe events, global operation identity and grant-renewal recovery, signed bounded cursors, precise DTOs and staging index gates are specified. **C7.1 architecture is finalized awaiting final owner closure; C7.2 and Admin order UI have not started.** `/orders` remains a placeholder. C7.4/C7.5/review policies are deferred; C6 acceptance/deferrals stand and Milestone C remains open. Only documentation was changed; no Firebase/live/production access.

## Historical project position — 2026-12-17, C6 accepted for staging

The owner marked development phase C6 complete after the reviewed backend release reached staging and the main Banner, Home section, promotion, checkout and coupon flows passed owner-led live checks. Remaining C6 edge-case and Admin visual checks are deferred, not passed; see `DEVELOPMENT_STATUS.md`. C7 is next. Major Milestone C remains open, and no production release is claimed.

## Historical project position — 2026-12-12, C6.6 backend/Android local

C6.6 is locally implemented in the separate backend/Android repository, with C5 staging checkout preserved and C6 discounts enabled only in explicit demo-emulator builds. The C6.5 Web Admin UI remains locally implemented and unchanged. C6.7 next owns hosted verification, a new reviewed deployment artifact, staging release and live acceptance; no C6 deployment is claimed. C5 remains accepted, milestone C open and D next. Earlier requirements and deferrals remain unchanged.

## Historical project position — 2026-12-12, C6.5 Web Admin local

C6.5 campaign, coupon and managed Home section Admin UI is implemented locally for technical review against C6.4 backend contracts. A promotions-only target reference callable adds one local backend export (66 total); no C6 staging deployment occurred. C6.6 Android/trusted checkout integration and C6.7 hosted verification, reviewed artifact, staging deployment and live acceptance remain next. Current customer checkout applies no promotional discounts. C5 remains accepted, milestone C open and D next; original requirements and deferrals remain unchanged.

## Historical project position — 2026-12-11, C6.4 backend local

C6.4 campaign, coupon, pricing and Home-section backend is implemented locally in the separate backend repository for review. The existing C6.3 Banner Admin UI remains local; no C6.5 campaign/coupon/Home Web UI has begun. The backend has 65 local Functions exports; hosted Node 22 and C6.7 reviewed staging deployment/live acceptance remain pending. Current checkout still applies no promotional discounts. C5 remains accepted, milestone C open and D next; earlier owner requirements and deferrals remain unchanged.

## Historical project position — 2026-12-11, C6.3 local implementation

C5 remains accepted. C6.1 architecture and C6.2 trusted banner backend preceded the locally implemented C6.3 Banner Admin UI. The promotions-scoped Banner routes, typed destination/media selection, lifecycle, scheduling and trusted recovery await backend integration, hosted CI and C6.7 staging/browser acceptance. C6.4 campaign/coupon and Home-section backend is next after technical review; C6.5–C6.7 remain planned. Major milestone C remains open; D is next. Earlier owner requirements and deferrals remain unchanged.

## Historical project position — 2026-12-11, C6.1 architecture

C5 is accepted for staging. The backend `ADMIN_C6_MARKETING_ARCHITECTURE.md` defines C6.1 contracts for banners, campaigns, coupons, dynamic Home and trusted checkout. C6.2 banner backend awaits review; C6.3 owns banner Admin UI, C6.4 owns promotion/coupon and Home backend, C6.5 owns their Admin UI, C6.6 owns Android/checkout integration, and C6.7 owns testing/deployment/acceptance. No C6 runtime feature, route or dependency was added. Future C7 owns orders, delivery/shipment simulation, cancellation/returns/refunds and review moderation. Major milestone C remains open, D is next, and all earlier owner requirements/deferrals remain tracked.

## Historical project position — 2026-12-11, C5 accepted

C5 Media Library and Inventory is accepted after backend staging deployment #12, owner-confirmed live Web Admin/Android/COD testing and read-only inventory, catalog and media verification. SIMPLE products have direct SKU/pricing backed by a trusted default variant and inventory; VARIABLE products retain manual variant management. The old expired upload ticket awaits separately authorized cleanup, and numeric price validation wording is a minor usability follow-up. C6 — Banners and Promotions is next for planning; no implementation has begun. Major milestone C remains open and D is the next major milestone. Original owner requirements, A+B deferrals and prior conditional limitations remain unchanged. See `DEVELOPMENT_STATUS.md`.

## Historical project position — 2026-12-11, C5.6.4 product-type verification

Local SIMPLE/VARIABLE product support and final verification passed across the Web Admin, trusted backend and Android client. The development branches still need reviewed master integration, hosted CI and live acceptance; no product migration or deployment has occurred. C5 and major milestone C remain open, C6 is on hold and D is the next major milestone. See `DEVELOPMENT_STATUS.md`. Original owner requirements, A+B deferrals and prior conditional limitations remain unchanged.

## Historical project position — 2026-12-07, C5.5 local implementation

C5.4 is locally complete by technical approval. C5.5 Inventory Admin UI is implemented locally and awaits C5.6 deployment and live acceptance alongside the C5.2/C5.3 media holds. See `DEVELOPMENT_STATUS.md` and `ADMIN_INVENTORY_C55_IMPLEMENTATION.md` for exact evidence and limits. Major milestone C remains open; D is next. Original owner requirements, A+B deferrals and prior conditional limits remain tracked.

## Historical project position — 2026-12-06, C5.1 architecture

The owner has closed C4 and authorized C5.1 architecture/planning. The backend's `ADMIN_MEDIA_INVENTORY_C51.md` is the cross-repository proposal for secure media and revisioned inventory, with Web Admin/Android boundaries and C5.2–C5.6 tasks. Technical review precedes implementation. Major milestone C remains open; D is next. Earlier C4 evidence and visual/CI limits remain historical, not newly passed. Original owner requirements, A+B deferrals and prior conditional limits remain tracked.

## Historical project position — 2026-12-06, C4.6.4 closure gate

Backend staging deployment #7 and post-merge CI passed. Read-only staging checks verified inactive test category/brand, archived test product, audit/inventory consistency and public archive exclusion. The latest Web Admin C4 work is still on `codex/trennex-admin-development` and is not integrated into remote `master`; hosted CI and final visual review remain outstanding. C4 and major milestone C remain open, and C5 remains on hold pending those acceptance gates. D is the next major milestone. The approved architecture, design system, strict default deployment gate, original owner requirements, A+B deferrals and prior conditional limitations remain in force. See `DEVELOPMENT_STATUS.md`.

## Historical project position — 2026-12-05, C4.6.2 risk assessment

Major milestone **C** remains open. Development phase C4 has locally completed C4.1–C4.5 and C4.6.1; the Web Admin and backend PRs are merged and backend post-merge workflow #22 passed all four jobs. C4.6.2–C4.6.4 remain blocked by the privileged deployment security gate. The owner requires actual C4 staging deployment and live acceptance **before C5**; C5 is on hold. **D** remains the next major milestone. See `DEVELOPMENT_STATUS.md` and backend `C4_CONTROLLED_STAGING_DEPLOYMENT.md`. Original owner requirements, A+B deferrals and previous acceptance limits remain in force.

## Historical project position — 2026-12-04, C4 pre-deployment refinement

Major milestone **C** remains open; development phase **C4** is at its consolidated pre-deployment quality gate after locally implemented sub-phases C4.1–C4.5. **C4.6** is next for reviewed staging deployment and live/browser/Android acceptance. **D** is the next major milestone. See `CATALOG_C4_REFINEMENT.md`; prior positions below are historical. A+B deferrals and C2/C3 conditional limits remain unchanged.

## Historical project position — 2026-12-04, C4.5 local implementation

- **Current major milestone:** C, still open.
- **Current development phase:** C4, Catalog Management.
- **Current sub-phase:** C4.5, product-scoped variants and guarded publication/archival UI locally implemented.
- **Next sub-phase:** C4.6, backend-first staging deployment and combined live acceptance.
- **Next major milestone:** D, after C acceptance.

C4.1–C4.4 are locally accepted; C4.2 remains undeployed. C4.5 uses isolated mocked verification and retains C5 inventory/media boundaries. See `CATALOG_C45_IMPLEMENTATION.md`. Earlier A+B deferrals and C2/C3 conditional limits remain open.

## Historical project position — 2026-12-04, C4.4 local implementation

- **Current major milestone:** C, still open.
- **Current development phase:** C4, Catalog Management.
- **Current sub-phase:** C4.4, product listing, detail and draft metadata management locally implemented.
- **Next sub-phase:** C4.5, variants and guarded publication/archival UI.
- **Next major milestone:** D, after C acceptance.

C4.1–C4.3 are locally accepted; C4.2 remains undeployed. C4.4 consumes the existing product callables with isolated mocked verification. C4.6 remains the reviewed staging deployment and combined live/browser acceptance gate. See `CATALOG_C44_IMPLEMENTATION.md`. Earlier A+B deferrals and C2/C3 conditional limitations remain open.

## Historical project position — 2026-12-03, C4.3 local implementation

- **Current major milestone:** C, still open.
- **Current development phase:** C4, Catalog Management.
- **Current sub-phase:** C4.3, category and brand UI locally implemented against the C4.2.1 contract.
- **Next sub-phase:** C4.4, product management UI.
- **Next major milestone:** D, after C acceptance.

C4.1 is approved and C4.2 is locally complete but undeployed. C4.3 uses local mocked verification; no live C4 Firebase read or mutation is claimed. C4.6 remains the reviewed staging deployment and combined acceptance gate. See `CATALOG_C43_IMPLEMENTATION.md`. Earlier A+B deferrals and C2/C3 conditional limitations remain open.

## Historical project position — 2026-12-03, C4.1 review

- **Current major milestone:** C (Protected Admin Dashboard).
- **Current development phase:** C4 (Catalog Management).
- **Current sub-phase:** C4.1 (architecture, schema review and API contracts), proposed pending owner approval.
- **Next sub-phase:** C4.2 (trusted catalog backend), not started.
- **Next major milestone:** D, after Milestone C acceptance.

A–K are major milestones. C1–C9 are development phases within Milestone C. C4.1–C4.6 are proposed sub-phases within C4. C3 is conditionally accepted for its staging dashboard scope; Milestone C remains open. The status above supersedes dated checkpoints below. See `CATALOG_C41_UI_PLAN.md` and the backend `ADMIN_CATALOG_C41.md` for the C4.1 proposal and unresolved owner decisions.

**Proposed sequence:** C4.2 trusted backend and migration gates; C4.3 category/brand UI; C4.4 product draft/list/detail UI; C4.5 variants and publish/archive UI; C4.6 one combined staging deployment and acceptance cycle. Active subcategories wait for Android hierarchy compatibility. C5 retains media uploads and stock adjustment. No C4 application code is implemented in C4.1.

## Historical C3 final acceptance position — 2026-12-03

C3 is **conditionally accepted for the current staging scope** on the owner-reported nine live checks and the automated/deployment evidence recorded in `DEVELOPMENT_STATUS.md`. Backend PR #18 merged as `7437332`; the approved staging deployment completed with the callable and three indexes. Web Admin PR #2 passed hosted validation; its merge status has not been independently confirmed. Milestone C remains open; C4 is next. Query latency and billing, larger-scale behavior, hosted Web App Check, settlement data, prior A+B deferrals and C2 limits remain open.

## Historical C3.4.1 planning checkpoint — superseded

C3.2 replaced the staging Overview placeholder with a scoped, Zod-validated `getAdminDashboard` client and responsive Obsidian & Copper UI. At this checkpoint, the C3.1 callable/indexes still required separately approved staging deployment and live verification. C3.3 charts/insights were locally implemented; C3.4 acceptance was open. C1 local preview, C2 conditional acceptance and A+B deferrals retained their documented status.

C1 and C2.1–C2.3 are complete at their documented acceptance levels. C2.4.1 SDK integration, C2.4.2 staging Console provider configuration, C2.4.3 private local debug-token registration/server verification and C2.4.4 manual regression/monitoring review are complete. **Sub-phase C2.4 and development phase C2 are conditionally accepted for staging monitoring only.** The owner reports App Check VALID and Auth VALID on `getAdminSession`, five manual web/Android regressions passed, and project-wide service monitoring percentages. Enforcement remains disabled. Genuine hosted reCAPTCHA browser attestation, genuine Android Play Integrity, unverified-traffic investigation, assessment costs/billing budget, production configuration and enforcement readiness remain deferred. C3.3 is locally implemented, while C3.4, C4–C9 and major milestones D–K remain planned. A+B deferrals remain deferred, not passed.

**C2.3 completed — staging core acceptance passed, documented limitations retained.** The backend callable and hardened rules were deployed to `trennex-staging-ebbeb` after PR #17 and successful gated CI. The owner verified non-admin denial, a catalog-only grant, protected routes, revocation, full-scope restoration and five Android customer regressions. The ignored `.env.local` selects staging; explicit local mode remains disconnected C1. Exact automatic revocation timing and a brief login-screen transition on restricted direct navigation remain open. The older C2.2 sections below are dated history.

## Historical C2.2 focus — superseded snapshot

Sub-phase C2.2 is **functionally accepted** based on the owner's six completed live staging Authentication tests. C1 and C2.1 are also accepted. The ignored `.env.local` selected staging following those tests; local-preview mode remains disconnected whenever selected. This repository lives directly at `D:\web projects\TrenNex-Admin`; the Android/backend repository at `D:\AndroidStudioProjects\TrenNex` is strictly read only.

The owner explicitly approved the documented outstanding A+B verification deferrals for progression into C. They remain deferred, not passed. See `DEVELOPMENT_STATUS.md`.

## Historical C2.2 delivery boundary

Implemented email/password sign-in, Firebase password reset, session-scoped persistence, Auth state restoration and logout in explicit staging mode. The owner reports successful invalid/valid login, Authorization Pending with dashboard denial, refresh restoration, logout, and reset/login checks. Signed-in users see authorization pending only; management and preview routes remain unavailable in staging. Keep local preview disconnected. Remove the temporary non-admin staging test account when no longer needed, and complete the project-wide account-creation security review for the now-enabled Email/Password and Phone providers. Do not change Firebase Console or backend configuration, deploy, commit, or push without separate authorization.

## Historical C2.2 next-step plan — superseded

At that C2.2 checkpoint, C2.3 was unstarted: coordinate a trusted admin-session endpoint and backend authorization only after a separate reviewed approval. C2.4 was planned after that endpoint. This paragraph records the old plan; both sub-phases have since reached their documented acceptance levels. Preserve existing role grants and exact scopes. No client role assignment.
