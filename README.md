# SkakiCast

A free desktop app that sends chess games from electronic boards to a WordPress site while they are being played.

The software of many electronic chess boards writes PGN files to a folder. SkakiCast watches that folder and uploads the
games to a site that has the SkakiCast plugin for WordPress installed. Visitors follow the games there.

## Credits and licence

SkakiCast is a modified version of [Lichess Broadcaster](https://github.com/lichess-org/broadcaster) by the Lichess
contributors, starting from version 0.34.1, and has been modified since December 2026. The main changes: games go to a WordPress site instead of
Lichess, uploads are retried after failures, and moves are checked before they are sent. It is not affiliated with or
endorsed by Lichess.

The app is free software under the [GNU AGPL, version 3](LICENSE) or later. If you pass on a modified version, you must
offer its source code too.

## Privacy

The app talks only to the site you connect it to. The key for that site is kept in Windows Credential Manager, macOS
Keychain or the Linux keyring. The app sends the site the name of your computer, so that you can recognise and disconnect
it on your profile page there.

## Using it

1. Enter the address of your site and press **Connect**. Your browser opens; log in and approve the computer.
2. Under **My tournaments**, create a tournament and a round, or open an existing one.
3. Press **Select Folder** and choose the folder of that round. Files already in it are uploaded at once.

If a file contains an illegal move, that game is held back and logged. The site keeps showing its last correct position.
After correcting a player's name, use **Reset round + Re-upload game PGNs**, or the game appears twice.

## Development

You need Node 24, pnpm, Rust 1.94 or newer and the
[Tauri prerequisites](https://tauri.app/start/prerequisites/).

```bash
pnpm install
pnpm tauri dev

pnpm format
pnpm tsc
pnpm test
```

To simulate boards, watch a folder in the app and run one of these:

```bash
node sample-data/generate/index.ts games path/to/folder      # 16 games being played
node sample-data/generate/index.ts multigame path/to/folder  # games.pgn next to single files
node sample-data/generate/index.ts errors path/to/folder     # broken files
```

Program icons are made with `pnpm tauri icon src/assets/icon.svg`; delete the `android` and `ios` folders it adds. Do not use
`logo.svg` for them: its white knight is only for dark backgrounds inside the app.

## Release

```bash
pnpm tauri build
```

Settings links to the source code at https://github.com/skaki-store/skakicast, because the AGPL requires that users can get
it. If you distribute your own version, build it with `VITE_SOURCE_URL` set to the public address of your source.

The installers are in `src-tauri/target/release/bundle/`.

Update checks are off until a release has its own key and address:

1. `pnpm tauri signer generate` creates the key. Keep the private part secret and backed up.
2. Copy `src-tauri/tauri.release.conf.example.json` to `src-tauri/tauri.release.conf.json` and fill it in.
3. Build with `TAURI_SIGNING_PRIVATE_KEY` set and `--config src-tauri/tauri.release.conf.json`.
4. `node scripts/latest-json.mjs --notes "What changed"` checks the Windows signatures and writes `latest.json`.
5. Attach the files it lists to a GitHub release tagged `v` + version. Apps see it once the release is published and marked
   as latest.
