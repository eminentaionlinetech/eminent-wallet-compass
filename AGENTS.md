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

## Project rules
- App shell (mode banner, desktop sidebar, mobile bottom nav, page transitions) lives in `src/components/shell` and wraps `<Outlet />` in `__root.tsx`; pages render only their own content.
- Navigation items and role filtering live in `src/lib/nav.ts` (`getNavItems`); admin-only links must stay filtered there so desktop and mobile nav agree.
- Test/Live mode is in-memory and always starts in Test mode; switching to Live requires a confirmation dialog — why: production safety.
- Roles live in `public.user_roles` (checked via `has_role`); never store roles on profiles. KYC status is not user-writable (column grants) — only server/admin code may change it.
- Signed-in pages live under `_authenticated/_onboarded/`; `_onboarded` sends users without a finished setup to `/setup`.
- Loading states use the `Placeholder` shimmer components, not ad-hoc pulses, for a consistent look.
- Wallet balances live in `public.wallet_balances` per user, environment (test/live) and currency, stored in minor units; users can only read them — why: money must only change through server/admin code, and test funds must never mix with live funds.
- Wallet action panels (Deposit, Send, Receive, Withdraw) are defined in `src/components/wallet/wallet-actions.ts` and rendered by `WalletActionPanel` (dialog on desktop, bottom sheet on phones).
- Money movements are created only by the `submitTransaction` server function (recomputes fees/FX from `src/lib/payments.ts`) via the service-role-only `create_wallet_transaction` SQL function; Live saves as Draft until a provider is connected, Test goes to the sandbox provider as Processing — why: never fake success or trust browser-sent amounts.
