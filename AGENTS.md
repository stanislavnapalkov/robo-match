<!-- AGENT-MEMORY:BEGIN -->
- Forget answers uses an account-scoped device-local timestamp cutoff for restoration and the welcome-back summary; stored submission history is preserved.
- Email signup uses Auth's configured Site URL without an emailRedirectTo override so Verify links open the published app rather than the editor preview.
- Robot data lives in `src/data/robot-rules.json` (built into the bundle, never fetched) so verdicts always work offline; verdict logic is pure in `src/lib/verdict.ts` with tests in `src/lib/verdict.test.ts` (run `bunx vitest run`). Change rules only with tests.
- Public forms insert directly from the browser via the Supabase client; RLS allows anon/auth INSERT only with `user_id` null or self and default status. Only admins (`has_role(uid,'admin')`) read all rows / change status.
- Public answers list uses the `public_match_answers()` security-definer function so emails never leave the database.
- First account to confirm its email becomes admin (triggers `handle_new_chore_user` + `handle_chore_user_confirmed`), so unconfirmed signups can never take the admin spot; further admins are added in `user_roles`.
- Profile photos go to the private `avatars` bucket under `<uid>/…` and are shown via signed URLs (workspace blocks public buckets).
- Shared header/footer and the Book-a-Visit modal provider live in `src/routes/__root.tsx`; members-only pages sit under `src/routes/_authenticated/` (client-only gate redirecting to `/login`).
<!-- AGENT-MEMORY:END -->
