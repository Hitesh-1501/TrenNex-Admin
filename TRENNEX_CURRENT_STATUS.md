# TrenNex current status and open work

_Local repository inspection: 17 December 2026. Hosted run results below come from recorded owner/workflow evidence, not a fresh cloud query. No test, deployment, merge or application code change was made for this handover._

## Exact development position

**The latest owner-completed development phase is C6, accepted for staging. C7 is next; C7.1 order management architecture is the first task.** The enclosing **Milestone C remains open** through C7–C9. A and B were conditionally accepted for progression with named checks deferred. Production readiness (K) has not begun and `trennex-ebbeb` is not an authorized target for this phase.

The C6 backend/Functions, Firestore and Storage configuration was deployed to **`trennex-staging-ebbeb`** by protected workflow run `50068296662` from merged master `25f6667a300c6140826557ebf66055a8c1121773`; the workflow reports successful post-deploy exact inventory checks. This supports the released backend configuration, not a claim that every Android device build or Web Admin frontend has been published. The owner used a C6-enabled staging Android app for live tests. Default Android staging builds require explicit C6 opt-in; release builds keep C6 off in the inspected Gradle configuration. No production rollout is evidenced.

## Local Git and repository state

| Repository      | Inspected branch / HEAD                                                        | Working tree at inspection                                                                                                                                                            |
| --------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web Admin       | `codex/trennex-admin-development` / `034df7cbbac27e910fadd886ffb1d29a29ccde20` | Existing edits to `DEVELOPMENT_STATUS.md`, `PLAN.md`, `TRENNEX_FEATURE_ROADMAP.md`; this handover adds five docs.                                                                     |
| Android/backend | `codex/trennex-development` / `b6ea34ca04c53544b52229918977f8d8f2216ee6`       | Existing edits to `C6.7_FINAL_VERIFICATION_REPORT.md`, `DEVELOPMENT_STATUS.md`, `PLAN.md`, `TRENNEX_FEATURE_ROADMAP.md`; six preexisting untracked `.idea` files were left untouched. |

These local development HEADs are **not** the released master commit. Fetch and compare to current remotes before preparing a C7 PR or claiming source parity. Do not discard the existing documentation edits or `.idea` files. Git hosting state and Web Admin frontend deployment were not freshly verified here.

## Major milestones A–K

| Major milestone | Owner roadmap scope                                                           | Current evidence-based position                                                                                      |
| --------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| A               | Stability and shared states: location, cart, connectivity, loading and errors | Core implementation present; conditionally accepted for progression with detailed checks deferred.                   |
| B               | Engineering foundation: CI/CD, Analytics, Crashlytics, security, App Check    | Core foundation deployed/accepted for progression; genuine attestation, enforcement and other named checks deferred. |
| C               | Protected Admin dashboard: catalog, inventory, banners and order management   | **In progress**. C1–C6 have their documented staging acceptance levels; C7–C9 remain.                                |
| D               | Scalable catalog/discovery                                                    | Planned as a major milestone; existing catalog/Home functionality is foundation, not D acceptance.                   |
| E               | Product details/media                                                         | Planned; existing product detail/media does not close E.                                                             |
| F               | Checkout/fulfillment, Razorpay and COD                                        | Planned; COD/trusted C6 checkout exists, Razorpay/test-payment and full fulfillment do not have acceptance evidence. |
| G               | Notifications and verified reviews                                            | Planned.                                                                                                             |
| H               | AI experiences                                                                | Planned; an existing shopping assistant is foundation, not H completion.                                             |
| I               | Profile and remaining flows                                                   | Planned; account/address screens exist but I is not accepted.                                                        |
| J               | Full staging acceptance                                                       | Planned.                                                                                                             |
| K               | Production readiness                                                          | Planned, owner-gated.                                                                                                |

## What was actually checked in C6

Owner-led staging checks covered banner publish/visibility/deactivate/reactivate, Home section publish/selection/deactivate/reactivate, automatic promotion display on product detail and trusted COD checkout quote, coupon application/deactivation, one redemption and rejection of a second use. Backend post-merge validation run `50065875689` and staging deployment run `50068296662` succeeded. Some results are supported by screenshots; others are owner reports without final screenshots or precise values. The deploy log had transient HTTP 429 Cloud Functions mutation-rate warnings but the final workflow succeeded. There is no fresh read-only cloud inventory or device run in this handover.

## Pending work, priority and dependencies

| Priority           | Work                                                                                                                                                                                                | Dependency / limit                                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| P0                 | C7.1 order management architecture: inventory existing order/checkout documents and invariants, define state machine, actor scopes, API contracts, audit, indexes and migration/compatibility plan. | Read the actual `createOrder`, customer order views, Rules and admin authorization first. No C7 implementation is yet accepted. |
| P0 after C7.1      | C7.2 trusted backend then C7.3 Admin UI.                                                                                                                                                            | Preserve C6 pricing/redemption and C5 inventory transactions; scope all reads/writes and reject invalid transitions.            |
| P1                 | C7.4–C7.8 shipment simulation, cancellations/returns/refunds, verified reviews, moderation and Android acceptance.                                                                                  | Shipment/return design depends on order state contract; verified reviews depend on delivered order items.                       |
| P1                 | C8 audit viewer/security hardening; C9 integrated tests, protected staging Hosting deployment and acceptance.                                                                                       | C7 trusted events and Admin screens first.                                                                                      |
| P1 deferred C6     | Admin visual spacing retests; schedule/expiry; competing campaign priority; coupon recovery/expiry; quote expiry/concurrent redemption; accessibility/responsive; live latency/cost.                | Owner deliberately accepted C6 for staging with these checks **deferred, not passed**. Revisit before broader release.          |
| P1 prior deferrals | A+B detailed checklist, genuine hosted Web reCAPTCHA/Android Play Integrity, App Check unverified traffic/enforcement, production isolation concerns.                                               | Explicit policy/review before enforcement or production.                                                                        |
| P2                 | C5 expired upload ticket cleanup and numeric price validation wording; temporary staging Auth identity cleanup; documentation synchronization.                                                      | Do not delete data without separate review.                                                                                     |
| Later              | D–K roadmap: discovery scale, product detail, test payment/fulfillment, messaging/reviews, AI, profile, full acceptance and production release.                                                     | Follow owner milestone order and gates; existing partial features do not imply completion.                                      |

## First C7 task

Begin **C7.1 architecture only**. Inspect existing `functions/index.js` `createOrder`, `orders` Firestore Rules, customer order history/details and `OrdersViewModel`, admin grants, checkout idempotency, inventory and coupon transaction coupling. Produce a reviewable contract for order statuses and allowed actors/transitions, scoped list/detail APIs, shipment event timeline, cancellation/return/refund invariants, audit fields, indexes and compatibility with existing staging orders. Record unresolved decisions. Do not implement C7.2 or deploy based solely on this handover.
