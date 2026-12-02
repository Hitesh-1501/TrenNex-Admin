# TrenNex Admin milestone roadmap

> 2026-12-02: **C1 and C2.1–C2.3 completed; C2.4 and Milestone C2 completed with conditional staging monitoring-mode acceptance.** Private local debug verification and manual regressions passed by owner report. Genuine hosted reCAPTCHA and Android Play Integrity attestation, unverified-traffic investigation, cost review and enforcement readiness remain deferred. C3 is ready to start; C3–C9 and A+B deferrals remain open. The later "unstarted" statement is a historical C2.2 checkpoint.

This web roadmap refines Milestone C in the Android project's larger A–K roadmap. It does not replace the original 17 customer-app requirements or waive A+B deferrals. The owner approved those deferrals for progression on 2026-11-30; they remain open for later verification and production readiness.

| Milestone | Scope                                                                                              | Boundary                                                        |
| --------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| C1        | Standalone web foundation, approved design system, responsive preview shell, components and tests  | Local and disconnected                                          |
| C2.1      | Firebase Web SDK foundation and security preparation                                               | Dormant staging configuration; no live UI connection            |
| C2.2      | Staging identity authentication, password reset and secure session; functionally accepted by owner | Staging only; no administrator authorization                    |
| C2.3      | Trusted administrator session authorization and route integration                                  | Completed; staging core acceptance passed, limitations retained |
| C2.4      | Web App Check provider, staging attestation and monitored rollout                                  | Conditional monitoring acceptance; hosted attestation deferred |
| C3        | Overview with authorized real statistics                                                           | No fabricated metrics                                           |
| C4        | Products, variants, categories and brands                                                          | Server-validated catalog operations                             |
| C5        | Media and inventory management                                                                     | Scoped writes and audit trail                                   |
| C6        | Banners and promotions                                                                             | Scoped publishing                                               |
| C7        | Order management                                                                                   | Protected customer records and auditable transitions            |
| C8        | Audit viewer and security hardening                                                                | Immutable audit records                                         |
| C9        | Integrated tests, CI/CD and staging Hosting deployment                                             | Owner-gated staging release                                     |

The owner reports six successful live staging C2.2 checks, C2.3 staging core acceptance and C2.4 private local debug-backed monitoring acceptance; see `DEVELOPMENT_STATUS.md`. App Check enforcement is not approved. Clean up temporary staging Auth test identities when no longer needed and review project-wide account-creation controls for Email/Password and Phone. Production remains outside C1–C9 without a separate reviewed decision. C2.3 authorized backend changes, but Android application source was not modified.
