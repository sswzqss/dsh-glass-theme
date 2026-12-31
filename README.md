# DSH Glass Theme

[English](README.md) | [中文](README.zh.md)

**A standalone, drop-in glassmorphism theme for DeepSeek Harness 0.4**, faithfully
ported from **Aqua / [DSH-Transparent-UI-Plugin](https://github.com/WYH66666666/DSH-Transparent-UI-Plugin)
v1.3.0** by [WYH66666666](https://github.com/WYH66666666).

The header, sidebar, composer, stats line, trajectory view, and settings panel
all become panes of frosted glass over a living fluid field or your own image /
video wallpaper. Switch it off and the stock DSH interface returns. DSH itself
is never modified.

## Preview

The screenshots below are the original upstream v1.3.0 previews. Every upstream
stylesheet declaration and value is preserved; the only addition is one DSH
0.4 layout compatibility rule (see [Fidelity](#fidelity-to-upstream)).

| Light — Mica | Dark — Mica |
| --- | --- |
| ![Light Mica theme](docs/screenshots/upstream/upstream-light.png) | ![Dark Mica theme](docs/screenshots/upstream/upstream-dark.png) |

| Light composer | Dark composer |
| --- | --- |
| ![Light composer](docs/screenshots/upstream/upstream-input-light.png) | ![Dark composer](docs/screenshots/upstream/upstream-input-dark.png) |

Live check in **DSH 0.4.0-rc.2** (this standalone build, light Mica mode):

![DSH 0.4 glass composer](docs/screenshots/dsh-0.4-input-light.png)

## Features

- **Mica mode** — floating glass cards for the sidebar, header, composer, stats
  line, and trajectory view, with adjustable glass blur and frost.
- **Compatibility mode** — keeps the native layout and swaps only the material
  to generic glass, so other plugins' panels become glassy too.
- **Free backdrop** — animated fluid field (hue and color depth adjustable) or
  your own wallpaper image / looping video (cover-cropped, responsive, with its
  own blur, frost, and brightness controls).
- **Adaptive background brightness** — dark mode darkens from 0 to 50; light
  mode brightens from 50 to 100; 50 leaves the backdrop unchanged.
- **Particle whale** — the 2D particle whale from deepseek.com/harness, centered
  in the chat area, white in dark mode and gray in light mode.
- **Ambient life** — fish, bubbles, plankton, interactive dot mesh, cursor glow,
  and 3D hover tilt, each individually toggleable.
- **Harness badge** — in dark mode the sidebar wordmark uses the glossy 135°
  gradient-ring "Harness" pill; light mode keeps the native wordmark.
- **Edge fades** — 5 px gradient blur bands pinned to the top and bottom.
- **Glass settings** — the DSH settings dialog is glassified as well.
- **One master switch** — turning the theme off restores the native interface
  and removes every injected style with the plugin.

## Compatibility

| | |
| --- | --- |
| Theme version | `1.3.0` (upstream v1.3.0 visual parity) |
| DeepSeek Harness | `>=0.4.0-rc.2 <0.5.0` |
| Verified runtime | DSH `0.4.0-rc.2` Desktop, Windows, built-in Chromium |
| Build runtime | Node.js `>=20` (only needed to rebuild) |
| License | `AGPL-3.0-only` |

DSH 0.1/0.3 cannot load this package: it uses the DSH 0.4 client-store import,
the 0.4 `plugins.bundle.config` slot, and size-agnostic icon primitives.
macOS/Linux and non-Chromium browsers were not exercised in this release.

## Installation

### Option A — local directory (recommended)

`lib/` is already built and committed, so no build step or npm install is
required to use the theme.

1. Clone this repository:

   ```sh
   git clone https://github.com/sswzqss/dsh-glass-theme.git
   ```

2. In DeepSeek Harness open **Plugins → Add plugin** and select the
   `dsh-glass-theme` directory. Enable the `dsh-glass-theme` bundle if your
   profile does not enable new bundles automatically.
3. Reload the Web UI / restart the DSH window. The theme is **on by default**.

> DSH's plugin manager accepts a local package directory as a bundle. Do not
> copy files into DSH's application directory — the package is a profile
> plugin layer and can be installed, disabled, and removed cleanly.

### Option B — build first

Only needed if you change the source or want to regenerate `lib/`:

```sh
npm install
npm run build
npm run verify
```

Then install the cloned directory with **Plugins → Add plugin** as above.

## Usage

After installation, open **Plugins → dsh-glass-theme → Glass theme**. That
card contains the master **On / Off** switch and looks like the other DSH
plugin cards.

Every other control sits in **Settings → General → Appearance**, directly below
the native appearance controls:

| Control | Default | Behavior |
| --- | --- | --- |
| Mode | Mica | **Mica** (floating cards) or **Compatibility** (stock layout, generic glass) |
| Glass blur | `20 px` | Backdrop blur radius for glass panes |
| Frost | `7%` | Frosted veil strength |
| Hue | `320°` | Fluid / glow hue, continuous 0–360° |
| Color depth | `25` | Fluid saturation / depth, 0–100 |
| Background brightness | `50` | Dark mode 0–50 darkens; light mode 50–100 brightens |
| Backdrop | Fluid | **Fluid** or **Wallpaper** |
| Wallpaper | — | Choose image or video, delete; separate image blur / frost and video blur / brightness |
| Particle whale | On | Centerpiece particle whale in the chat area |
| Fish | On | Ambient fish, bubbles, plankton |
| Interactive mesh | On | Dot mesh that repels from the pointer |
| Cursor glow | On | Hue-matched glow beneath the glass |
| Hover tilt | On | 3D press-down on hover for glass panes |

When the master switch is off, the whole theme control block under Appearance
is hidden and the native UI is restored. Turning it back on restores the
controls.

Video wallpapers use the browser's File System Access permission to remember
the selected file; if a video does not auto-play after a reload, click
**Choose video** once to restore access. Browsers without File System Access
fall back to in-browser storage.

## Fidelity to upstream

This project is not a lookalike or a re-theme. It uses upstream v1.3.0's own
source files, CSS, shaders, fonts, particles, and interaction code.

- **19 of 26 upstream source files are byte-for-byte identical.**
- **7 files were changed only for DSH 0.4 APIs and package identity.**
- **1 file was added** (`src/client/icons.tsx`, the 16 px check-icon wrapper).
- **The only CSS change** is one rule making DSH 0.4's opaque chat center
  column transparent so the fluid / wallpaper behind it is visible.
- No blur, opacity, frost, color, radius, shadow, timing, font, particle, or
  animation parameter was modified.
- The upstream `LICENSE`, copyright, and full v1.3.0 changelog are retained.

The complete file-by-file audit, exact diffs, and the live verification record
are in [docs/REPLICATION.md](docs/REPLICATION.md).

## Verification

```sh
npm run verify
```

The offline check validates the package manifest and Cordis patch, the
`__ModuleLoader__` envelope, the allowed external modules, both settings slots,
the upstream CSS tokens and exact glass-card mix values, and executes the
compiled client in a fake module loader to confirm four stylesheets are
injected and the upstream icon export is never referenced.

Live verification in DSH 0.4.0-rc.2 covered the master card, all controls in
the Appearance block, light and dark Mica, dark Compatibility mode, the
transparent chat column, and restoration to the original light Mica state.
Details and limits are recorded in [docs/REPLICATION.md](docs/REPLICATION.md).

## Project layout

```text
dsh-glass-theme/
├─ src/                 upstream v1.3.0 theme source + DSH 0.4 shims
├─ lib/                 prebuilt runtime: client.js, index.js, invariant.js
├─ scripts/build.mjs    standalone esbuild + PostCSS build
├─ scripts/verify.mjs   offline contract and regression checks
├─ docs/                replication audit and screenshots
├─ cordis.patch.yml     DSH bundle patch registering ui-glass-theme
├─ package.json
├─ CHANGELOG.md         upstream changelog + port note
├─ LICENSE              upstream AGPL-3.0 text, verbatim
└─ NOTICE               attribution and modification record
```

## License and attribution

Released under the **GNU Affero General Public License v3.0**. See
[LICENSE](LICENSE) and [NOTICE](NOTICE).

Original theme and implementation: **WYH66666666 (John Wu)** and contributors,
<https://github.com/WYH66666666/DSH-Transparent-UI-Plugin>, v1.3.0, commit
`d94431a95bd147c11ef3fe95fa1915d1e96b028b`.

This standalone edition: independent repackaging, DSH 0.4 compatibility, and
distribution. The upstream `package.json` declared MIT while the upstream root
`LICENSE` is AGPL-3.0; this edition follows the repository root license
AGPL-3.0-only. See [NOTICE](NOTICE) for the full record.
