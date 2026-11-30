# Repository instructions for Codex

Before implementing a new milestone, read `ARCHITECTURE.md`, `DESIGN_SYSTEM.md`, `PLAN.md`, `DEVELOPMENT_STATUS.md` and `TRENNEX_FEATURE_ROADMAP.md`. Inspect the actual code and Git state; preserve existing changes and all supplied visual references. The user's current instructions take precedence.

- Build only the authorized Milestone C scope. C1 is a disconnected preview; do not start C2 or connect to Firebase without the owner's instruction.
- Follow Obsidian & Copper v1.0: light workspace, dark sidebar, semantic CSS tokens, TrenNex TN identity, accessible contrast/focus and reduced-motion support. Do not invent live statistics.
- Keep feature-based boundaries described in `ARCHITECTURE.md`. Shared modules must not import features; features expose intentional public contracts and do not import another feature's private files. Use `@/` for cross-directory `src` imports. Add folders and packages only when needed.
- Keep domain rules independent of React/Firebase. UI route guards are usability controls; backend verification is authoritative. Never put privileged Firebase operations directly in presentation components.
- Use only validated staging configuration when future Firebase work is authorized. Never ship Admin SDK, service-account secrets, client-assigned roles, production configuration or fake authentication. Keep Cloud Functions, rules, IAM and deployment workflows in the Android/backend repository.
- Treat `D:\AndroidStudioProjects\TrenNex` as read only unless the owner explicitly changes this boundary. Preserve the approved A+B deferrals as deferred, not passed. Do not deploy, commit or push without authorization.
- Run `npm run typecheck`, `npm run lint`, `npm run format`, `npm test`, `npm run build` and `git diff --check`. Verify browser behavior when available; state any tooling limitation precisely. Record exact results and remaining risks in `DEVELOPMENT_STATUS.md`.
