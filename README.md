# DSH Glass Theme

[English](README.md) | [中文](README.zh.md)

**A standalone glassmorphism theme for DeepSeek Harness 0.4**, with its visual
baseline faithfully ported from **Aqua /
[DSH-Transparent-UI-Plugin](https://github.com/WYH66666666/DSH-Transparent-UI-Plugin)
v1.3.0** by [WYH66666666](https://github.com/WYH66666666). Version 1.4.0 adds optional
scene, wallpaper-library, performance, accessibility and backup controls on top.

The header, sidebar, composer, stats line, trajectory view and settings panel all
become panes of frosted glass over a living fluid field or your own image / video
wallpaper. Switch it off and the stock DSH interface returns. DSH itself is never
modified.

## Preview

The four main screenshots are the original upstream v1.3.0 previews and the visual
reference for the default **Original Mica** preset. The 1.4.0 extensions keep the
upstream default blur, opacity, shadow, radius and timing values; every added control
is optional. See [Relationship to upstream](#relationship-to-upstream).

| Light — Mica | Dark — Mica |
| --- | --- |
| ![Light Mica theme](docs/screenshots/upstream/upstream-light.png) | ![Dark Mica theme](docs/screenshots/upstream/upstream-dark.png) |

| Light composer | Dark composer |
| --- | --- |
| ![Light composer](docs/screenshots/upstream/upstream-input-light.png) | ![Dark composer](docs/screenshots/upstream/upstream-input-dark.png) |

Live check in **DSH 0.4.0-rc.2** (this standalone build, light Mica mode):

![DSH 0.4 glass composer](docs/screenshots/dsh-0.4-input-light.png)

1.4.0 appearance workbench and scene preset controls, captured in the same desktop
runtime during the release check:

| Appearance workbench | Scenes and automation |
| --- | --- |
| ![1.4.0 appearance workbench](docs/screenshots/dsh-1.4-workbench.png) | ![1.4.0 scenes and automation](docs/screenshots/dsh-1.4-scenes.png) |

## Features

### Glass and upstream visual baseline

- **Mica mode** — floating glass cards for the sidebar, header, composer, stats
  line and trajectory view, with adjustable glass blur and frost.
- **Compatibility mode** — keeps the native layout and swaps only the material to
  generic glass, so other plugins' panels become glassy too.
- **Particle whale** — the 2D particle whale from deepseek.com/harness, centered in
  the chat area, white in dark mode and gray in light mode.
- **Ambient life** — fish, bubbles, plankton, interactive dot mesh, hue-matched
  cursor glow and 3D hover tilt, each individually toggleable.
- **Harness badge** — in dark mode the sidebar wordmark uses the glossy 135°
  gradient-ring "Harness" pill; light mode keeps the native wordmark.
- **Edge fades** — 5 px gradient blur bands pinned to the top and bottom.
- **Glass settings** — the DSH settings dialog is glassified as well.
- **One master switch** — turning the theme off restores the native interface and
  removes every injected style with the plugin.

### 1.4.0 appearance workbench

- **Four settings tabs** — Appearance, Wallpapers & media, Scenes & automation,
  and More & diagnostics. Changes apply immediately; Undo and Reset sit in the
  workbench header.
- **Finer fluid and image controls** — Saturation, Fluid splatter and Vignette sit
  beside the original hue / color depth and background brightness. They are 1.4.0
  additions whose defaults preserve the original look.
- **Wallpaper library** — drag or choose images and videos; import quality can be
  Compact, High or Original. Switch or delete a scheme's wallpaper from the library.
  Images and videos have their own blur, frost, or brightness controls. When browser
  storage rejects a save, a Compact-quality retry is offered.
- **Fill mode and focal point** — Cover / Contain plus focal X / Y (0–100%) apply to
  both images and videos.
- **Independent light / dark appearance** — with **Separate light and dark
  appearance** enabled, each scheme keeps its own wallpaper, fluid, glass and accent
  settings; when off, both schemes share the current appearance.
- **Accent colors** — Sea blue, Cyan, Violet, Rose, Amber, Pine green, or a custom
  hue. Accent tokens affect interactive controls and highlights without changing the
  upstream glass baseline.
- **Scene presets** — Original Mica, Minimal Lite, Deep Sea and High Contrast switch
  material, backdrop, effects and readability together.
- **Focus mode** — pauses the whale, fish, mesh and cursor glow and forces strong
  readability. Toggle in Scenes & automation or press `Alt+Shift+F`.
- **Readability** — Off / Normal / Strong controls the opacity of text backing over
  wallpaper and video scenes.
- **Wallpaper slideshow** — rotates the library with an interval, shuffle option and
  Next button. Only the active scheme's wallpaper reference changes; library items
  are never deleted.
- **Config backup** — export settings, optionally bundled with local wallpapers;
  validate imports before applying them, with undo for imports and preset changes.

### 1.4.0 performance and reliability

- **Three performance tiers** — Original, Balanced and Saver; the UI reports the
  effective tier and why it was chosen.
- **Automatic adaptation** — pauses motion when the page is hidden or reduced motion
  is requested; blur, battery and sustained low-frame-rate conditions fall back to a
  lighter policy and recover after re-probing. Narrow or high-DPI viewports also lower
  the shader resolution to reduce compositing work.
- **Storage fallback** — if IndexedDB rejects a wallpaper save, the preview and source
  file are retained and **Retry with Compact quality** is offered.
- **Offline regression** — seven unit tests cover config normalization and migration,
  presets, export / import envelopes, accent derivation and active-scheme selection.
  `npm run check` runs typecheck, build, contract verification and tests in one command.
- **Graceful degradation** — if WebGL is unavailable the fluid falls back to a static
  gradient; videos that cannot play, missing media and expired permissions fall back
  to fluid with an explanation.

## Compatibility

| | |
| --- | --- |
| Theme version | `1.4.0` (upstream v1.3.0 visual baseline plus optional extensions) |
| DeepSeek Harness | `>=0.4.0-rc.2 <0.5.0` |
| Verified runtime | DSH `0.4.0-rc.2` Desktop, Windows, built-in Chromium |
| Build runtime | Node.js `>=20` (only needed to rebuild) |
| License | `AGPL-3.0-only` |

DSH 0.1/0.3 cannot load this package: it uses the DSH 0.4 client-store import, the
0.4 `plugins.bundle.config` slot, and size-agnostic icon primitives. macOS/Linux and
non-Chromium browsers were not exercised in this release.

## Installation

### Option A — local directory (recommended)

`lib/` is already built and committed, so no build step or npm install is required
to use the theme.

1. Clone this repository:

   ```sh
   git clone https://github.com/sswzqss/dsh-glass-theme.git
   ```

2. In DeepSeek Harness open **Plugins → Add plugin** and select the
   `dsh-glass-theme` directory. Enable the `dsh-glass-theme` bundle if your profile
   does not enable new bundles automatically.
3. Reload the Web UI / restart the DSH window. The theme is **on by default**.

> DSH's plugin manager accepts a local package directory as a bundle. Do not copy
> files into DSH's application directory — the package is a profile plugin layer and
> can be installed, disabled, and removed cleanly.

### Option B — build first

Only needed if you change the source or want to regenerate `lib/`:

```sh
npm install
npm run check
```

`check` runs TypeScript typecheck, build, offline verification and unit tests. Then
install the directory with **Plugins → Add plugin** as above.

## Usage

After installation, open **Plugins → dsh-glass-theme → Glass theme**. That card
contains the master **On / Off** switch and looks like the other DSH plugin cards.

Every other control sits in **Settings → General → Appearance**, directly below the
native appearance controls, in the **Glass theme workbench**.

### Appearance tab

| Control | Default | Behavior |
| --- | --- | --- |
| Mode | Mica | **Mica** (floating cards) or **Compatibility** (stock layout, generic glass) |
| Glass blur | `20 px` | Backdrop blur radius for glass panes |
| Frost | `7%` | Frosted veil strength |
| Saturation | `100` | Backdrop saturation, 0–200 |
| Hue | `320°` | Fluid / glow hue, continuous 0–360° |
| Color depth | `25` | Fluid color depth, 0–100 |
| Fluid splatter | `0` | Extra ink-like splashes rendered in the fluid shader, 0–100 |
| Vignette | `0` | Edge darkening over the backdrop, 0–100 |
| Background brightness | `50` | Dark mode 0–50 darkens; light mode 50–100 brightens |
| Separate light and dark appearance | Off | Saves independent appearance for each scheme |
| Accent | Sea blue | Sea blue / cyan / violet / rose / amber / pine green / custom hue |
| Readability | Off | Off / Normal / Strong text backing over wallpapers and video |

### Wallpapers & media tab

- **Backdrop** — Fluid or Wallpaper; choosing a wallpaper applies it to the currently
  edited scheme and adds it to the library.
- **Wallpaper library** — drop or choose an image / video, pick import quality
  (Compact / High / Original), then set it as wallpaper or delete it. Media stays in
  this browser's IndexedDB and is never uploaded.
- **Current wallpaper adjustments** — fill mode (Cover / Contain), focal X / Y
  (0–100%), image blur / frost or video blur / brightness.
- **Video** — videos are dimmed for legibility. Click **Authorize video** if playback
  needs permission again after a reload. Browsers without File System Access fall
  back to in-browser storage.
- A failed save keeps the preview and offers **Retry with Compact quality**.

### Scenes & automation tab

- **Scene presets** — Original Mica, Minimal Lite, Deep Sea, High Contrast.
- **Focus mode** — pauses ambient effects and boosts readability (`Alt+Shift+F`).
- **Wallpaper slideshow** — auto-rotate, interval, shuffle, Next and available media
  count.
- **Performance tier** — Original / Balanced / Saver, with effective tier and reason.
  Blur, low battery, low FPS, a hidden page and reduced-motion preferences are handled
  automatically.

### More & diagnostics tab

Export settings, export with wallpapers, import settings, and view performance state,
library information and local-only privacy notes. Imports are validated and undoable.

When the master switch is off, the whole theme control block under Appearance is
hidden and the native UI is restored. Turning it back on restores the controls.

## Relationship to upstream

This project takes [DSH-Transparent-UI-Plugin](https://github.com/WYH66666666/DSH-Transparent-UI-Plugin)
v1.3.0 as its **visual and interaction baseline**; it is not a redesigned lookalike:

- The 1.3.0 baseline audit recorded 19 of 26 upstream source files byte-for-byte
  identical, 7 changed for DSH 0.4 APIs and package identity, and one added
  `src/client/icons.tsx` check-icon shim. The upstream stylesheet gained one DSH 0.4
  rule making the chat center column transparent so the fluid / wallpaper is visible.
- **1.4.0 extends that baseline with optional capabilities**: a theme model, settings
  store, performance tiers, media helpers, workbench UI and tests. The upstream
  source therefore no longer has the 1.3.0 baseline's "only one CSS change" or
  "19 byte-identical files" status. See [docs/REPLICATION.md](docs/REPLICATION.md)
  for the historical 1.3.0 audit and the current 1.4.0 delta.
- Under the default **Original Mica** configuration, upstream blur, opacity, shadow,
  radius and motion values are retained. The 1.4.0 library, performance, dual-theme,
  scene and backup features are optional or keep the original values by default.
- The upstream `LICENSE`, copyright and full v1.3.0 changelog are retained.

## Verification

```sh
npm run check
```

`check` runs:

1. `npm run typecheck` — strict TypeScript check;
2. `npm run build` — builds the `lib/` runtime;
3. `npm run verify` — checks the manifest and Cordis patch, the `__ModuleLoader__`
   envelope, allowed external modules, both settings slots, upstream CSS tokens and
   exact glass blend values, then runs the compiled client in a fake module loader
   to confirm injected styles, slots and compatibility exports;
4. `npm test` — seven unit tests for config normalization and migration, presets,
   export / import envelopes, accent derivation and active-scheme selection.

On the development machine all four passed under Node.js `26.14.0`. DSH `0.4.0-rc.2`
on Windows was checked live for the four settings tabs, Chinese / English copy, the
wallpaper-library entry points, scene and performance controls, and light Mica /
Compatibility switching.

## Project layout

```text
dsh-glass-theme/
├─ src/                 upstream v1.3.0 source + DSH 0.4 shims + 1.4.0 extensions
│  ├─ client/
│  │  ├─ theme-schema.ts      config model, defaults, migration, presets, accents
│  │  ├─ settings-store.ts    settings state, undo stack, import / export
│  │  ├─ aqua-layer.ts        backdrop, library, slideshow, performance, events
│  │  ├─ media-utils.ts       media type, dimensions and image compaction helpers
│  │  ├─ AquaAppearanceRow.tsx  four-tab appearance workbench
│  │  ├─ aqua.module.css      upstream theme CSS + extension rules
│  │  └─ …                    shaders, particles, interactions, icons and fonts
├─ lib/                 prebuilt runtime: client.js, index.js, invariant.js
├─ scripts/             build.mjs, verify.mjs, test.mjs
├─ .github/workflows/   CI workflow
├─ docs/                replication audit, version notes and screenshots
├─ cordis.patch.yml     DSH bundle patch registering ui-glass-theme
├─ package.json
├─ CHANGELOG.md         upstream changelog + 1.3.0 port and 1.4.0 notes
├─ LICENSE              upstream AGPL-3.0 text, verbatim
└─ NOTICE               attribution and modification record
```

## License and attribution

Released under the **GNU Affero General Public License v3.0**. See
[LICENSE](LICENSE) and [NOTICE](NOTICE).

Original theme and implementation: **WYH66666666 (John Wu)** and contributors,
<https://github.com/WYH66666666/DSH-Transparent-UI-Plugin>, v1.3.0, commit
`d94431a95bd147c11ef3fe95fa1915d1e96b028b`.

This standalone edition: independent repackaging, DSH 0.4 compatibility, distribution
and 1.4.0 personalization extensions. The upstream `package.json` declared MIT while
the upstream root `LICENSE` is AGPL-3.0; this edition follows the repository root
license AGPL-3.0-only. See [NOTICE](NOTICE) and [docs/REPLICATION.md](docs/REPLICATION.md)
for the full record.
