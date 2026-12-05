# TrenNex Admin — Milestone C development roadmap

**Current C4 quality gate (2026-12-04):** Major milestone C remains open; development phase C4 has locally implemented C4.1–C4.5 and completed consolidated pre-deployment refinement. C4.6 is next for staging deployment and live acceptance; D remains the next major milestone. See `CATALOG_C4_REFINEMENT.md`. The C4.5 position below is a historical snapshot.

**Historical C4.5 hierarchy (2026-12-04):** Major milestone **C** remains open → development phase **C4 — Catalog Management** → sub-phase **C4.5** locally implemented. C4.1–C4.4 are locally accepted; C4.2 trusted catalog backend remains undeployed. **C4.6 is next**, the combined staging deployment and acceptance gate. D is the next major milestone. Variant/lifecycle contracts and local verification are recorded in `CATALOG_C45_IMPLEMENTATION.md`.

**Historical C4.1 hierarchy (2026-12-03):** Major milestone **C** remained open → development phase **C4** → sub-phase **C4.1**, architecture/API proposal. C4.2 was next; **D** remained the next major milestone. A–K are major milestones and C1–C9 are phases within C. C3 remains conditionally accepted for its staging dashboard scope. See `CATALOG_C41_UI_PLAN.md` and backend `ADMIN_CATALOG_C41.md`.

> C3.1–C3.3 are implemented; C3.4 source review, CI, approved staging deployment and owner-confirmed live verification support **conditional C3 acceptance**. Backend PR #18 merged as `7437332`, and the callable and three indexes are deployed to staging. Web Admin PR #2 hosted validation passed by owner report; merge status is unconfirmed. Query cost/latency, scale, settlement, hosted App Check and prior A+B/C2 limits remain open. See `DEVELOPMENT_STATUS.md` for evidence and the dated acceptance snapshot.

> **Historical C2 checkpoint, 2026-12-02 (superseded status):** C1 and C2.1–C2.3 were completed; C2.4 and development phase C2 reached conditional staging monitoring-mode acceptance. Private local debug verification and manual regressions passed by owner report. Genuine hosted reCAPTCHA and Android Play Integrity attestation, unverified-traffic investigation, cost review and enforcement readiness remain deferred. C3 was ready to start at that checkpoint; current status is above.

This web roadmap refines Milestone C in the Android project's larger A–K roadmap. It does not replace the original 17 customer-app requirements or waive A+B deferrals. The owner approved those deferrals for progression on 2026-11-30; they remain open for later verification and production readiness.

| Development phase or sub-phase | Scope                                                                                              | Boundary                                                        |
| ------------------------------ | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| C1                             | Standalone web foundation, approved design system, responsive preview shell, components and tests  | Local and disconnected                                          |
| C2.1                           | Firebase Web SDK foundation and security preparation                                               | Dormant staging configuration; no live UI connection            |
| C2.2                           | Staging identity authentication, password reset and secure session; functionally accepted by owner | Staging only; no administrator authorization                    |
| C2.3                           | Trusted administrator session authorization and route integration                                  | Completed; staging core acceptance passed, limitations retained |
| C2.4                           | Web App Check provider, staging attestation and monitored rollout                                  | Conditional monitoring acceptance; hosted attestation deferred  |
| C3                             | Overview with authorized real statistics                                                           | No fabricated metrics                                           |
| C3.1                           | Trusted dashboard backend contract and API                                                         | Implemented; staging callable and three indexes deployed        |
| C3.2                           | Permission-aware dashboard frontend                                                                | Implemented; owner-confirmed staging checks                     |
| C3.3                           | Reviewed analysis and visualizations                                                               | Implemented; owner-confirmed staging checks                     |
| C3.4                           | Integrated C3 acceptance                                                                           | Conditionally accepted for current staging scope                |
| C4                             | Products, variants, categories and brands                                                          | In progress; not live accepted                                  |
| C4.1                           | Existing schema, Android compatibility, lifecycle and API contracts                                | Approved                                                        |
| C4.2                           | Trusted, scoped and audited catalog backend                                                        | Locally complete; undeployed                                    |
| C4.3                           | Category and brand management UI                                                                   | Locally implemented; live acceptance C4.6                       |
| C4.4                           | Product listing, detail and draft editing UI                                                       | Locally implemented; live acceptance C4.6                       |
| C4.5                           | Variant UI and guarded product publishing/archival                                                 | Locally implemented; live acceptance C4.6                       |
| C4.6                           | Combined staging deployment and acceptance                                                         | One owner-gated acceptance cycle                                |
| C5                             | Media and inventory management                                                                     | Scoped writes and audit trail                                   |
| C6                             | Banners and promotions                                                                             | Scoped publishing                                               |
| C7                             | Order management                                                                                   | Protected customer records and auditable transitions            |
| C8                             | Audit viewer and security hardening                                                                | Immutable audit records                                         |
| C9                             | Integrated tests, CI/CD and staging Hosting deployment                                             | Owner-gated staging release                                     |

The owner reports six successful live staging C2.2 checks, C2.3 staging core acceptance and C2.4 private local debug-backed monitoring acceptance; see `DEVELOPMENT_STATUS.md`. App Check enforcement is not approved. Clean up temporary staging Auth test identities when no longer needed and review project-wide account-creation controls for Email/Password and Phone. Production remains outside C1–C9 without a separate reviewed decision. C2.3 authorized backend changes, but Android application source was not modified.
