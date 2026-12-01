# TrenNex Admin plan

## C2.3 checkpoint, 2026-12-01

Trusted authorization is locally implemented in both repositories. The staging callable and hardened rules are not deployed; live acceptance requires owner-approved rollout and tests. The ignored `.env.local` selects staging; explicit local mode remains disconnected C1. C2.2 is functionally accepted on owner-reported tests, and all A+B deferrals remain deferred. No Android application source, live Firebase settings, role grants or accounts changed. C2.4, C3 and later work remain unstarted. The older C2.2 sections below are retained as dated history.

## Current focus

Milestone C2.2 is **functionally accepted** based on the owner's six completed live staging Authentication tests. C1 and C2.1 are also accepted. The ignored `.env.local` currently selects staging following those tests; local-preview mode remains disconnected whenever selected. This repository lives directly at `D:\web projects\TrenNex-Admin`; the Android/backend repository at `D:\AndroidStudioProjects\TrenNex` is strictly read only.

The owner explicitly approved the documented outstanding A+B verification deferrals for progression into C. They remain deferred, not passed. See `DEVELOPMENT_STATUS.md`.

## C2.2 delivery boundary

Implemented email/password sign-in, Firebase password reset, session-scoped persistence, Auth state restoration and logout in explicit staging mode. The owner reports successful invalid/valid login, Authorization Pending with dashboard denial, refresh restoration, logout, and reset/login checks. Signed-in users see authorization pending only; management and preview routes remain unavailable in staging. Keep local preview disconnected. Remove the temporary non-admin staging test account when no longer needed, and complete the project-wide account-creation security review for the now-enabled Email/Password and Phone providers. Do not change Firebase Console or backend configuration, deploy, commit, or push without separate authorization.

## Next milestone

C2.3 remains unstarted: coordinate a trusted admin-session endpoint and backend authorization only after a separate reviewed approval. C2.4: integrate verified authorization and session invalidation only after that endpoint exists. Preserve existing role grants and exact scopes. No client role assignment.
