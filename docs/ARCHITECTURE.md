# Architecture and decisions

## System

```mermaid
flowchart LR
  Browser[Next.js / React browser UI] --> Auth[Supabase Auth]
  Browser --> DB[Postgres + RLS + reservation RPCs]
  Browser --> Storage[Private wardrobe storage]
  Browser --> Public[Public flattened lookbooks]
  Browser --> Canvas[Konva scene + PNG renderer]
  Delete[Next.js account deletion route] --> Auth
  Delete --> Storage
  Delete --> Public
  Worker[Python / rembg CPU worker] --> DB
  Worker --> Storage
```

One Next.js application, one relational backend, and one independent image worker. The browser uses the public Supabase client with RLS; no service credentials enter the browser bundle. The account-deletion route verifies the caller's bearer token against Supabase before performing privileged cleanup.

## Product boundaries

- Managed free events only. No payment/refund lifecycle and no external live-ticket feed.
- Guest mode is functional without backend credentials and never fakes member operations.
- Poll availability every 15 seconds, with a transactional reservation function as the final authority. This deliberately avoids realtime subscriptions to private reservation rows.
- Flat-lay composition, not body/fit simulation.
- A deterministic palette vocabulary, not an AI style score.
- Public exports are flattened images. Private source images are never published as dependencies of a public page.

## Frontend

`VogueBlanc.tsx` coordinates screen state and Supabase operations. `Studio.tsx` isolates Konva rendering and editing. `Auth` and `Modal` isolate membership forms and native dialog behavior. Shared domain logic and validation live in `src/lib`.

Plain CSS and native dialogs were selected instead of adding Tailwind/Radix for this initial interface: the visual system is small, and the native dialog supplies focus containment and Escape behavior. TypeScript and Zod validate persisted scenes. Canvas coordinates are independent of responsive screen size. Position and transform sliders provide keyboard alternatives to direct manipulation.

The initial application is a single route with internal screen state. Deep links and browser-history navigation for individual events/lookbooks are a future enhancement. It is not a server-rendered SEO directory for each event yet.

## Data model

- `events`: administrator-managed content and capacity; `demo` prevents sample ticket sales.
- `reservations`: private records; a partial unique index prevents duplicate active user/event reservations.
- `garments`: private source references, editable metadata, processing lease, attempts, outputs.
- `outfits`: private versioned JSON scenes, title, optional event, timestamps.
- `lookbooks`: explicitly public metadata referring to public flattened PNGs.

Member collection limits are enforced in database triggers. A reservation RPC locks the member and event in a consistent order, checks capacity, and inserts atomically. Cancelling locks the event and marks the caller's reservation inactive. Capacity changes cannot invalidate active bookings. Account deletion cascades release reservations automatically.

## Processing

Uploads create a queued garment row. `claim_garment` uses `FOR UPDATE SKIP LOCKED`, increments attempts, and leases one row. A crashed worker's lease can be reclaimed after five minutes. The worker limits processing to 180 seconds, verifies format/dimensions, normalizes orientation, preserves supplied alpha, and otherwise runs `u2netp`. Output is a cropped transparent PNG plus thumbnail. Three failures lead to manual retry. The original is usable throughout.

The compact model is a baseline selected for CPU deployability, not a quality guarantee for every material. Before a larger public release, evaluate it on a representative garment dataset and consider a stronger model/provider through the same worker contract.

## Privacy and security

All private tables and storage have ownership policies. Clients cannot directly modify reservation inventory or processing state. Administrator status is read from trusted `app_metadata`. Authenticated clients receive only short-lived signed wardrobe URLs; public lookbook images are intentionally public.

The application uses constrained file types, file size limits, normalized derived PNGs, narrow write grants, collection caps, and basic browser security headers. Supabase authentication supplies session management. The deployment operator is responsible for email deliverability, project storage quotas, abuse controls, backups, and moderation. A user may retain downloaded copies after a public image is unpublished.

Original uploaded files can contain metadata; only generated cutouts/thumbnails are re-encoded without original metadata. An interrupted upload can leave an orphaned source object; account deletion cleans the member's storage prefix. A production housekeeping task should prune orphaned objects after an appropriate grace period.

## Export

An independent canvas renderer loads all source assets and fonts, clips to the studio scene, and draws a 1080 × 1920 layout. Selection overlays are never exported. A missing garment blocks export with an actionable message. Keeping the saved scene separate from the rendered image preserves editability.
