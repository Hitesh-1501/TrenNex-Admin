# C7.3.5 — Consolidated Orders verification

## Scope and isolation

The guarded runner uses fixed `demo-trennex`, loopback Auth/Firestore/Functions emulators and the existing ignored local `ORDER_CURSOR_HMAC_KEY` override. The new `--web-orders` mode seeds synthetic accounts, grants and v1/v2 orders through trusted local code, then invokes Vitest with the real Firebase Web Auth/Functions SDK, actual Orders service and Zod schemas. It rejects non-demo project IDs, non-loopback emulator endpoints and credential environment variables. A test-only transport wrapper drops one committed mutation response; production service and Functions business logic are unchanged. No live Storage request, live secret retrieval or staging/production request is part of this runner. The runner checks that order pricing, item snapshots, inventory and coupon redemption remain unchanged after packing.

The prior backend-only five-callable integration remains a separate guard. The visual fixture (`vite.orders-visual.config.ts` and `src/tests/browser/orders-harness.*`) remains synthetic and isolated from the production build. No manual browser UI testing or port 5175 troubleshooting was attempted in this batch.

## Actual Web SDK-to-emulator result

`node functions/admin/orders/run-order-callable-emulator.js --web-orders` exited 0. Its authorized mode authenticated a synthetic administrator and exercised actual v1/v2 listing, status and UTC date filters, cursor pagination, detail, legacy purchased-item projection, normal MARK_PACKED, revision increment, one PACKED event, trusted list/detail/event refresh, replay, operation reconciliation, stale revision rejection, and a dropped-response committed operation reconciled without a second event. A second mode revoked the grant and verified list, detail, reconciliation and mutation rejection. Real emulator callable responses passed Web Zod validation. The runner confirmed no external Secret Manager lookup. The authorized and revoked Vitest invocations each passed 1 test and skipped the other mode by design.

This proves Web SDK/service/contract integration under Node and emulators. It does not mount the actual browser operation provider or prove a full authenticated browser workflow; provider recovery is covered by jsdom component tests. Cross-tab exactly-once execution and total network egress isolation are not claimed.

## Consolidated status

- **Functional implementation:** Complete locally for C7.3.4/C7.3.5 packing and durable recovery within the authorized scope.
- **Automated verification:** Local component, schema/service and emulator checks recorded below. Hosted Node 22 remains separate.
- **Manual browser acceptance:** Pending one consolidated desktop/tablet/mobile/narrow-mobile visual session, genuine screenshots, keyboard and focus behavior, overflow/design review, full authenticated Orders and recovery workflows.
- **Hosted CI:** Pending. Local Functions emulator uses host Node 24 despite the declared Node 22 runtime.
- **Staging acceptance:** Pending. No live Firebase access or deployment occurred.

Historical five `deployment-toolchain/security.test.mjs` failures remain separate verification debt; assertions and deployment protections were not changed. No C7.4, shipment, cancellation, refund or review functionality was added.

## Commands and environment

- `node --version`: v24.15.0; npm 11.12.1. Process-only `JAVA_HOME=D:\Android\Android Studio\jbr` gave OpenJDK 21.0.10. Firebase CLI package 15.38.1. Hosted Node 22 not run.
- `node functions/admin/orders/run-order-callable-emulator.js --web-orders`: exit 0; real Web SDK Orders integration passed, no Secret Manager lookup. The first exploratory run used Vitest's default five-second test timeout and failed; test-only orchestration now sets 120 seconds, and the guarded rerun passed.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0.
- `npx vitest run src/features/orders --no-file-parallelism --reporter=dot`: 57 passed, 2 intentionally skipped in 7 files, exit 0 before the final storage-read guard regression assertion. Final rerun is recorded below.

## Final verification addendum

- `npm test -- --no-file-parallelism --reporter=dot`: exit 0; **354 passed, 2 deliberately skipped in 54 files** (53 passed files, one skipped integration file). The two skipped cases run only inside the guarded emulator mode. Previous baseline was 344/344 in 52 files.
- `npx vitest run src/features/orders --no-file-parallelism --reporter=dot` after the final storage and formatting corrections: exit 0; **57 passed, 2 deliberately skipped in 7 files**.
- `npm run format`: exit 0 after Prettier formatted the provider and Orders page test. `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run build`: exit 0; Vite 8.4.0 transformed 3,270 modules and built successfully.
- Process-only JBR 21 `node functions/admin/orders/run-order-callable-emulator.js`: exit 0; guarded five-callable Auth/Firestore/Functions integration passed, with no Secret Manager lookup. Its deliberate negative checkout fixture emitted an `OUTBOX_REGISTRATION_UNAVAILABLE` Functions error; the runner completed its expected failure/recovery assertions and exited 0.
- Backend test orchestration `node --check` for both changed/added scripts: exit 0. The local secret file `functions/.secret.local` is ignored and untracked.
- `git diff --check` in both repositories: exit 0 after final documentation edits, as recorded in the final implementation report.

The first `npm run format` after implementation exited 1 because two Orders files needed Prettier formatting. Only those files were formatted; the subsequent check passed. An account-switch review found a transient render path that could show the previous actor's operation notice to a newly authorized actor; the notice now requires the operation actor to equal the current session UID. At that checkpoint, the 354-test full run preceded the notice guard; the later complete regression is recorded below. No browser or staging result is inferred from the Node-based test runs.

## Final functional closure check

The subsequent full regression run includes the actor-isolation notice guard and an explicit component test that injects a prior actor's operation under another authorized session. It also includes the corrected reconciliation notice for a restored attempt that remains UNCONFIRMED; that notice offers repeated trusted status checks without suggesting an unavailable retry.

| Command                                            | Exit | Final result                                                                                   |
| -------------------------------------------------- | ---: | ---------------------------------------------------------------------------------------------- |
| `npm test -- --no-file-parallelism --reporter=dot` |    0 | 355 passed, 2 emulator-only skipped, 0 failed; 53 passed files and one skipped file (54 total) |
| `npm run typecheck`                                |    0 | Passed                                                                                         |
| `npm run lint`                                     |    0 | Passed                                                                                         |
| `npm run format`                                   |    0 | Passed                                                                                         |
| `npm run build`                                    |    0 | Vite 8.4.0 built successfully                                                                  |
| `git diff --check` in both repositories            |    0 | Passed after documentation updates                                                             |

**Functional implementation:** Complete locally for the authorized C7.3.4/C7.3.5 scope. **Automated local verification:** Complete at component, service and guarded emulator levels, including the final 355-test suite. **Actual Web SDK-to-emulator integration:** Passed previously on fixed `demo-trennex`; it was not rerun in this final regression-only check. **Manual browser acceptance:** Pending the agreed consolidated session. **Hosted Node 22 CI:** Pending. **Staging acceptance:** Pending. The synthetic visual harness is preserved.

The runner fixes the Firebase project to `demo-trennex`, connects Web Auth and Functions to loopback before requests, requires loopback Auth/Firestore emulator endpoints and an ignored local test secret, and uses no staging credentials. It provides no configured live-staging path; full network egress isolation is still unverified. An indefinitely UNCONFIRMED restored attempt is never deleted automatically. Each such attempt retains one journal slot and blocks another operation for the same order; 20 unresolved records across a browser profile prevent further packing in that profile. Owner acceptance of this fail-closed limit, or a separately designed trusted terminal resolution/server-side registry, is required before treating that operational policy as settled. See the C7.3.4 report.

Negative guard check: `node functions/admin/orders/run-order-callable-emulator.js --project trennex-staging-ebbeb` exited 1 with `Unsupported runner arguments.` before emulator startup. This supports the fixed demo-project configuration; it is not a network egress isolation test.
