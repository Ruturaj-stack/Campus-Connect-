# CampusConnect

Find your space. Find your people.

Institution-centered student accommodation and roommate discovery built with React, TypeScript, TanStack Start, TanStack Query, Tailwind CSS v4, and Supabase.

## Development and tests

```sh
npm install
npm run dev
npm test
```

## Environment

Configure `.env` with your Supabase project credentials:

- Browser variables: `VITE_SUPABASE_PROJECT_ID`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`
- Server variables: `SUPABASE_PROJECT_ID`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`

Keep `SUPABASE_SERVICE_ROLE_KEY` server-only; never expose it with a `VITE_` prefix.

## Database and storage

SQL migrations live in `drizzle/migrations/` (`0000` through `0010`). Every application table uses explicit grants and Row Level Security (RLS).

- `institutions`, `profiles`, `user_roles`: institutions, private profile details, and account roles.
- `student_profiles`, `owner_profiles`, `verification_requests`: student preferences, owner profiles, and verification submissions.
- `properties`, `property_images`, `rooms`: owner-managed accommodation; only approved properties are publicly visible.
- `room_sharing_posts`, `roommate_requests`, `saved_properties`, `property_enquiries`: room sharing, connections, saved listings, and enquiries.
- `conversations`, `conversation_participants`, `messages`: participant-only messaging.
- `notifications`, `blocks`, `reports`, `audit_logs`: updates, safety controls, and moderation history.

Storage uses two private buckets:

- `property-photos` (`image/jpeg`, `image/png`, `image/webp`, max 5 MB)
- `verification-documents` (`application/pdf`, `image/jpeg`, `image/png`, max 5 MB)

## Maps and offline support

Leaflet renders client-side with OpenStreetMap tiles. `vite-plugin-pwa` generates `/sw.js`, registered only in production outside iframes via `src/lib/offline.ts` (disable with `?sw=off`).
