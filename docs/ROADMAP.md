# Delivery milestones and next steps

## Initial release

1. Editorial guest journey: responsive discovery, fictional seed events, search, category/city filters.
2. Studio: editable versioned scenes, transforms, layers, undo/redo, local drafts, deterministic palettes, vertical PNG export.
3. Membership: email/password auth, private wardrobe, saved outfits, public flattened lookbooks, deletion.
4. Inventory: transactional free reservations, cancellation, capacity guards, administrator calendar.
5. Delivery: image worker, automated checks, GitHub workflow, setup/use/architecture documentation.

## Follow-up priorities

- Evaluate cutout quality against a permission-cleared garment dataset, especially sheer fabrics and patterned backgrounds; introduce stronger model options only if needed.
- Add deep links and browser-history support for events, outfits, and public cards.
- Add member password-reset and profile-management screens (current auth UI supports signup/sign-in/sign-out).
- Add organizer exports/check-in workflow, waitlists, and event-change notifications before larger events.
- Add reporting/moderation interfaces, request-rate limits, and storage-orphan housekeeping before an unrestricted community launch.
- Improve extraction to represent multiple colors on patterned garments; add extra export templates.
- Add Firefox/WebKit and physical-device testing to the existing desktop/mobile Chromium coverage.

Paid ticketing, automated event scraping, body-fit simulation, messaging, and a social recommendation feed remain intentionally outside the initial scope.
