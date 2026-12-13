# CampusConnect

Find your space. Find your people.

Institution-centered student accommodation and roommate discovery built with React, TypeScript, TanStack Start, TanStack Query, Tailwind CSS v4, and Supabase.

## Local setup

1. **Clone and install**

   ```sh
   git clone <your-fork-or-repo-url>
   cd Campus-Connect-
   npm install
   ```

2. **Create your `.env`**

   Copy the template. `.env` is git-ignored; only `.env.example` with placeholder values is committed.

   ```sh
   cp .env.example .env          # macOS / Linux
   Copy-Item .env.example .env   # Windows PowerShell
   ```

3. **Fill in the values** in `.env`. See [Environment](#environment) for where each value comes from. At minimum set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.

4. **Get a free Gemini key** (optional, CampusBot only) at <https://aistudio.google.com/apikey> and set it as `LLM_API_KEY`.

5. **Start the dev server**

   ```sh
   npm run dev
   ```

   Open <http://localhost:8080>.

6. **Restart the dev server after editing `.env`** (Ctrl+C, then `npm run dev` again). Vite reads `.env` once at startup, so a running server keeps using the old values.

Without `LLM_API_KEY` the rest of the app works normally: CampusBot replies with a short setup message instead of calling the model.

### Troubleshooting

- **"API key missing" or "CampusBot isn't configured on this machine"** — restart the dev server after editing `.env`. Stop it with Ctrl+C and run `npm run dev` again; hot reload does not re-read environment variables.
- **The key is still ignored** — `LLM_API_KEY` must not have a `VITE_` prefix. `VITE_` values are inlined into the browser bundle, so they cannot hold secrets; CampusBot reads the key on the server only.
- **Supabase errors on load** — `VITE_SUPABASE_URL` must point at the same project as `SUPABASE_URL`, and the publishable key must belong to that project.
- **Never commit `.env`** — `.gitignore` already excludes it. Commit `.env.example` only, with placeholders and no real keys.
- **Type-check or build failures** — run `npm run typecheck` and `npm run build` separately to see the full error output.

## Scripts

```sh
npm run dev        # Vite dev server on http://localhost:8080
npm run typecheck  # TypeScript project check (tsc --noEmit)
npm run build      # production build
npm run preview    # serve the production build
npm test           # Vitest, single run
npm run lint       # ESLint
```

## Environment

`.env.example` lists every variable the project reads. Supabase values are required for the app to start; the CampusBot values are optional.

| Variable                        | Required | Where to get it                                                                      |
| ------------------------------- | -------- | ------------------------------------------------------------------------------------ |
| `VITE_SUPABASE_URL`             | Yes      | Supabase Dashboard → your project → Project Settings → API                           |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Yes      | Supabase Dashboard → Project Settings → API (publishable key)                        |
| `VITE_SUPABASE_PROJECT_ID`      | Tooling  | Supabase Dashboard → Project Settings → General (project ref)                        |
| `SUPABASE_URL`                  | Yes      | Same value as `VITE_SUPABASE_URL`                                                    |
| `SUPABASE_PUBLISHABLE_KEY`      | Yes      | Same value as `VITE_SUPABASE_PUBLISHABLE_KEY`                                        |
| `SUPABASE_SERVICE_ROLE_KEY`     | Yes      | Supabase Dashboard → Project Settings → API Keys (secret key, server-only)           |
| `SUPABASE_PROJECT_ID`           | Tooling  | Same value as `VITE_SUPABASE_PROJECT_ID`                                             |
| `LOVABLE_DB_MIGRATION_URL`      | No       | Supabase Dashboard → Project Settings → Database → Connection string (drizzle-kit)   |
| `LLM_API_KEY`                   | No       | <https://aistudio.google.com/apikey> (CampusBot only, server-only)                   |
| `LLM_MODEL`                     | No       | <https://ai.google.dev/gemini-api/docs/models> (defaults to `gemini-3.5-flash-lite`) |

The browser client needs the `VITE_`-prefixed URL and publishable key. The project ID is useful for tooling, but the client is initialized from the URL and publishable key.

Keep `.env` local and `SUPABASE_SERVICE_ROLE_KEY` / `LLM_API_KEY` server-only; never expose them with a `VITE_` prefix.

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
