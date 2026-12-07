# VogueBlanc — How to run and use the project

This guide covers the guest experience, the complete member installation, and everyday use. You can begin with the guest mode in a few minutes, without a paid service or secret key.

## 1. Requirements

- **Node.js 22.12 or newer** and npm (Node 24 was used during development).
- Git, to clone the repository.
- A modern browser: Chrome, Edge, Firefox, or Safari. Automated browser verification uses Chromium on desktop and a mobile viewport.
- For member features: a Supabase project, or Docker plus the Supabase CLI for local development.
- For automatic background removal: Docker, or Python 3.12 on Linux. The worker uses CPU inference and needs outbound access to the configured Supabase project. Budget at least 2 GB of RAM per worker and validate throughput for your images.

## 2. Run immediately: guest mode

```bash
git clone https://github.com/siriramya28/VogueBlanc.git
cd VogueBlanc
npm ci
npm run dev
```

Visit **http://localhost:3000** on your computer. Stop the server with **Ctrl+C**.

Guest mode includes the fictional event calendar, six original sample garments, the complete styling canvas, color notes, local draft persistence, and PNG export. Buttons that require an account explain that member services need to be configured. Guest mode never simulates a successful real reservation or a cloud save.

The application binds to `0.0.0.0` for development previews. If port 3000 is occupied, use `npm run dev -- --port 3001` and visit that port.

## 3. Enable member features with Supabase

### A. Create and initialize the backend

1. Create a Supabase project in your own account.
2. In its SQL editor, run the full contents of `supabase/migrations/202612070001_initial.sql` once. This creates tables, permissions, reservation functions, the processing queue, and storage buckets.
3. Optionally run `supabase/seed.sql` to add explicitly fictional events. These have `demo=true` and cannot accept bookings.
4. In Supabase Authentication, enable email/password sign-in. Set the **Site URL** to `http://localhost:3000` for local development and allow the same URL as an authentication redirect. For deployment, replace these with your actual HTTPS origin.
5. Keep email confirmation enabled for a public deployment and configure your SMTP provider. The signup screen instructs members to confirm their email before signing in.

### B. Configure the application

Copy `.env.example` to `.env.local` and fill in:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PROJECT_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_PROJECT_SERVICE_ROLE_KEY
```

The URL and anon/publishable browser key are intended for client access; row-level security controls data access. **The service-role key is a server secret. Never put it in a `NEXT_PUBLIC_` variable, screenshot, commit, or browser code.** It is used only by the account-deletion route and the separate image worker.

Restart `npm run dev` after changing environment variables. Production builds must be rebuilt when `NEXT_PUBLIC_` values change.

### C. Create your first account

Choose **Become a member → New here? Create an account**. Pick a handle of 2–30 letters, numbers, or underscores, enter your email, and use a password of at least 10 characters. Confirm the email if required, then sign in.

A guest studio draft remains on the current device through signup. Return to the studio and select **Save look** to store it in your account. Saving to an account is explicit; local drafts alone do not sync between devices.

### D. Local backend alternative

Install the Supabase CLI using its official instructions. CLI **2.75.0** is the locally tested baseline. With Docker running, from the repository root:

```bash
supabase start
```

The CLI applies the migration and seed and prints local project credentials. Use its API URL, anon key, and service-role key in `.env.local`. Local auth configuration disables email confirmation for convenience; do not copy that setting into a public production project.

Useful commands:

```bash
supabase status
supabase stop
```

`supabase db reset` erases local database content and reapplies migrations. Use it only when you intend to discard local data.

## 4. Start background isolation

Without the worker, uploaded originals remain usable and jobs stay queued. No cutout result is invented.

### Docker (recommended)

```bash
docker build -t vogueblanc-worker workers/image-processing
```

Create a local ignored file named `.env.worker`:

```dotenv
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_PROJECT_SERVICE_ROLE_KEY
```

Start the worker:

```bash
docker run --rm --env-file .env.worker vogueblanc-worker
```

The Docker build downloads the compact U²-Net model once and stores it in the image. It needs network access during the build. If your network uses a custom TLS CA, provide its trusted certificate to the build rather than disabling certificate verification.

For a local Supabase backend, a container's `localhost` refers to the container. On Docker Desktop use `http://host.docker.internal:54321` in `.env.worker`. On Linux you can use `--network host` with `http://127.0.0.1:54321`, or use a suitable Docker-network service address.

### Python alternative (Linux)

```bash
python3.12 -m venv .venv
. .venv/bin/activate
pip install -r workers/image-processing/requirements.txt
```

Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in your shell or process manager, then run:

```bash
python workers/image-processing/worker.py
```

The first model-based job downloads the model when using Python directly. The Linux worker uses a 180-second job alarm, three automatic attempts, and five-minute lease recovery after process crashes. The UI refreshes processing status every 15 seconds. Failed jobs expose **Edit → Retry cutout**. You can always use the original, delete the garment, or upload a transparent PNG instead.

The compact model favors inexpensive CPU deployment over perfect garment matting. Lace, sheer fabric, shadows, and similar foreground/background colors need human inspection. There is no manual mask editor in this release.

## 5. Use VogueBlanc

### Discover an occasion

Open **Discover**. Search by event name, city, or venue. Use Runway, Exhibition, or Pop-up filters and the city-filter button. Select a card for details, time in your browser's local timezone, and dress-code inspiration.

Choose **Plan a look** to associate the occasion with a studio composition. Sample events are clearly labeled. Real events display remaining capacity; counts refresh every 15 seconds.

### Reserve or cancel a pass

Sign in, open a real published event, and select **Reserve a pass**. Free passes appear in **My plans** with their reservation IDs. Repeated booking requests return the same active reservation. At capacity, the database rejects new bookings even if a displayed count has not refreshed yet.

To cancel, open **My plans → Cancel reservation**. The seat becomes available again. A member can hold up to 25 upcoming reservations. This release does not take payments or generate a venue-scannable admission QR code; organizers can use reservation IDs as references.

### Build your wardrobe

Choose **My wardrobe → Add a garment**. Enter a name, choose a category, and upload JPG, PNG, or WebP, up to 10 MB and 25 megapixels. Use one well-lit garment on a simple background.

Originals are private. Derived cutouts and thumbnails are also private. The worker strips metadata from derived files and bounds them to 1600 pixels. Original uploaded files retain their original metadata until deleted. Each account can keep up to 100 garments.

Use **Edit** to rename a garment, change its category, or correct its representative color. Delete a garment here if you no longer need it. Deleted pieces become unavailable in saved scenes; already published, flattened lookbook images remain unchanged.

### Compose an outfit

1. Open **Styling studio** and select a garment tile to add it.
2. Drag the piece to place it; positions snap to a subtle five-unit grid when released.
3. Select a piece to reveal resize handles and a rotation handle.
4. Use the **Layers** list to select overlapping pieces. Up/down controls move a layer forward or backward.
5. Use the position, size, and rotation sliders as alternatives to direct canvas gestures.
6. Duplicate or remove a selected garment with the icon buttons. Undo/redo retains the last 40 edits in the current editing session.
7. Give the look a name and optionally choose an occasion.
8. Select **Save look** to save to your member account; reopen it from **My plans**.

The canvas is a 2D flat-lay composition, not a fit predictor. There are at most 30 pieces in a scene. Local drafts autosave on the current browser. Undo history itself is not persisted. Clearing browser storage deletes local drafts but does not delete account-saved outfits. Signing out clears the local studio draft for privacy.

### Read color notes

Color notes describe neutral, tonal, analogous, complementary, or expressive palettes. They are suggestions, not style ratings. Uploaded color detection is approximate; edit the garment's representative color when lighting, background, patterns, or shiny fabric affected detection. Once a queued cutout completes, its detected foreground color replaces the initial upload estimate.

### Export and publish

**Export lookbook** downloads an actual **1080 × 1920 PNG** containing the composition, look title, optional member handle, and selected event title. Images and fonts finish loading before export. Missing/deleted garments must be removed from the scene first. Export works without an account for sample pieces.

**Publish to the community** requires a member account and a separate confirmation. It uploads only a flattened card to the public Lookbooks page; source wardrobe images stay private. Use **Unpublish** on your own card to remove it. Previously downloaded copies cannot be recalled. Only publish images and branding you have permission to share.

### Sign out or delete your account

Select your handle in the header. **Sign out** ends the session and clears the device draft. **Delete account and personal data** requires typing `DELETE` and permanently removes private wardrobe objects, saved looks, public exports, and reservations. The server service-role key must be configured. If deletion fails partway, the UI explains that some data may already have been removed and that you should retry.

## 6. Manage real events

Admin authorization comes from trusted **app metadata**, never a user-editable handle or email field. After creating your account, use the Supabase SQL editor to grant the admin role to that specific user ID:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
where id = 'YOUR_AUTH_USER_UUID';
```

Sign out and back in to refresh the token. Select your handle → **Manage events**.

Create or edit an event, capacity, category, venue, time, dress code, description, and cover image URL. Dates entered in the editor use your browser's local timezone and are stored as UTC timestamps. The **Publish event** checkbox controls availability. Capacity cannot be reduced below the active reservation count. Unpublishing an event stops new reservations; existing attendees still see their event in My plans.

Only publish actual events you have authority to manage. Seeded/demo events remain non-bookable. For externally ticketed events, use an editorial listing workflow outside this initial managed-reservations release; there is no external ticket inventory integration.

Admins can remove inappropriate public publications through Supabase's dashboard by deleting the corresponding `lookbooks` storage object and database row. A community reporting/moderation interface is not included in this initial release.

## 7. Production build and deployment

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

For Vercel, import the GitHub repository as a Next.js project, configure the three application environment variables, and deploy. Run the worker separately on a Linux container host with its two environment variables. There is no need to expose a public worker port.

Before opening real reservations, configure your own Supabase project, SMTP, auth redirect URLs, backups, storage budget alerts, and trusted organizer content. Keep service-role credentials limited to server/worker environments. Add infrastructure-level abuse controls for a public launch; the application includes collection and reservation caps but no distributed request-rate limiter. Storage quotas should also be enforced/monitored at the project level because abandoned uploads can outlive failed client requests.

The repository does not contain production credentials and does not automatically provision paid infrastructure. Publishing code to GitHub does not itself deploy the application.

## 8. Run the tests

```bash
npm ci
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
```

Guest browser tests expect the Supabase environment variables to be unset. They start the application themselves unless a server is already listening. To use an installed Chromium binary, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to its absolute path.

For PostgreSQL concurrency and privacy checks, start an isolated test database:

```bash
docker run --name vogueblanc-test-db -e POSTGRES_PASSWORD=test-only -e POSTGRES_DB=vogueblanc_test -p 127.0.0.1:54329:5432 -d postgres:17-alpine
```

Set `DATABASE_URL=postgresql://postgres:test-only@127.0.0.1:54329/vogueblanc_test` in your shell, then run `npm run test:db`. **This test resets the public/auth/storage schemas of that database. Never point it at production.** It requires a database name ending in `_test`.

The PostgreSQL tests use a small compatibility schema for Supabase identity/storage functions. They exercise actual SQL permissions, row-level security, transactional concurrency, and worker leases. Full auth, storage, and worker integration is checked separately against local Supabase; see `docs/VERIFICATION.md`.

## 9. Troubleshooting

| Symptom | What to check |
| --- | --- |
| Member accounts unavailable | Set both public Supabase variables, then restart/rebuild. |
| Events or wardrobe cannot load | Apply the migration; verify the URL and key point to that same project. |
| Signup asks you to check email | Confirm the email; verify SMTP and allowed auth redirect URLs. |
| Garments remain queued | Start the worker and check its logs and service-role key. |
| Cutout is inaccurate | Use a cleaner photo or transparent PNG; the original remains usable. |
| A saved look has missing garments | The source garment may have been deleted; remove the missing layer. |
| Export reports an image error | Refresh expired asset access, check network connectivity, then retry. |
| Account deletion unavailable | Configure the server-only service-role key. |
| Admin menu is missing | Set trusted app metadata and sign out/back in. |
| No real booking button | Sample/demo events deliberately do not accept reservations. |
| `npm ci` cannot write its cache | Use a writable cache, e.g. `npm ci --cache /tmp/vogueblanc-npm`. |

See `docs/ARCHITECTURE.md` for the system boundaries and `docs/ROADMAP.md` for follow-up work.

## 10. GitHub checks and branch protection

The repository includes four CI jobs: `application`, `database`, `image-worker`, and `member-integration`. All must pass before treating a change as verified. The member job creates an isolated local Supabase backend; it does not need your production secrets.

To enforce these checks on future contributions, the repository owner can open **Settings → Branches / Rulesets**, target `main`, and require these four status checks before merging. The connected coding integration can push code and run checks but does not have permission to change repository administration settings, so branch protection is not automatically enabled.
