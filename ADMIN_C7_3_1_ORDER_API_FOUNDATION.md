# C7.3.1 — Admin order API foundation

## Scope and source structure

This local Web Admin step adds `src/features/orders/schemas/orders.schema.ts` for strict wire contracts, `services/orders.service.ts` for the five trusted callable wrappers, `hooks/useOrders.ts` for grant-scoped read queries, `utils/order-keys.ts` and `utils/order-attempt.ts` for pure query identity and exact operation recovery, `index.ts` for narrow public read contracts, and focused tests under `tests/`. `src/app/providers/DashboardQueryProvider.tsx` adds `adminOrders` to the existing memory-only eviction boundary. The protected `/orders` route stays a placeholder; there is no order page, mutation UI or optimistic update.

The feature uses the existing `getStagingFirebaseFunctions` initializer and its `asia-south1` region. No direct privileged Firestore access, backend Function, Rule, index, Android source or deployment workflow was added. C7.3.1 does not deploy the five callables or provision the cursor secret.

## Actual C7.2 contract

`listAdminOrders` accepts optional `status` (`CONFIRMED` or `PACKED`), paired UTC `placedFrom`/`placedBefore` within 366 days, `limit` 1–25 and an opaque cursor; it returns at most 25 summary rows and a nullable next cursor. `getAdminOrder` takes `orderId` and returns a v1/v2 order projection, at most 50 purchased item snapshots, allowed actions and a read-only reason. `listAdminOrderEvents` takes `orderId`, optional limit/cursor and returns at most 25 `PACKED` events. `transitionAdminOrder` takes exactly `{orderId, action:'MARK_PACKED', expectedRevision, operationId}` and returns the committed `PACKED` revision and event ID. `reconcileAdminOrderOperation` takes the same operation ID and returns either `COMMITTED` with a safe result or `UNCONFIRMED` with null. All envelopes are schema version 1; order snapshots support versions 1 and 2. Invalid/unknown data fails validation without coercion. Nullable legacy price, item count, address, payment and timestamp values remain unavailable rather than inferred.

The feature-specific service converts SDK errors into fixed safe messages and never logs backend details. Query keys contain only project, administrator UID, grant version, scopes, filters, order ID and the bounded pagination context held by TanStack Query. They do not contain customer PII, tokens or secret keys. Reads are disabled without a matching authenticated `orders` grant. The shared provider cancels and removes `adminOrders` entries on account, grant or permission loss. Read queries do not retry automatically or poll. A late response is checked against the abort signal before parsing or returning data.

The operation helper accepts a caller-supplied operation ID and preserves the exact request for an eligible retry. `UNCONFIRMED` remains pending and cannot be interpreted as a failed mutation; a mismatched `COMMITTED` result is rejected. No code automatically generates a replacement operation ID or executes a mutation on mount or refresh. The visible confirmation, recovery lock and UI are deferred to C7.3.4.

## Verification and gates

The new tests use synthetic order fixtures and mocked callable SDK responses. They verify v1/v2 and nullable contracts, malformed data, safe integer and timestamp bounds, all five callable names and request payloads, authorization-disabled reads, non-retryable failures, grant/account cache eviction, late response handling, safe messages and exact operation recovery. Mocked tests do not prove live Functions integration.

Final contract review found and corrected one Web parser mismatch: the backend validates purchased-item `discountMinor` internally but omits it from the `getAdminOrder` projection. The Web item schema and both synthetic detail fixtures now match the actual response; order-level `discountMinor` remains in the projection. The recovery fixture also checks mismatched order IDs and revisions and changes to the original request identity.

The final Web command sequence was `npm run typecheck`, `npm run lint`, `npm run format`, `npm test`, `npm run build` and `git diff --check`: every command exited 0. Vitest passed **307/307 tests across 50 files**; the three new order test files contributed 12 passing tests. Vite built successfully. Local Node is v24.15.0; hosted Node 22 remains a CI gate. No browser or emulator test was run for this unmounted foundation.

Preflight synchronized both existing development branches by fast-forward to their fetched master tips. The corrected backend C7 source guard passed with 74 exports, 40 indexes, five overrides and one TTL. The historical `deployment-toolchain/scripts/security.test.mjs` still has five failures: four rooted in its old deployment lockfile digest and one in the removed C4 controlled-deploy workflow. No current workflow invokes it; the current C7 guard and manual C5/C6 deployment preflights remain separate and intact. This is unresolved historical verification debt, not a newly observed active deployment regression. No historical assertion or hash was changed.

No staging or production Firebase resource was accessed. Hosted Node.js 22 validation, actual five-callable staging integration, authenticated browser review, cursor-secret provisioning, historical data census and C7.2 dashboard/processor release gates remain separate. C7.3.2–C7.3.5 are not implemented.
