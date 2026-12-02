# TrenNex Admin milestone roadmap

> 2026-12-02: **C2.3 completed — staging core acceptance passed, documented limitations retained. C2.4.1 is locally implemented, not live-accepted.** Web App Check is disabled by default; Console setup, real attestation, monitoring and any future enforcement decision remain open. A+B deferrals and C3–C9 plans remain open. The later "unstarted" statement is a historical C2.2 checkpoint.

This web roadmap refines Milestone C in the Android project's larger A–K roadmap. It does not replace the original 17 customer-app requirements or waive A+B deferrals. The owner approved those deferrals for progression on 2026-11-30; they remain open for later verification and production readiness.

| Milestone | Scope                                                                                              | Boundary                                                        |
| --------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| C1        | Standalone web foundation, approved design system, responsive preview shell, components and tests  | Local and disconnected                                          |
| C2.1      | Firebase Web SDK foundation and security preparation                                               | Dormant staging configuration; no live UI connection            |
| C2.2      | Staging identity authentication, password reset and secure session; functionally accepted by owner | Staging only; no administrator authorization                    |
| C2.3      | Trusted administrator session authorization and route integration                                  | Completed; staging core acceptance passed, limitations retained |
| C2.4      | Web App Check provider, staging attestation and monitored rollout                                  | C2.4.1 local foundation only; live verification outstanding     |
| C3        | Overview with authorized real statistics                                                           | No fabricated metrics                                           |
| C4        | Products, variants, categories and brands                                                          | Server-validated catalog operations                             |
| C5        | Media and inventory management                                                                     | Scoped writes and audit trail                                   |
| C6        | Banners and promotions                                                                             | Scoped publishing                                               |
| C7        | Order management                                                                                   | Protected customer records and auditable transitions            |
| C8        | Audit viewer and security hardening                                                                | Immutable audit records                                         |
| C9        | Integrated tests, CI/CD and staging Hosting deployment                                             | Owner-gated staging release                                     |

The owner reports six successful live staging C2.2 checks and C2.3 staging core acceptance; see `DEVELOPMENT_STATUS.md`. C2.4 Web App Check is next without enforcement approval. Clean up temporary staging Auth test identities when no longer needed and review project-wide account-creation controls for Email/Password and Phone. Production remains outside C1–C9 without a separate reviewed decision. C2.3 authorized backend changes, but Android application source was not modified.
