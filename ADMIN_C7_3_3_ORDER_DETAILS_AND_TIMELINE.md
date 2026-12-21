# C7.3.3 — Admin Order details and lifecycle timeline

## Local implementation

The protected `/orders/:orderId` route validates the ID against the existing backend contract before requesting detail. Direct links, list navigation, browser Back and an Orders link use only the order ID in the URL; no customer PII is routed or persisted. The page renders backend v1/v2 snapshots, original placement and update timestamps, status, purchased-unit count, purchased item names/variants/quantities/prices, order-level pricing, recipient, address and payment method. It does not fetch current catalog values or require item-level `discountMinor`; the backend's purchased-item projection omits that field. Optional legacy fields remain unavailable rather than zero or inferred. COD is labeled collection unverified, and original order value is not described as collected revenue.

Purchased images render only when the historical reference uses the staging project's Google Storage HTTPS bucket; missing, invalid or failed images use a local fallback. Item text wraps and the item list supports the backend's 50-snapshot bound. No customer information is logged or stored in browser storage. `allowedActions` and `readOnlyReason` inform the read-only message; no packing or other mutation control is mounted.

The independent `useOrderEvents` query starts after valid detail is available. The timeline displays only backend `PACKED` events and their recorded occurrence times. Placement remains separate order metadata. Server order is preserved, overlapping pages are deduplicated by event ID, and Load more is bounded to five 25-event pages. Timeline loading, empty and error states do not discard a valid detail; authorization loss hides both. No actor UID, operation ID, audit data or unsupported lifecycle event appears.

## Security and verification

The route retains the `orders` permission gate, C7.3.1 grant-scoped query keys, in-memory cache eviction and post-response abort checks. Tests cover v1/v2 and legacy detail presentation, the corrected item projection, invalid IDs, not-found/invalid response, COD labeling, independent timeline failure, PACKED pagination/overlap, absence of unsupported actions and protected-data hiding on permission loss. These are synthetic mocked-service tests, not live callable proof.

Local Node.js is v24.15.0. Final Web command results are recorded in `DEVELOPMENT_STATUS.md` and the C7.3.2 report. With process-only Android Studio JBR 21, the guarded `demo-trennex` emulator integration passed (exit 0) and reported no external Secret Manager lookup. This was backend callable verification, not an actual Web-to-emulator session. Browser visual and responsive inspection remain unverified because staging mode would connect to a prohibited live Firebase project and local preview intentionally has no Orders implementation. No screenshot is claimed.

No backend or Android functional source changed. C7.3.4 packing/recovery UI, hosted Node 22, actual authenticated browser review and separate staging acceptance remain open.

## Final focused review

The complete source/Git inventory, Java and emulator commands, full Web-suite result, and browser limitation are recorded in `ADMIN_C7_3_2_ORDERS_LISTING_PAGE.md`. The C7.3.1 purchased-item `discountMinor` correction remains intact: purchased items have no such field in the Web schema or trusted backend projection; the order-level pricing field remains nullable. The detail route rejects invalid IDs before a callable; the `orders` gate and grant-scoped queries hide late detail/timeline results after permission or identity loss. Only recorded `PACKED` events appear, overlapping event pages are deduplicated, and timeline failure does not erase the order detail. COD remains collection unverified and original order value is not revenue. No packing control or mutation request was added.

One narrow URL validation defect was corrected during final review: a historical image reference with credentials, a nonstandard port or fragment could previously pass an approved host/bucket path check. `orderImageUrl` now also requires the exact approved HTTPS origin and rejects credentials and fragments; regression cases cover host and bucket lookalikes. No external image was loaded during isolated tests. The 23 focused Orders tests and 332-test full Web suite passed after this correction. The first focused run failed only because a newly added test asserted while the filtered list was loading; it passed after the test awaited the loaded page.
