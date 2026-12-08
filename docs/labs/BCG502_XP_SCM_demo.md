# BCG502 Lab Programs 6 and 7 — VogueBlanc (educational demonstration)

> This is LAB DEMONSTRATION material, not a production bug report, proof of pair-programming attendance, or authorization to deploy/merge.

## Program 6 — XP planning game and test-first exercises
- Jira stories: VOG-98 (palette notes), VOG-99 (layer-order persistence), VOG-100 (corrupt scene recovery).
- Existing source: `src/lib/palette.ts`, `src/lib/scene.ts`; tests: `tests/unit/palette.test.ts`, `tests/unit/scene.test.ts`.
- In a separate working tree or local demo, write an assertion before the implementation (RED), implement minimum code (GREEN), then refactor and re-run tests.
- Verify with `npm ci && npm test && npm run lint && npm run typecheck`.
- Pair programming: record the names of real participants and actual driver/navigator switch times in Jira; do not pre-fill these as facts.
- Planning estimates are educational and must be agreed by the team.

## Program 7 — Software configuration management
- Jira change request: VOG-101, subject to team review, not yet approved.
- Configuration items: source code, tests, migrations, workflow files and architecture documentation.
- Branch: `lab/VOG-101-configuration-management-demo` (isolated from main).
- Commit messages and PR include the Jira key for traceability.
- A merge conflict should be produced and resolved on local temporary branches using a practice file, never by forcing changes into `main`.
- Record `git status`, `git log --oneline --graph --all`, conflict markers `<<<<<<<`, `=======`, `>>>>>>>`, resolution and a local annotated test tag.
- Change control: requested → impact assessed → team review → accepted/rejected → implementation → audit.
- An unapproved demo PR stays **draft and unmerged**.

## Current repository facts
- Front end: Next.js / React / TypeScript with Konva scene editor.
- Backend: Supabase Auth, Postgres/RLS and Storage, with a separate Python image worker.
- Existing unit, browser and integration tests and GitHub CI are documented in `README.md` and `docs/VERIFICATION.md`.

## Documentation status
This file demonstrates an SCM branch/commit and issue-key naming, but does NOT prove that TDD red/green/refactor sessions, pairing switches, local merge conflicts, releases, Jira app integration, or production fixes have occurred. Record those separately when actually performed.
