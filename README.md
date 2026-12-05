# CampusConnect

Find your space. Find your people.

Institution-centered student accommodation and roommate discovery, initially for NMITD. Built with React, TypeScript, TanStack Start, TanStack Query, Tailwind v4, and Lovable Cloud.

## Development and tests

```sh
bun install
bun run dev
bunx vitest run --maxWorkers=2
bun src/test/backend.integration.ts # opt-in live backend tests with managed server credentials
```

The Lovable preview runs the app automatically. Production deploys use the Publish action in the editor; saving code does not publish it.

## Environment

Lovable Cloud provisions the generated browser client and managed environment. Browser configuration uses `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Server handlers use `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Privileged secrets stay server-only; never put them in browser variables. Do not edit generated integration files.

Email/password accounts require confirmation. Successful signup without a session displays a check-email state. Password recovery uses the public `/reset-password` page. Students and owners choose only non-administrative account types.

## Data and access

Applied migrations live in `drizzle/migrations/` and are managed through Lovable’s migration tools. Every application table has explicit grants and RLS.

- `institutions`, `profiles`, `user_roles`: institutions, private personal details, and protected account roles. Signup creates the profile and student role. Only profile and role tables reference Auth directly.
- `student_profiles`, `owner_profiles`, `verification_requests`: preferences, owner businesses, and private review submissions.
- `properties`, `property_images`, `rooms`: owner-managed accommodation; only approved properties are public.
- `room_sharing_posts`, `roommate_requests`, `saved_properties`, `property_enquiries`: availability, connections, saved homes and enquiries.
- `conversations`, `conversation_participants`, `messages`: participant-only conversations. Accepted roommate requests and owner enquiry responses create conversations.
- `notifications`, `blocks`, `reports`, `audit_logs`: updates, safety and moderation history.

Institution-scoped database functions enforce moderation, suspension and settings changes. Ordinary users cannot self-assign administrator roles or approval status. Enrollment or institution changes reset verification; administrators cannot change their own institution assignment.

Roommate discovery returns only safe, opted-in, approved profiles at the caller’s institution. Email, enrollment and precise home addresses are not included. Matching weights are budget 30%, location 20%, food 15%, lifestyle 15%, sleep 10%, sharing 10%; missing dimensions are excluded and scores are renormalized.

Both upload buckets are private because public buckets are disallowed by workspace policy. Property photos use signed URLs with approved-listing or owner access. Verification documents use owner/institution-admin access only. Accepted verification file types: PDF/JPEG/PNG; property photos: JPEG/PNG/WebP, max 5 MB per file.

## Maps and offline support

Leaflet is loaded only in the browser with credited OpenStreetMap tiles. Markers require actual saved coordinates; an empty map centers on Mumbai and explicitly states that no property coordinates exist.

The manifest supplies home-screen icons. `vite-plugin-pwa` generates `/sw.js`; only `src/lib/offline.ts` registers it, and never in development, iframe/editor previews, or with `?sw=off`. Navigations use NetworkFirst; private API responses are not cached. Offline fallback shows connection status and never pretends to send changes. Published offline behavior still needs validation after publication.

## Verified in preview

- Desktop homepage, mobile homepage without horizontal overflow, and signed-in dashboard render.
- Student personal information and preferences save, advance through onboarding, and read back.
- Owner onboarding, pending property creation with an actual photo upload, and rent editing read back.
- A non-admin cannot promote themselves, approve a listing, or self-verify.
- Routing, all six matching weights, missing preferences and offline registration guards pass automated tests.
- 126 live backend assertions passed across separate student, owner, institution-moderator and outsider accounts, including real CRUD, uploads, verification, requests, enquiry chats, messages, notifications, blocking, moderation and private-data denial.
- Actual signed-in browser workflows passed for requests/acceptance, fresh realtime message delivery, notification read markers, property rent editing/readback and administrator approval; public approved photo signing and location/budget filtering also passed.
- All generated QA accounts, records and uploads were removed. No invented production listings or discoverable students were seeded.
- Complete surface-by-surface evidence and unverified items are recorded in `.lovable/backend-audit.md`.

## Remaining launch work

The product is not yet certified production-ready. Confirm approved NMITD email domains and designate the first registered administrator for institutional launch. No email domain is guessed or automatically trusted. Confirmation-email delivery and password-recovery email/link round trips remain unverified; published offline validation awaits publication. Per-room persistence is tested, but no new room-inventory or avatar editor was added to the existing UI. Advanced recommendation/history analytics and comprehensive abuse/rate-limit coverage remain outside this backend audit. Empty production data is deliberately not filled with invented listings or students.
