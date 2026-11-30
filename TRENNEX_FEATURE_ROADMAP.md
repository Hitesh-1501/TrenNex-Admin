# TrenNex Admin milestone roadmap

This web roadmap refines Milestone C in the Android project's larger A–K roadmap. It does not replace the original 17 customer-app requirements or waive A+B deferrals. The owner approved those deferrals for progression on 2026-11-30; they remain open for later verification and production readiness.

| Milestone | Scope                                                                                             | Boundary                                             |
| --------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| C1        | Standalone web foundation, approved design system, responsive preview shell, components and tests | Local and disconnected                               |
| C2.1      | Firebase Web SDK foundation and security preparation                                              | Dormant staging configuration; no live UI connection |
| C2.2      | Real administrator authentication after owner approval                                            | Staging only; no client-assigned roles               |
| C2.3      | Trusted administrator session authorization and route integration                                 | Backend endpoint required; exact scopes and grants   |
| C3        | Overview with authorized real statistics                                                          | No fabricated metrics                                |
| C4        | Products, variants, categories and brands                                                         | Server-validated catalog operations                  |
| C5        | Media and inventory management                                                                    | Scoped writes and audit trail                        |
| C6        | Banners and promotions                                                                            | Scoped publishing                                    |
| C7        | Order management                                                                                  | Protected customer records and auditable transitions |
| C8        | Audit viewer and security hardening                                                               | Immutable audit records                              |
| C9        | Integrated tests, CI/CD and staging Hosting deployment                                            | Owner-gated staging release                          |

Production remains outside C1–C9 without a separate reviewed decision. The Android app and existing backend are read-only references during C2.1 and are not modified here.
