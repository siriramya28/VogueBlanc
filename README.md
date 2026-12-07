# VogueBlanc

**A considered way to show up.** Discover fashion occasions, compose an outfit, reserve a pass, and export a personal lookbook.

[Run & use the project](RUN_AND_USE.md) · [Architecture](docs/ARCHITECTURE.md) · [Verification](docs/VERIFICATION.md) · [Roadmap](docs/ROADMAP.md)

## Quick start

Requires Node.js 22.12+ and npm. No credentials are needed for the guest experience.

```bash
git clone https://github.com/siriramya28/VogueBlanc.git
cd VogueBlanc
npm ci
npm run dev
```

Open http://localhost:3000. Sample events are fictional and cannot be booked. Supabase enables member accounts, private wardrobes, saved looks, real event reservations, and public publishing. The separate Python worker enables automatic background isolation. See **[RUN_AND_USE.md](RUN_AND_USE.md)** for both setups.

## Included

- Editorial, responsive event discovery with search, category and city filters.
- Guest studio with original transparent sample garments, drag/resize/rotate, layers, undo/redo, snapping, and device drafts.
- Deterministic, editable color notes rather than subjective style scores.
- Real 1080 × 1920 PNG lookbook exports.
- Supabase email/password authentication, private storage, saved outfits, opt-in publishing, and account deletion.
- Atomic free reservations, idempotent booking, cancellation, seat counts, and an administrator calendar editor.
- Durable image jobs with leases, bounded attempts, transparent-PNG support, original-image fallback, and manual retry.
- Unit, browser, PostgreSQL concurrency/privacy tests, and GitHub Actions.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server on port 3000 |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript checks |
| `npm test` | Scene and color tests |
| `npm run test:e2e` | Desktop and mobile Chromium guest journeys |
| `npm run test:db` | Destructive tests against a dedicated `*_test` database |

## Scope

This is an initial release for free, VogueBlanc-managed events. It is not a payment processor, a body-fit simulator, or a live inventory integration with external ticket sellers. Availability refreshes every 15 seconds; the database decides whether each reservation succeeds. Background-removal quality depends on the source image. Production hosting, Supabase credentials, email delivery, and organizer content must be configured by the operator.

Photographs and font licenses are documented in [ASSETS.md](docs/ASSETS.md). Sample garment SVGs were created for this project.
