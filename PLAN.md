# TrenNex Admin plan

## Current focus

Milestone C2.2 is **functionally accepted** based on the owner's six completed live staging Authentication tests. C1 and C2.1 are also accepted. The ignored `.env.local` currently selects staging following those tests; local-preview mode remains disconnected whenever selected. This repository lives directly at `D:\web projects\TrenNex-Admin`; the Android/backend repository at `D:\AndroidStudioProjects\TrenNex` is strictly read only.

The owner explicitly approved the documented outstanding A+B verification deferrals for progression into C. They remain deferred, not passed. See `DEVELOPMENT_STATUS.md`.

## C2.2 delivery boundary

Implemented email/password sign-in, Firebase password reset, session-scoped persistence, Auth state restoration and logout in explicit staging mode. The owner reports successful invalid/valid login, Authorization Pending with dashboard denial, refresh restoration, logout, and reset/login checks. Signed-in users see authorization pending only; management and preview routes remain unavailable in staging. Keep local preview disconnected. Remove the temporary non-admin staging test account when no longer needed, and complete the project-wide account-creation security review for the now-enabled Email/Password and Phone providers. Do not change Firebase Console or backend configuration, deploy, commit, or push without separate authorization.

## Next milestone

C2.3 remains unstarted: coordinate a trusted admin-session endpoint and backend authorization only after a separate reviewed approval. C2.4: integrate verified authorization and session invalidation only after that endpoint exists. Preserve existing role grants and exact scopes. No client role assignment.
