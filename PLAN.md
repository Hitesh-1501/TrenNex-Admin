# TrenNex Admin plan

## Current project position — 2026-12-02

- **Current major milestone:** C (Protected Admin Dashboard).
- **Current development phase:** C3 (real administrator dashboard).
- **Current sub-phase:** C3.4, pre-merge preparation.
- **Current execution step:** C3.4.1, documentation and Web Admin CI readiness.
- **Next development phase:** C4, after C3 acceptance.
- **Next major milestone:** D, after Milestone C acceptance.

A–K are major milestones. C1–C9 are development phases within Milestone C. C3.1–C3.4 are sub-phases within C3. The status above supersedes dated checkpoints below.

C3.4.1 repository review conditionally passed. Documentation synchronization and validation-only Web Admin CI are prepared for PR review; backend staging deployment and combined acceptance remain later C3.4 work.

C3.2 replaces the staging Overview placeholder with a scoped, Zod-validated `getAdminDashboard` client and responsive Obsidian & Copper UI. It is locally implemented and tested; the C3.1 callable/indexes still require separately approved staging deployment, followed by live verification. C3.3 charts/insights are locally implemented; C3.4 acceptance remains open. Do not mark C3 or Milestone C complete. C1 local preview, C2 conditional acceptance and A+B deferrals retain their documented status.

C1 and C2.1–C2.3 are complete at their documented acceptance levels. C2.4.1 SDK integration, C2.4.2 staging Console provider configuration, C2.4.3 private local debug-token registration/server verification and C2.4.4 manual regression/monitoring review are complete. **Sub-phase C2.4 and development phase C2 are conditionally accepted for staging monitoring only.** The owner reports App Check VALID and Auth VALID on `getAdminSession`, five manual web/Android regressions passed, and project-wide service monitoring percentages. Enforcement remains disabled. Genuine hosted reCAPTCHA browser attestation, genuine Android Play Integrity, unverified-traffic investigation, assessment costs/billing budget, production configuration and enforcement readiness remain deferred. C3.3 is locally implemented, while C3.4, C4–C9 and major milestones D–K remain planned. A+B deferrals remain deferred, not passed.

**C2.3 completed — staging core acceptance passed, documented limitations retained.** The backend callable and hardened rules were deployed to `trennex-staging-ebbeb` after PR #17 and successful gated CI. The owner verified non-admin denial, a catalog-only grant, protected routes, revocation, full-scope restoration and five Android customer regressions. The ignored `.env.local` selects staging; explicit local mode remains disconnected C1. Exact automatic revocation timing and a brief login-screen transition on restricted direct navigation remain open. The older C2.2 sections below are dated history.

## Historical C2.2 focus — superseded snapshot

Sub-phase C2.2 is **functionally accepted** based on the owner's six completed live staging Authentication tests. C1 and C2.1 are also accepted. The ignored `.env.local` selected staging following those tests; local-preview mode remains disconnected whenever selected. This repository lives directly at `D:\web projects\TrenNex-Admin`; the Android/backend repository at `D:\AndroidStudioProjects\TrenNex` is strictly read only.

The owner explicitly approved the documented outstanding A+B verification deferrals for progression into C. They remain deferred, not passed. See `DEVELOPMENT_STATUS.md`.

## Historical C2.2 delivery boundary

Implemented email/password sign-in, Firebase password reset, session-scoped persistence, Auth state restoration and logout in explicit staging mode. The owner reports successful invalid/valid login, Authorization Pending with dashboard denial, refresh restoration, logout, and reset/login checks. Signed-in users see authorization pending only; management and preview routes remain unavailable in staging. Keep local preview disconnected. Remove the temporary non-admin staging test account when no longer needed, and complete the project-wide account-creation security review for the now-enabled Email/Password and Phone providers. Do not change Firebase Console or backend configuration, deploy, commit, or push without separate authorization.

## Historical C2.2 next-step plan — superseded

At that C2.2 checkpoint, C2.3 was unstarted: coordinate a trusted admin-session endpoint and backend authorization only after a separate reviewed approval. C2.4 was planned after that endpoint. This paragraph records the old plan; both sub-phases have since reached their documented acceptance levels. Preserve existing role grants and exact scopes. No client role assignment.
