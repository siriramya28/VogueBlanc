# Verification record

Application commit `c7a7b3bb0e534eabc9ebd6c766646c1d932e20d5` passed all four GitHub CI jobs: **application**, **database**, **image-worker**, and **member-integration**.

[View the successful verification run](https://github.com/siriramya28/VogueBlanc/actions/runs/47844967983). Subsequent handover edits affect documentation only.

## Local checks

- Production Next.js build, TypeScript, ESLint, and nine unit tests.
- Eight guest browser checks across desktop and Pixel 7-sized Chromium: event search, sample-event boundaries, studio composition/transforms, undo/redo, reload recovery, actual PNG download dimensions, guest membership gating, and horizontal-overflow checks.
- Real PostgreSQL 17 integration tests: 20 concurrent last-seat requests, duplicate retry idempotency, cancellation and rebooking, capacity reductions, row/column permissions, private storage policies, worker lease exclusivity, outfit updates, public lookbook access, and account-deletion cascades.

## Image worker verification

Four worker contract tests passed in GitHub CI, including actual opaque-background removal with U²-Net, supplied-alpha preservation, invalid-file retry/failure transitions, and cleanup when a source garment is deleted.

## Complete service integration

The GitHub Actions `member-integration` job starts isolated Supabase Auth, PostgREST, Storage, and PostgreSQL services and the image worker. It exercises signup, private image upload, processed cutout completion, saved scene reopening/updating, opt-in publishing/unpublishing, real reservations/cancellation, cross-user table/storage isolation, and account/storage deletion.

The local Cloud machine has an 8 GB filesystem and cannot comfortably run the complete Supabase container stack alongside the application and image build. GitHub Actions supplies the full-service verification environment. The full member journey passed in the successful run linked above. See the repository's Actions tab for later runs.

## Limits

- Automated browser coverage is Chromium desktop and emulated mobile, not a physical-device or Firefox/WebKit certification.
- The image model loads with verified downloaded weights; garment-specific matting quality needs a representative, permission-cleared evaluation set.
- Local SQL invariant tests use a minimal Supabase compatibility schema; the separate member integration tests cover actual vendor services.
- No paid production backend, SMTP service, or public deployment is provisioned by the code build.
