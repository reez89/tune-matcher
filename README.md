# Tune Matcher

[![CI](https://github.com/reez89/tune-matcher/actions/workflows/ci.yml/badge.svg)](https://github.com/reez89/tune-matcher/actions/workflows/ci.yml)

**English** · [Italiano](README.it.md)

A desktop app for macOS and Windows for DJs who make mashups. Pick a track from your own music and Tune Matcher lists the ones that fit it by key and tempo, then exports your playlist as a Serato crate.

It reads the BPM and key that Serato (or another analyser) has already saved in your files' tags. It does not analyse audio itself.

> **Status:** early version (0.1). It runs on macOS and Windows. The Serato crate export on Windows is new and has not been checked in Serato yet.

## Features

- Finds matches by Camelot key and BPM, including half and double tempo, and shows how much the acappella has to be stretched
- Works both ways: find an acappella for your instrumental, or an instrumental for your acappella. The app does not know which files are acappellas: it suggests every track that fits
- Reads several folders at once: the Apple Music library, external drives, any other folder
- Filters by key on a clickable Camelot wheel, and by artist, genre, year and source
- Plays tracks inside the app
- Builds a playlist and marks which neighbouring tracks mix well
- Exports a Serato crate plus an `.m3u` file
- Interface in English, German, Spanish and Italian: it follows your system language, and you can change it in the app

Supported formats: mp3, m4a, aac, flac, aiff, wav.

## Getting started

You need macOS or Windows and [Node.js](https://nodejs.org) 22.12 or later. There is no ready-made download yet.

On macOS:

```sh
git clone https://github.com/reez89/tune-matcher.git
cd tune-matcher
./start.sh
```

The script installs the dependencies the first time, then builds and opens the app.

On Windows, in PowerShell:

```powershell
git clone https://github.com/reez89/tune-matcher.git
cd tune-matcher
npm install
npm run preview
```

The last command builds and opens the app; next time it is the only one you need.

The first scan of a large library can take a few minutes; later ones only read new or changed files.

Tracks with no BPM or key in their tags appear in the library but are never suggested. Analyse them in Serato first.

### Build an installer

After `npm install`, run the command for the system you are on. The result goes in `dist`.

| System | Command | Result |
|---|---|---|
| Windows | `npm run build:win` | `.exe` installer |
| macOS | `npm run build:mac` | `.dmg` for your Mac's processor (Apple silicon or Intel) |

The Mac version can only be built on a Mac. The installers are not signed with a developer certificate, so Windows or macOS may show a warning when you open them on another computer.

## How matches are scored

| Stars | Key | Example from 8A |
|---|---|---|
| ★★★ | Same key, or its relative major/minor | 8A, 8B |
| ★★ | One step around the wheel | 7A, 9A |
| ★ | Energy boost (optional) | 10A, 3A |

The tempo must also be within the tolerance you choose: ±2% to ±10%, 6% by default.

## What it writes to your disk

Your audio files are never changed. Exporting a playlist creates:

- a crate in `_Serato_/Subcrates`: at the root of the drive for tracks on an external or secondary drive, in your user's `Music` folder for all the others
- an `.m3u` file in `Music/Tune Matcher`

Existing files are only replaced if you confirm. Close Serato before exporting, and **back up your `_Serato_` folder** first.

Everything stays on your computer: the app has no online features.

## Keyboard shortcuts

| Key | Action |
|---|---|
| `Space` | Play or pause |
| `P` | Play the selected track |
| `Shift` + `←` / `→` | Skip 10 seconds back or forward |
| `M` | Switch between acappellas and instrumentals |
| `/` | Search the matches |

## Development

```sh
npm install
npm run dev        # app with hot reload
npm test           # tests (Vitest)
npm run typecheck
npm run build
```

Set `TM_DEBUG=1` to print renderer warnings and errors in the terminal.

| Folder | Contents |
|---|---|
| `src/shared` | Key and tempo matching and translations, with no dependency on Electron |
| `src/main` | Library, scanning, crate export |
| `src/renderer` | React interface |

To add a language, copy `src/shared/i18n/en.ts`, translate it and register it in `src/shared/i18n/index.ts`. `npm run typecheck` reports missing entries. Corrections from native speakers are welcome.

[GLOSSARY.md](GLOSSARY.md) explains the project's terms (in Italian). Some tests rely on macOS paths and permissions, so a few fail on Windows.

Bug reports and pull requests are welcome, in English or Italian.

## License

[MIT](LICENSE). Tune Matcher is an independent project, not affiliated with or endorsed by Serato or Apple. Serato and Apple Music are trademarks of their respective owners.
