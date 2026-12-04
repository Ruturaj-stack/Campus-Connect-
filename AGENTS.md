<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application architecture
- Use TanStack file routes with shared shell and feature modules; this preserves typed navigation and SSR boundaries.
- Keep private data in RLS-scoped Cloud tables and expose roommate discovery via a safe projection RPC; this prevents contact and enrollment disclosure.
- Administrative mutations go through institution-scoped database functions, never client role checks alone; this prevents privilege escalation.
- Storage photo reads must match the exact object path, uploader, and listing folder before publication or moderation grants access; this prevents cross-owner references from exposing private uploads.
- Direct photo storage reads are uploader/moderator-only; public photo signing uses anon-RLS publication checks before privileged signing, so approved photos remain visible without broad storage access.
- Generate offline support with vite-plugin-pwa and register through one preview-safe wrapper; never cache private API responses or submit offline actions.
- Enforce record integrity with database triggers and column-scoped update grants; RLS ownership alone cannot prevent moving conversation membership or rewriting system records.
- Use scoped, debounced realtime subscriptions with reconnect refetching; this prevents missed updates and duplicate subscription callbacks.
- Keep backend integration fixtures explicitly marked as tests and remove them after verification; production must never retain fabricated application records.
- Fetch public accommodation through server publishable clients and apply discovery filters before limits; this keeps SSR safe and prevents client-side filtering from hiding matching records beyond the first batch.
