# Tune Matcher

[![CI](https://github.com/reez89/tune-matcher/actions/workflows/ci.yml/badge.svg)](https://github.com/reez89/tune-matcher/actions/workflows/ci.yml)

**English** · [Italiano](README.it.md)

A desktop app for macOS and Windows for DJs who make mashups. Pick a track from your own music and Tune Matcher lists the ones that fit it by key and tempo, then exports your playlist as a Serato crate.

It reads the BPM and key that Serato (or another analyser) has already saved in your files' tags. It does not analyse audio itself.

### Download

**[⬇ Windows](https://github.com/reez89/tune-matcher/releases/latest/download/Tune-Matcher-Windows.exe)** · **[⬇ macOS](https://github.com/reez89/tune-matcher/releases/latest/download/Tune-Matcher-macOS.dmg)**

Then follow the [install steps](#install).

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

## Install

Download the latest version for [Windows](https://github.com/reez89/tune-matcher/releases/latest/download/Tune-Matcher-Windows.exe) or [macOS](https://github.com/reez89/tune-matcher/releases/latest/download/Tune-Matcher-macOS.dmg). You do not need to install anything else. Older versions are on the [Releases page](https://github.com/reez89/tune-matcher/releases).

The app is free and not signed with a paid certificate, so your computer shows a warning the first time you open it. Only download it from this page.

**Windows**

1. Open `Tune-Matcher-Windows.exe`.
2. If "Windows protected your PC" appears, click **More info**, then **Run anyway**.
3. The app installs and opens by itself. You will find it in the Start menu.

**Mac** (macOS 13 or later, Apple silicon or Intel)

1. Open `Tune-Matcher-macOS.dmg` and drag Tune Matcher into Applications.
2. Open Tune Matcher from Applications. macOS blocks it: close the message without moving the app to the Trash.
3. Go to **System Settings → Privacy & Security**, scroll down and click **Open Anyway** next to Tune Matcher, then confirm.

You only need to do this the first time you open each version.

## First steps

The first scan of a large library can take a few minutes; later ones only read new or changed files.

Tracks with no BPM or key in their tags appear in the library but are never suggested. Analyse them in Serato first.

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

You need [Node.js](https://nodejs.org) 22.12 or later.

```sh
git clone https://github.com/reez89/tune-matcher.git
cd tune-matcher
npm install
npm run preview    # build and open the app
npm run dev        # app with hot reload
npm test           # tests (Vitest)
npm run typecheck
npm run build
```

On macOS, `./start.sh` installs the dependencies, builds and opens the app in one go.

Set `TM_DEBUG=1` to print renderer warnings and errors in the terminal.

| Folder | Contents |
|---|---|
| `src/shared` | Key and tempo matching and translations, with no dependency on Electron |
| `src/main` | Library, scanning, crate export |
| `src/renderer` | React interface |

### Installers and releases

`npm run build:win` (on Windows) and `npm run build:mac` (on a Mac) create the installer in `dist`.

To publish a version, update `version` in `package.json` with `npm version <number> --no-git-tag-version`, merge it into `main`, then push a matching tag such as `v0.2.0`. GitHub builds both installers, checks that they open and puts them in a draft release, to be tried and published by hand.

### Contributing

To add a language, copy `src/shared/i18n/en.ts`, translate it and register it in `src/shared/i18n/index.ts`. `npm run typecheck` reports missing entries. Corrections from native speakers are welcome.

[GLOSSARY.md](GLOSSARY.md) explains the project's terms (in Italian). Some tests rely on macOS paths and permissions, so a few fail on Windows.

Bug reports and pull requests are welcome, in English or Italian.

## License

[MIT](LICENSE). Tune Matcher is an independent project, not affiliated with or endorsed by Serato or Apple. Serato and Apple Music are trademarks of their respective owners.
