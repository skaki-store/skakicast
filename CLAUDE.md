# CLAUDE.md

Guidance for Claude Code when working in this repository.

## What this is

SkakiCast: a Tauri 2 desktop app (Vue 3, TypeScript, Tailwind, Rust) that watches a folder of PGN files and uploads them
to a WordPress site running the SkakiCast plugin. A fork of lichess-org/broadcaster (upstream commit `e5a3091`), under
AGPL-3.0. Never copy code from here into the plugin, which is GPL and separate; they only share the REST API.

## Commands

`pnpm tauri dev`, `pnpm test`, `pnpm tsc`, `pnpm format`, `pnpm build`, `pnpm tauri build`. In `src-tauri`:
`cargo clippy --all -- -D warnings` and `cargo fmt`.

## How it fits together

- `src/connect.ts`: connecting. Checks `/info`, opens the consent page in the browser, receives a one-time code on
  `127.0.0.1` (PKCE + `state`), swaps it for a token.
- `src/stores/user.ts`: the connected site and token. The token is saved by Rust commands in `lib.rs` (system credential
  store), never in localStorage. Connecting to a _different_ site stops all watched folders, because round numbers mean
  something else there. A refused token keeps them, so uploads continue after connecting again.
- `src/client.ts`: the REST client. The token goes in `X-SkakiCast-Token`; redirects are never followed with it. PATCH and
  DELETE are sent as POST with `X-HTTP-Method-Override`, since some hosts block them.
- `src/watching.ts` → `src/upload-queue.ts` → `src/upload.ts`: a change marks the round as pending; the queue uploads the
  whole folder, never twice at once, and retries with growing pauses. Single game files win over `games.pgn`.
- `src/legality.ts`: games with an illegal move are held back and logged once.
- `src/deep-links.ts`: `skakicast://rounds/12?site=…`. Links for another site only show a message.
- Updates: the updater plugin is loaded only if the build has an `updater` config (`tauri.release.conf.example.json`).

Times in the API are unix milliseconds; delays are minutes.

## Tests

`tests/setup.ts` replaces the Tauri plugins; `tests/helpers.ts` has a connected user and the `fetch` mock.
