English | [日本語](README.ja.md)

<h1 align="center">
  <img src="extension/icons/standby-128.png" width="84" alt=""><br>
  Tab Duck
</h1>

<p align="center"><strong>Automatic audio ducking for any browser tab.</strong></p>

<p align="center">
  <a href="https://github.com/nagisasaka/tab-duck/actions/workflows/tests.yml"><img alt="Tests" src="https://github.com/nagisasaka/tab-duck/actions/workflows/tests.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/nagisasaka/tab-duck/releases/latest"><img alt="Release" src="https://img.shields.io/github/v/release/nagisasaka/tab-duck?label=release&amp;color=087b53"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-087b53"></a>
  <a href="extension/manifest.json"><img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-52665e"></a>
</p>

Tab Duck turns down the Chrome tabs you choose whenever a tab outside your selection plays audio. Once all other tabs are quiet, the selected tabs fade back to their original volume.

<p align="center">🔊 Sound on · 24 seconds</p>

https://github.com/user-attachments/assets/31c32ba5-5313-4888-a3b7-17a2e0200d2f

## Install

**[Add to Chrome — free](https://chromewebstore.google.com/detail/tab-duck/nncdlnbddjobnmghgliofojihcefnlgl)**

Requires desktop Chrome 116 or later.

### Install manually

1. Download `tab-duck-*.zip` from [Releases](https://github.com/nagisasaka/tab-duck/releases/latest) and unzip it into a folder you’ll keep.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.

## How it works

Pin Tab Duck to the toolbar from the puzzle-piece menu. Open a tab you want to turn down, click the duck and choose one or both options.

<p align="center">
  <picture>
    <source media="(max-width: 540px)" srcset="docs/popup.png">
    <img src="docs/controls.png" width="792" alt="Tab Duck popup controls with a saved radio site playing at 10% of its usual volume">
  </picture>
</p>

- **Duck this tab** covers all audio in the tab, even as you navigate. The selection lasts until you close the tab or restart Chrome.
- **Always duck this site** asks for site access, then works automatically with compatible players, even after a restart. The scheme, host and port must match.

You can select multiple tabs and sites across windows in the same Chrome profile. Muted tabs and selected tabs never trigger ducking. Selecting a tab both ways lowers its volume only once.

**Ducked volume** sets the reduced level (10% of the original volume, −20 dB). **Attack** sets how long it takes to fade down (400 ms) and **Release** how long it takes to fade back up (750 ms).

Changes save immediately. Use **×** to remove a tab or site, or the top switch to pause ducking without clearing your selections.

<img src="extension/icons/standby-24.png" width="20" alt=""> Standby · <img src="extension/icons/ducking-24.png" width="20" alt=""> Ducking · <img src="extension/icons/disabled-24.png" width="20" alt=""> Disabled

## Limits and privacy

Automatic mode works with accessible audio and video elements on the main page. Embedded, protected or custom players may be skipped. If a player falls silent after changing sources, remove the site, reload the page and use **Duck this tab**. Chrome may take a moment to report silence.

Audio stays in Chrome. Tab Duck never records it, contacts external servers or changes the player’s own volume. [Privacy policy](PRIVACY.md)

## Build and test

You can load `extension/` directly in Chrome. Run these commands from the repository root without installing extra packages.

- `python3 scripts/build.py` (Python 3.10+) creates an unpacked extension and a release ZIP in `dist/`.
- `npm test` (Node.js 24) runs the unit tests for tab selection, audio triggers, settings and fades.

[MIT](LICENSE) · Inspired by [Music Duck](https://github.com/negentropi/music-duck) by Felix C. Order.
