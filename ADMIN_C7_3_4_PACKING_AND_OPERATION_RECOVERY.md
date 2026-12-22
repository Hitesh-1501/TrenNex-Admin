# C7.3.4 — Packing and durable operation recovery

## Functional implementation

The Orders detail page offers **Mark as packed** only for an authorized `orders` session and a trusted eligible `CONFIRMED` detail with `MARK_PACKED` in `allowedActions`, no read-only reason and a valid revision. The confirmation dialog shows the reviewed order number and status transition. Cancelling creates no operation. Submission rechecks the review and uses a synchronous duplicate guard.

The request is exactly `{ orderId, action: 'MARK_PACKED', expectedRevision, operationId }`. Each new confirmed attempt gets a cryptographic UUID. Exact retry within the original live authorization context reuses the frozen request. A conflict after an earlier uncertain submission does not erase that earlier operation identity. There is no automatic retry, optimistic PACKED state or fabricated timeline event. A matching committed result clears affected list caches and loads current detail and events under the current grant. Detail refresh failure is displayed separately from mutation failure.

## Durable journal

Before calling the mutation, the provider writes and reads back one strict, bounded localStorage record:

`{ schemaVersion: 1, projectId: 'trennex-staging-ebbeb', actorUid, grantVersion, orderId, action: 'MARK_PACKED', expectedRevision, operationId }`

The version rejects unsupported shapes. The project ID prevents cross-environment reuse. Actor ID and grant version bind recovery to the original administrator context. Order ID, action, revision and operation ID are the minimum identity needed to reconcile the exact backend operation. No customer name, address, item, price, token, credential, complete order, callable response or audit record is persisted. The namespace is `trennex:order-recovery:v1:` plus operation ID. At most 20 journal records are accepted; unresolved records are never evicted by age. Malformed, duplicate, tampered, oversized or inaccessible storage blocks a new packing mutation with a safe UI notice. Storage is untrusted and cannot grant permission or establish a successful transition.

On a reload or tab reopen, the provider reads the journal only after a current authorized `orders` session for the same actor. Restored records are reconciliation-only: they never automatically call a mutation and cannot use the persisted fields for exact retry. A newer valid grant for that actor may reconcile through the existing trusted backend API; a different actor and a revoked grant cannot see the old actor's recovery notice. Logout clears the in-memory registry, not unresolved durable records. This preserves recovery if the same administrator signs in again. On a shared computer, records remain locally until that authorized actor reconciles a committed operation or the browser's storage is explicitly cleared; therefore order and administrator IDs are pseudonymous local metadata, not secret storage.

Web Locks serializes new journal/submission attempts for the same actor and order where supported. Storage events reveal new entries to another authorized tab. A tab does not overwrite a known unresolved operation. Without Web Locks, simultaneous tabs can race between read and write; Firestore revision/lifecycle checks and idempotent backend operations remain authoritative. Cross-tab exactly-once execution is not claimed. If a journal disappears or changes after the original write, an in-memory exact retry is blocked. A COMMITTED reconciliation must match the original operation context. UNCONFIRMED remains unresolved because it does not prove the original request cannot still commit.

The provider retains at most 20 in-memory operations. Successfully committed entries become eligible for in-memory cleanup only after an authoritative PACKED detail refresh. The refreshed detail prevents stale CONFIRMED data from re-enabling the action. A failed refresh preserves the committed entry until the operator has reviewed the state. Rejected attempts can be dismissed explicitly. Unresolved attempts are never silently removed to free capacity.

## Automated evidence and limits

Focused component and journal tests cover confirmation, exact submission, reload/remount recovery, same and different actors, grant changes, permission loss, storage failure/tampering/capacity, cross-tab discovery, mismatched reconciliation, uncertainty after conflict, terminal cleanup and late responses. These use jsdom storage and mocked services, not a real browser. The separate guarded `demo-trennex` Web SDK test exercises actual Auth and the five Orders callables with the real Web service and Zod schemas; its lost-response case drops only the test transport response after the backend commits and then reconciles the original operation. It does not mount the browser recovery provider. See `ADMIN_C7_3_5_CONSOLIDATED_ORDERS_VERIFICATION.md` for commands, results and remaining gates.
