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
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Architecture

- Sudestada uses a TanStack Start client application with an owner-managed Supabase project and a clearly labeled local demo adapter; keep business rules in `src/lib/business.ts` and database integrity in `database/schema.sql` so both paths enforce the same finite-resource and financial rules.
- Every rule-bearing action is a pure function in `src/lib/business.ts` and a same-named procedure in `database/schema.sql`; change both together, because demo mode and the real database must reject the same things. Invoke them through the matching idempotent command wrapper (`executeCommand` / `execute_command`) so domain writes, the command payload and its cached result commit together.
- Rule tables are written only through procedures (the browser has SELECT plus RLS); do not add direct inserts or updates from the client, so no path can skip a rule.
- Statuses that depend on the clock (expired budget, in progress, done) are derived from timestamps at read time, not stored, so no scheduled job is needed.
- Demo data is built by replaying the rule functions in `src/data/demo.ts`; the command log and change-proposal seed is appended as history and never re-executed, so seeded stock and codes stay stable.

- Demo crew access mappings must be hydrated without replaying domain commands or changing existing resource assignments, so adding test logins never consumes capacity again.
- Drying is an explicit reversible inventory state, separate from damage reports; both rule adapters exclude it from allocations until staff mark the item dry.

- The payment rehearsal is a local, demo-only simulator, not a Stripe integration; keep its ephemeral results separate from domain commands and never let them write orders, reservations or financial movements. This preserves manual collection rules until a real payment provider and persistent database are explicitly approved.
