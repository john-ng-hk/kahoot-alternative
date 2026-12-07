# E2E tests

Playwright tests for the whole game (host and players) against a local Supabase. Never run them against production.

## Run

1. Start Docker, then: `supabase start -x storage-api,imgproxy,edge-runtime,logflare,vector,supavisor,studio`
2. `npm run e2e` (`npm run e2e -- lobby` for one file, `npm run e2e:headed` to watch). Playwright builds and serves the app by itself.
3. Supabase CLI 3.5.0 pulls an unpublished storage image tag. Workaround: `docker tag public.ecr.aws/supabase/storage-api:<cached tag> public.ecr.aws/supabase/storage-api:lifecycle-writer-coordination`, and the same for `supabase/storage-api`.
4. If start says the local database was made by Postgres 15: `supabase stop --no-backup` (deletes local data; migrations and seed rebuild it).

## Method

- `stack.ts` reads the local Supabase URL and keys from `supabase status`. `assertLocal` aborts the run unless the host is `127.0.0.1` or `localhost`. The app is built with these values passed as env vars, so `.env.local` cannot point the tests at production.
- `global-setup.ts` signs the host in once with a unique address per run. The code comes from the local Mailpit (`mail.ts`). The session is saved to `e2e/.auth/host.json` (ignored by git) and used by the `host` project. The `public` project has no login.
- `supabase/templates/` hold local email templates that include the numeric code. `[auth.rate_limit] email_sent` is raised in `supabase/config.toml`.
- `fixtures.ts` has the helpers: `importQuiz`, `startGame` (returns the host popup page), `joinPlayers`, `closePlayers`, `QUESTION_CORRECT`. Use them; do not repeat their steps in a spec.
- Players: one browser context each, created with an empty `storageState`. Without it Playwright gives every player the host's saved login and they share one user.
- Each run uses a unique quiz name and new users, so tests do not depend on earlier runs. Do not rely on database state.
- Wait on visible text or elements, never fixed sleeps. Answer choices appear 5 s after each question starts, so wait up to 15 s for them. The podium reveals at 0.6 s, 3.6 s and 7.2 s.
- Click order sets scores: `sim-1` answers first and always correctly. Keep this if you add questions.

## Adding a test

1. Write the spec in `e2e/` named `lobby.spec.ts`, `game-*.spec.ts` or `host-*.spec.ts` (these run in the `host` project; see `playwright.config.ts`).
2. For a bug fix, check the test fails on the old code: restore the old source files with `git checkout <old commit> -- <file>`, run the test, expect it to fail, then restore with `git checkout HEAD -- <file>`.
3. Run `npm run e2e` twice in a row. Both runs must pass.

## Not covered

Load or capacity (the 50-player burst) needs production-sized compute and is run by hand, not here.
