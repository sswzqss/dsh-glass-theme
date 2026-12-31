# DSH Glass Theme

[English](README.md) | [中文](README.zh.md)

A standalone glassmorphism theme for **DeepSeek Harness 0.4**, with a glass
baseline faithfully reproduced from **Aqua /
[DSH-Transparent-UI-Plugin](https://github.com/WYH66666666/DSH-Transparent-UI-Plugin)
v1.3.0** by [WYH66666666](https://github.com/WYH66666666). This repository is an
independent DSH 0.4 adaptation and improved edition that adds an appearance
workbench, wallpapers, scenes, performance controls and backup tools.

The header, sidebar, composer, stats line, trajectory view and settings dialog are
turned into frosted glass panes over a living fluid field or your own image / video
wallpaper. Switch the theme off and the native DSH interface returns. DSH itself is
never modified.

## Preview

The four upstream previews below show the **Aqua v1.3.0** baseline, which the
default **Original Mica** preset preserves.

| Light — Mica | Dark — Mica |
| --- | --- |
| ![Light Mica theme](docs/screenshots/upstream/upstream-light.png) | ![Dark Mica theme](docs/screenshots/upstream/upstream-dark.png) |

| Light composer | Dark composer |
| --- | --- |
| ![Light composer](docs/screenshots/upstream/upstream-input-light.png) | ![Dark composer](docs/screenshots/upstream/upstream-input-dark.png) |

This standalone edition running in DSH 0.4.0-rc.2:

![DSH 0.4 glass composer](docs/screenshots/dsh-0.4-input-light.png)

The 1.4.0 appearance workbench and scene controls:

| Appearance workbench | Scenes and automation |
| --- | --- |
| ![Appearance workbench](docs/screenshots/dsh-1.4-workbench.png) | ![Scenes and automation](docs/screenshots/dsh-1.4-scenes.png) |

## Features

### Glass and motion baseline

- **Mica mode** — floating glass cards for the sidebar, header, composer, stats line
  and trajectory view, with adjustable blur and frost.
- **Compatibility mode** — keeps the native layout and applies generic glass, so
  other plugins' panels become glassy too.
- **Particle whale** — the 2D particle whale from deepseek.com/harness, centered in
  the chat area.
- **Ambient life** — fish, bubbles, plankton, interactive dot mesh, hue-matched
  cursor glow and 3D hover tilt, each independently switchable.
- **Polished details** — the gradient-ring "Harness" sidebar badge in dark mode,
  edge-fade blur bands, and a glassified settings dialog.
- **One master switch** — disabling the theme restores the native interface and
  removes all injected styles.

### Appearance workbench

- **Four tabs** — Appearance, Wallpapers & media, Scenes & automation, and More &
  diagnostics. Changes apply immediately, with Undo and Reset in the workbench
  header.
- **Fluid and glass controls** — blur, frost, saturation, hue, color depth, fluid
  splatter, vignette and background brightness.
- **Separate light / dark appearance** — each scheme can keep its own wallpaper,
  fluid, glass and accent settings.
- **Accent colors** — Sea blue, Cyan, Violet, Rose, Amber, Pine green or a custom
  hue, applied to controls and highlights without altering the glass baseline.
- **Readability** — Off / Normal / Strong text backing over wallpaper and video
  scenes.
- **Scene presets** — Original Mica, Minimal Lite, Deep Sea and High Contrast
  switch material, backdrop, effects and readability together.
- **Focus mode** — pauses ambient effects and strengthens readability. Toggle it in
  Scenes & automation or press `Alt+Shift+F`.

### Wallpapers, media and backup

- **Wallpaper library** — drag or choose images and videos; import quality can be
  Compact, High or Original. Set, switch or delete wallpapers from the library.
- **Local-only storage** — media stays in this browser's IndexedDB and is never
  uploaded. If storage rejects a save, the preview and source file are kept and a
  **Retry with Compact quality** action is offered.
- **Composition controls** — Cover / Contain plus focal X / Y (0–100%) apply to
  both images and videos, with separate blur, frost or brightness controls.
- **Video fallback** — videos are dimmed for legibility. After a reload, permission
  can be renewed with **Authorize video**; unsupported browsers fall back to
  in-browser storage or to the fluid background with an explanation.
- **Slideshow** — rotate through the library with an interval, shuffle and Next.
  Library items are never deleted by the slideshow.
- **Backup and restore** — export settings, optionally bundled with wallpapers;
  imports are validated before applying and can be undone.

### Performance and reliability

- **Three performance tiers** — Original, Balanced and Saver, with the effective
  tier and reason shown in diagnostics.
- **Automatic adaptation** — pauses motion when the page is hidden or reduced motion
  is preferred; blur, battery and sustained low-frame-rate conditions fall back to a
  lighter policy and recover after re-probing. Narrow or high-DPI viewports also lower
  the shader resolution.
- **Graceful degradation** — when WebGL is unavailable, the fluid falls back to a
  static gradient; missing media, expired permissions or unplayable video fall back
  to the fluid background with a clear message.

## Compatibility

| | |
| --- | --- |
| Theme version | `1.4.0` |
| DeepSeek Harness | `>=0.4.0-rc.2 <0.5.0` |
| Verified runtime | DSH `0.4.0-rc.2` Desktop, Windows, built-in Chromium |
| Build runtime | Node.js `>=20` (only needed when rebuilding) |
| License | `AGPL-3.0-only` |

Other operating systems and browsers have not yet been verified.

## Installation

### Option A — use the prebuilt package (recommended)

`lib/` is already built and committed, so no build step or `npm install` is needed.

1. Clone this repository:

   ```sh
   git clone https://github.com/sswzqss/dsh-glass-theme.git
   ```

2. In DeepSeek Harness open **Plugins → Add plugin** and select the
   `dsh-glass-theme` directory. Enable the `dsh-glass-theme` bundle if your profile
   does not enable new bundles automatically.
3. Reload the Web UI or restart the DSH window. The theme is **on by default**.

> The plugin is installed as a profile plugin layer. Do not copy its files into the
> DSH application directory.

### Option B — build from source

Only needed when changing the source or regenerating `lib/`:

```sh
npm ci
npm run check
```

Then install the directory with **Plugins → Add plugin** as above.

## Usage

Open **Plugins → dsh-glass-theme → Glass theme** for the master **On / Off** switch.
All other controls are under **Settings → General → Appearance**, in the **Glass
theme workbench**.

### Appearance tab

| Control | Default | Behavior |
| --- | --- | --- |
| Mode | Mica | **Mica** (floating cards) or **Compatibility** (native layout, generic glass) |
| Glass blur | `20 px` | Backdrop blur radius for glass panes |
| Frost | `7%` | Frosted veil strength |
| Saturation | `100` | Backdrop saturation, 0–200 |
| Hue | `320°` | Fluid and glow hue, continuous 0–360° |
| Color depth | `25` | Fluid color depth, 0–100 |
| Fluid splatter | `0` | Extra ink-like splashes in the fluid shader, 0–100 |
| Vignette | `0` | Edge darkening over the backdrop, 0–100 |
| Background brightness | `50` | Dark mode 0–50 darkens; light mode 50–100 brightens |
| Separate light and dark appearance | Off | Saves independent appearance for each scheme |
| Accent | Sea blue | Sea blue / Cyan / Violet / Rose / Amber / Pine green / custom hue |
| Readability | Off | Off / Normal / Strong text backing over wallpapers and video |

### Other tabs

- **Wallpapers & media** — choose Fluid or Wallpaper, build a local media library,
  adjust the current wallpaper, or authorize video playback again after a reload.
- **Scenes & automation** — pick a scene preset, toggle Focus mode, and configure the
  wallpaper slideshow.
- **More & diagnostics** — export settings, export with wallpapers, import settings,
  inspect the performance tier and current reason, toggle decorative effects, and
  view library information and local privacy notes.

When the master switch is off, the theme toolbar under Appearance is hidden and the
native UI is restored.

## Development

```sh
npm ci
npm run check
```

`npm run check` runs, in order:

1. `npm run typecheck` — strict TypeScript check;
2. `npm run build` — rebuilds the `lib/` runtime;
3. `npm run verify` — validates the package manifest, Cordis patch, module-loader
   envelope, allowed externals, settings slots, theme tokens and the compiled client
   exports;
4. `npm test` — 7 offline unit tests covering config normalization and migration,
   presets, import / export envelopes, accent derivation and active-scheme selection.

The same check runs in GitHub Actions on every push and pull request.

## Origin, improvements and license

This repository is an **independent improved edition** of Aqua /
[DSH-Transparent-UI-Plugin](https://github.com/WYH66666666/DSH-Transparent-UI-Plugin)
v1.3.0, and is not the upstream original.

- **Original theme and implementation** — WYH66666666 (John Wu) and contributors:
  the Aqua glass baseline, fluid shader, particle whale, ambient life, hover
  interactions, settings styling, fonts and the four upstream preview images.
- **DSH 0.4 adaptation and 1.4.0 improvements** — sswzqss and this repository: the
  standalone package, DSH 0.4 compatibility, appearance workbench, wallpaper library,
  scene presets, focus and performance controls, backup, tests and CI. The default
  **Original Mica** preset retains the upstream glass parameters.
- **License** — released under **AGPL-3.0-only**. The upstream `LICENSE`, copyright,
  attribution and changelog are retained. See [LICENSE](LICENSE), [NOTICE](NOTICE) and
  [CHANGELOG.md](CHANGELOG.md).
