# C7.1 Web Admin order integration — owner decisions integrated

**Status:** Architecture finalized and closed by owner; C7.2.1 read-only backend foundation is authorized. C7.3 Admin order UI has not started. No Admin order UI, service or route change is implemented. The authoritative cross-repository DTO, lifecycle, dashboard, Rules, cursor and recovery contract is `D:\AndroidStudioProjects\TrenNex\C7_1_ORDER_MANAGEMENT_ARCHITECTURE.md`. Local emulator testing is distinct from protected staging `trennex-staging-ebbeb`, and production `trennex-ebbeb` is prohibited.

## Current evidence and boundary

`src/config/navigation.ts` already lists `/orders` under the `orders` scope. `src/routes/AuthorizationGate.tsx` still maps that path through `ProtectedPlaceholderPage`; no business data is read there. `src/features/authorization` and `src/features/auth` establish the current staging session. `src/app/providers/DashboardQueryProvider.tsx` uses a memory-only TanStack Query cache and clears dashboard/catalog/media/inventory/marketing keys on identity or grant loss. C7.3 must add an `adminOrders` cache family to that same eviction boundary. Route checks remain usability controls; backend `orders` scope and live grant verification are authoritative.

The owner approved `CONFIRMED` as the checkout initial status and existing `status` as the only fulfillment field. C7.2 accepts only `MARK_PACKED` (`CONFIRMED → PACKED`); future dispatch/delivery is C7.4 and cancellation/returns/refunds C7.5. Existing top-level v1/v2 orders missing revision normalize to zero if otherwise valid; first packing success becomes revision one. Legacy user-subcollection and malformed/unknown top-level orders stay read-only, with no migration. Packing never changes stock, coupon, original price, payment collection, shipment/delivery or review eligibility.

The dashboard currently queries v1/`CONFIRMED`/INR only. C7.2 must version its strict response from schema 1 to schema 2 and define `totalPlacedOrders` (including cancelled), `cancelledOrders`, `nonCancelledOrders`, immutable original `placedOrderValue`, `nonCancelledOrderValue`, and `collectedPaymentValue` unavailable without settlement evidence. INR values are integer minor units. UTC placement activity uses half-open days and includes orders subsequently cancelled. Unknown/malformed/legacy records are excluded with an explicit diagnostic or unavailable indicator. Backend `dashboard-repository.js`/`dashboard-metrics.js`/`dashboard-validation.js` and Web `src/features/dashboard/schemas/dashboard.schema.ts`, `DashboardSections.tsx`, utility assertions and chart data need coordinated changes; current `totalApplicableOrders`, `applicableOrderValue`, `countsByStatus.CONFIRMED` and Confirmed/Applicable labels must not be silently reinterpreted. Regression fixtures include v1/v2, confirmed/packed/future statuses, cancelled, malformed/unknown and unsettled COD.

**Access boundary:** C7.2 Admin list/detail/timeline/mutation/reconciliation use only trusted callables. Remove orders-scope Admin direct Firestore reads from order, item and event Rules, preserving customer owner reads, legacy owner reads, Admin-as-own-customer reads and backend Admin SDK. Existing Web `/orders` is a placeholder, so no direct Admin order read dependency was found locally. C7.2 must rerun dependency and emulator Rules checks before changing Rules. UI route checks remain usability controls.

## Proposed C7.3 feature structure (future work only)

```text
src/features/orders/
  index.ts                  # narrow public page contracts
  pages/OrdersPage.tsx      # list/filter/pagination composition
  pages/OrderDetailPage.tsx # detail/timeline/action composition
  components/              # order table, price snapshot, timeline, actions
  hooks/                   # scoped Query and mutation/recovery behavior
  services/                # trusted callable wrappers only
  schemas/                 # strict Zod request/response envelopes
  types/, utils/           # only when useful
  tests/                   # contract, scope, UI and recovery tests
```

Reuse the existing `callCatalog` callable/error boundary, grant-scoped Query keys, confirmation dialogs, list/detail layouts, loading/empty/error/offline/retry states, operation recovery discipline and Obsidian & Copper semantic tokens. Follow the backend document's strict allowlisted `OrderRow`, `OrderDetail`, `OrderItem` and customer-safe event DTOs; no raw Firestore document or PII in rows/errors/logs. Authorized detail may show the necessary delivery snapshot and immutable historical price breakdown. No client-supplied payment, delivery or refund status is accepted. Mutation dialogs show expected revision, distinguish uncertain outcome from failure and reconcile the **original** operation ID before another attempt. A global audit identity prevents reuse across actors, orders, actions and features. Same actor with renewed valid `orders` grant may read a prior committed result; lost scope/revoked user/other actor cannot. Scope loss, UID change, grant version change and logout cancel/remove all `adminOrders` cache entries even when server-side read-only reconciliation remains permitted after a new grant.

## Proposed UI behavior and acceptance

- List: bounded newest-first orders, exact `CONFIRMED`/`PACKED` status and bounded date-pair filters, exact order ID lookup only. Default/max page size 25. Server HMAC cursor binds UID, grant version, filters, page size and last `(placedAt,document ID)` and expires after 15 minutes; invalid/changed context starts a new page one. Status changes between pages can change membership, so refresh restarts pagination. Show refresh progress/result and no fabricated counts.
- Detail: purchased item snapshots, original INR minor-unit pricing rendered as currency, COD method without a false “paid” claim, restricted address/recipient, current lifecycle and customer-safe timeline, and only `MARK_PACKED` when eligible. Missing revision displays as zero for validated top-level orders. Preserve `discountMinor` as MRP saving; do not compute totals from current catalog/promotions. Detail and item snapshots must be revision-consistent; transaction rechecks actions. Timeline defaults/maxes at 25, uses `(sequence desc,document ID desc)` and the same signed cursor discipline.
- Accessibility: keyboard operable filters and dialogs, meaningful focus return, status text beyond color, responsive narrow view, reduced motion and no PII in toast/error/log messages.
- Tests: strict schema and invalid payload rejection, permission loss/cache eviction, stale revision, retry/reconcile, list pagination, detail privacy, loading/offline/empty/error states, responsive browser owner review. Backend security tests remain in the Android/backend repository.

**C7.2 prerequisite:** final owner closure of C7.1, exact index definitions, emulator Rules/transaction/recovery and C5/C6 regression tests, coordinated dashboard schema 2 work, and separately approved staging deployment with composite indexes confirmed `READY`. Local/emulator tests alone do not prove staging readiness. No live staging schema census was performed; a sanitized read-only census needs separate authorization. Deferred C7.4 shipment/evidence/exception policies, C7.5 cancellation/restoration/coupon/return/refund policies and C7.6–C7.7 review policies remain open. Do not build this UI until C7.2 trusted contracts exist. Preserve C6 acceptance and its deferred visual/edge-case checks.
