# TrenNex Admin plan

## Current milestone: C2.4 Web App Check, 2026-12-02

C2.4.1 local Web App Check foundation is implemented with reCAPTCHA Enterprise, opt-in validated configuration, SDK-managed token attachment, a restricted development debug path and sanitized diagnostics. It is disabled in the current ignored environment. The next owner-controlled C2.4.2 step is staging Console configuration of the Web app/provider and billing review, followed by live attestation and compatibility checks. Debug-token registration is deferred to C2.4.3. Do not enable enforcement until metrics, the approved A+B deferrals and service-specific impact are reviewed. C2.4 is **not** complete.

**C2.3 completed — staging core acceptance passed, documented limitations retained.** The backend callable and hardened rules were deployed to `trennex-staging-ebbeb` after PR #17 and successful gated CI. The owner verified non-admin denial, a catalog-only grant, protected routes, revocation, full-scope restoration and five Android customer regressions. The ignored `.env.local` selects staging; explicit local mode remains disconnected C1. Exact automatic revocation timing and a brief login-screen transition on restricted direct navigation remain open. C2.4 Web App Check is next, with no enforcement approval. C3–C9 remain planned; all A+B deferrals remain deferred and production readiness is unclaimed. The older C2.2 sections below are dated history.

## Historical C2.2 focus

Milestone C2.2 is **functionally accepted** based on the owner's six completed live staging Authentication tests. C1 and C2.1 are also accepted. The ignored `.env.local` currently selects staging following those tests; local-preview mode remains disconnected whenever selected. This repository lives directly at `D:\web projects\TrenNex-Admin`; the Android/backend repository at `D:\AndroidStudioProjects\TrenNex` is strictly read only.

The owner explicitly approved the documented outstanding A+B verification deferrals for progression into C. They remain deferred, not passed. See `DEVELOPMENT_STATUS.md`.

## Historical C2.2 delivery boundary

Implemented email/password sign-in, Firebase password reset, session-scoped persistence, Auth state restoration and logout in explicit staging mode. The owner reports successful invalid/valid login, Authorization Pending with dashboard denial, refresh restoration, logout, and reset/login checks. Signed-in users see authorization pending only; management and preview routes remain unavailable in staging. Keep local preview disconnected. Remove the temporary non-admin staging test account when no longer needed, and complete the project-wide account-creation security review for the now-enabled Email/Password and Phone providers. Do not change Firebase Console or backend configuration, deploy, commit, or push without separate authorization.

## Historical next milestone

C2.3 remains unstarted: coordinate a trusted admin-session endpoint and backend authorization only after a separate reviewed approval. C2.4: integrate verified authorization and session invalidation only after that endpoint exists. Preserve existing role grants and exact scopes. No client role assignment.
