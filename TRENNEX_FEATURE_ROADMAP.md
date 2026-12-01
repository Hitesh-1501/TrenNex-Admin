# TrenNex Admin milestone roadmap

> 2026-12-01: C2.3 is locally implemented and emulator tested; live staging authorization acceptance is pending deployment and owner tests. C2.4 Web App Check remains separate. The later historical "unstarted" statement records the C2.2 checkpoint.

This web roadmap refines Milestone C in the Android project's larger A–K roadmap. It does not replace the original 17 customer-app requirements or waive A+B deferrals. The owner approved those deferrals for progression on 2026-11-30; they remain open for later verification and production readiness.

| Milestone | Scope                                                                                              | Boundary                                             |
| --------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| C1        | Standalone web foundation, approved design system, responsive preview shell, components and tests  | Local and disconnected                               |
| C2.1      | Firebase Web SDK foundation and security preparation                                               | Dormant staging configuration; no live UI connection |
| C2.2      | Staging identity authentication, password reset and secure session; functionally accepted by owner | Staging only; no administrator authorization         |
| C2.3      | Trusted administrator session authorization and route integration                                  | Backend endpoint required; exact scopes and grants   |
| C3        | Overview with authorized real statistics                                                           | No fabricated metrics                                |
| C4        | Products, variants, categories and brands                                                          | Server-validated catalog operations                  |
| C5        | Media and inventory management                                                                     | Scoped writes and audit trail                        |
| C6        | Banners and promotions                                                                             | Scoped publishing                                    |
| C7        | Order management                                                                                   | Protected customer records and auditable transitions |
| C8        | Audit viewer and security hardening                                                                | Immutable audit records                              |
| C9        | Integrated tests, CI/CD and staging Hosting deployment                                             | Owner-gated staging release                          |

The owner reports six successful live staging C2.2 checks; see `DEVELOPMENT_STATUS.md`. C2.3 remains unstarted. Remove the temporary non-admin staging Auth test account when it is no longer needed and review project-wide account-creation controls for the enabled Email/Password and Phone providers. Production remains outside C1–C9 without a separate reviewed decision. The Android app and existing backend remain read-only references and are not modified here.
