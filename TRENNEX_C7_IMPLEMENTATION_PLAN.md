# C7 implementation plan — orders, fulfillment and reviews

_Planning document, 17 December 2026. No C7 step is marked implemented. The eight-step sequence below follows the owner's supplied roadmap exactly. Validate contracts against current code before implementation._

## Existing foundation and boundary

The backend already creates trusted COD orders in `functions/index.js` and writes `orders` within transactions involving inventory and C6 pricing/coupon redemption. Firestore Rules contain customer/order ownership and scoped admin reads. Android has checkout/payment UI, order ViewModel/history paths and local cart state. The Admin has an `orders` navigation entry and protected route, but it currently renders `ProtectedPlaceholderPage`; the same is true of audit. `admin-authorization.js`, admin session/grant patterns, catalog/inventory services, operation reconciliation, audit conventions, TanStack Query, Zod and shared UI states are reusable. No administrator order lifecycle, shipment simulation or review moderation was established by this inspection.

**Architectural rule:** all privileged order/review mutations belong in trusted backend services. Admin and Android send validated intent; they do not assign final payment, refund, delivered or verified-purchase states. Preserve old staging orders and the accepted C5/C6 checkout path. Keep simulated shipment/refund events explicitly labelled as demo data; do not imply a live carrier or completed financial refund.

## C7.1 — Order management architecture

- **Objective / expected result:** An approved cross-repository contract, not application code. Inventory actual order documents and status values, idempotency keys, pricing snapshots, inventory reservations/adjustments, coupon redemption links, customer views and existing Rules. Decide list/detail response shapes, order state machine, actor permissions, event schema, immutable monetary snapshots, pagination, retention and legacy compatibility.
- **Backend / database / API:** Specify bounded Firestore queries and necessary indexes; server timestamps; revision and operation IDs; audit record and event ordering; admin scope checks; sanitized errors and no PII leakage. Determine whether existing orders need migration or compatibility reads. Define callable contracts without exporting them yet.
- **Web / Android:** Map Admin orders placeholder to future pages and customer order screens to the proposed DTOs. No UI build in C7.1. Review accessibility and loading/error/retry requirements.
- **Dependencies / security:** Use existing admin session/grant model and customer ownership; require backend authorization per action. Never infer delivered/paid from a client flag.
- **Acceptance / testing:** Review the state transition table, negative authorization matrix, idempotency/concurrency scenarios, old-order compatibility, index budget and rollback plan with owner. Record decisions before C7.2.

## C7.2 — Order management backend

- **Objective:** Implement scoped admin order list/detail and allowed order transitions from the C7.1 contract. Reuse backend `admin` module patterns, `functions/index.js` order creation, authorization, validation and transaction helpers without moving privilege into UI.
- **Data/API:** Add only required collections/indexes/Rules and Functions exports. Use strict input bounds, cursors, server-owned revisions/timestamps, idempotent operation IDs, immutable original pricing, event/audit writes in the same transaction where required. Avoid changing C6 coupon redemption or C5 inventory semantics without regression proof.
- **Web / Android:** No full Admin UI yet; update shared contracts or customer DTO parsing only when required by the approved API.
- **Acceptance:** Unit and emulator tests for scope denial, customer isolation, pagination, stale revisions, duplicate requests, invalid transitions, failure rollback, checkout/coupon/inventory regression and legacy orders. Hosted CI and deployment evidence must be separate from local tests.

## C7.3 — Order management Admin UI

- **Objective:** Replace the `/orders` placeholder with authorized list, detail and transition actions. Follow `ARCHITECTURE.md` and Obsidian & Copper tokens.
- **Reuse / Web:** Add a feature-owned `orders` public contract with pages, components, hooks, services, schemas and focused pure helpers only as needed. Reuse Query cache isolation, protected route, shared table/form/dialog/states, revision confirmation and operation reconciliation. No direct privileged Firestore write.
- **Backend / Android:** Consume C7.2 callables; no new Android flow unless DTO compatibility requires it. Keep customer PII scoped to exact authorization.
- **Acceptance:** Typecheck, lint, format, focused UI/service/contract tests, responsive keyboard and screen-reader inspection, permission-loss/cache clearing and owner staging visual checks. Show trustworthy refresh and mutation outcome feedback.

## C7.4 — Shipment and route tracking

- **Objective:** Trusted **simulated** packing, dispatch, transit and delivery events and a customer timeline, with clearly labelled demo route/location data. Do not claim real carrier tracking.
- **Data/API:** Define ordered append-only events, event IDs, timestamps, allowed origin/transition, visibility and optional coarse location fields. Backend writes audited events and updates order state atomically; indexes support customer and admin timelines. Reject stale, duplicate and out-of-order events.
- **Web / Android:** Admin controls only allowed simulated events. Android order details renders persisted timeline, loading/empty/error states and accessibility labels.
- **Acceptance:** Emulator race/duplication/authorization tests, legacy-order fallback, refresh/restart persistence, cross-account denial and owner device/Admin staging checks.

## C7.5 — Cancellation, returns and refunds

- **Objective:** Model and implement valid requests and decisions across pre-shipment cancellation, post-delivery return and **simulated** refund outcomes, preserving COD and future test-payment boundaries.
- **Data/API:** State and actor matrix, cutoff rules, idempotent request/decision records, inventory restock policy, coupon reversal policy, monetary snapshots and audit events. Payment/refund settlement must never be inferred from a button; use explicit demo status until a verified payment provider exists.
- **Web / Android:** Admin review/action UI; customer request/status and reason flow where authorized. Reuse C7.3 and C7.4 components/contracts.
- **Acceptance:** Tests for all allowed/forbidden transitions, conflicting requests, inventory/coupon consistency, retry and stale revision; customer and Admin manual staging scenarios including rejection and restart.

## C7.6 — Customer review backend

- **Objective:** Permit reviews only for an eligible delivered order item by its owner, with no duplicate verified purchase review. Existing legacy review reads and seeded content must be accounted for.
- **Data/API:** Define review identity, order-item proof, moderation state, rating/text/media validation, owner privacy, indexes and rules. Server verifies delivered eligibility and uniqueness transactionally; do not trust a client-provided verified flag. Media paths, if included, must use approved processing rules.
- **Web / Android:** Define response contract for product detail and later Android submission UI; no moderation UI yet.
- **Acceptance:** Unit/emulator tests for purchased/unpurchased, delivered/undelivered, duplicate, account isolation, invalid media/content and concurrency. Preserve existing review display behavior.

## C7.7 — Review moderation Admin UI

- **Objective:** Add scoped review queue/detail and allowed approve/reject/hide actions with audit records.
- **Backend / data:** Add trusted list/detail/transition callables only if not already delivered in C7.6; exact `reviews` scope, bounded pagination, current revision checks and sanitized content. Preserve customer ownership and evidence of moderation decisions.
- **Web / Android:** Add feature-owned review pages, service/schema/hooks, protected navigation and accessible confirmations using shared UI. Android consumes only public approved/eligible review projection.
- **Acceptance:** Scope-denial, stale revision, duplicate action, hidden-content exclusion, keyboard/visual tests and owner staging review workflow.

## C7.8 — Android integration and acceptance

- **Objective:** Integrate final order timeline, cancellation/return/refund and verified review flows in the staging Android build; verify Admin and Android together.
- **Data/API/security:** Consume trusted DTOs, validate ownership and handle missing/legacy fields. Retain COD, C5 stock and C6 pricing/coupon regression behavior. Never enable a production endpoint or payment workflow implicitly.
- **Web / Android:** Complete customer order details and review submission/read states, offline/retry/loading UX, persisted timeline and clear simulated-fulfillment language; perform final Admin responsive/accessibility retest.
- **Acceptance:** Local tests and build, emulator security/integration tests, hosted CI, approved staging deployment, read-only live inventory checks and owner-led Android/Admin scenarios. Verify invalid transitions and account isolation as well as happy paths. Record any deferred cases explicitly before declaring C7 accepted.

## Suggested execution order and release gate

Work one step at a time: C7.1 contract approval → C7.2 backend → C7.3 Admin → C7.4 shipment simulation → C7.5 cancellation/returns/refunds → C7.6 review backend → C7.7 moderation UI → C7.8 Android integration and acceptance. Update both repositories' status files after each step. A local build is not staging deployment; staging deployment is not production release. Preserve C6 and A+B deferred checks for the later comprehensive acceptance milestone.
