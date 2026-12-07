# E2E tests: design

Status: waiting for approval. Date: 2026-12-08.

## Intent

Catch the failures seen on 2026-12-07 before they reach production: players stuck or sent back to the nickname form, Start not switching screens, the lobby request loop, and a broken podium reveal. The tests run on the host's Mac with one command and never touch production.

## Goals

- `npm run e2e` starts a local Supabase (Docker), builds and serves the app against it, runs the tests, and leaves production untouched.
- Cover one full game with 5 players: join, Start, answer, reveal, scoreboard, final podium.
- Guard the specific regressions: no nickname form after Start, lobby request count stays low, Start switches host and player screens, podium reveals 3rd, 2nd, then 1st.

## Non-goals

- Load or capacity testing (the 50-player burst stays a manual script in `loadtest/`, run against a project with production-sized compute).
- GitHub Actions (decided: local only for now).
- Testing Supabase itself or the email provider (Amazon SES).

## Constraints

- Playwright is the only browser tool (project rule).
- No new dependency in the app's runtime. Playwright is a dev dependency.
- Docker Desktop must be running. `supabase/config.toml` has an `[inbucket]` section the current CLI (3.5) rejects; fix it to the supported mail catcher section.
- `.npmrc` blocks packages younger than 3 days.

## Approaches

1. Real host sign-in once, reused (chosen). Global setup signs in through the real email code flow, reading the code from the local mail catcher's API, then saves the browser session. All tests reuse it. Tests the sign-in too, costs one 60-second email limit only once.
2. Create the host session through the Supabase admin API and inject it. Faster, but sign-in is never tested.
3. Run against production. Rejected: pollutes data and needs a real mailbox.

## Design

- `e2e/` folder with `playwright.config.ts`, `global-setup.ts` (start stack check, sign in, save session), `fixtures.ts` (create a quiz through the import page with a 3-question fixture, create a game, open N player contexts), and spec files: `game-flow.spec.ts`, `lobby-requests.spec.ts`, `podium.spec.ts`.
- Players use separate browser contexts (separate anonymous users). Scores differ by choosing right or wrong answers on purpose, so ranks are known.
- Request-count check: count calls to the Supabase URL for one player over 10 seconds in the lobby; fail above a small limit (proposed 20).
- Timers: set no new constants. The podium test waits for each reveal using the visible text, with a 15 second limit, not fixed sleeps.
- Scripts: `npm run e2e` (full), `npm run e2e:headed` (watch it run). Local stack is started with `supabase start` and stopped by the script only if it started it.

## Left to the builder

Exact selectors, the fixture quiz wording, how to wait for the mail catcher, and the request-count limit after measuring a healthy run.
