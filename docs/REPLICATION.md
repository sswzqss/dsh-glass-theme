# 1:1 replication record

This document records how `dsh-glass-theme` was reproduced from
`WYH66666666/DSH-Transparent-UI-Plugin` and what was verified on DSH 0.4.

## Baseline

| Item | Value |
| --- | --- |
| Upstream repository | <https://github.com/WYH66666666/DSH-Transparent-UI-Plugin> |
| Branch | `main` |
| Version | `v1.3.0` (upstream `package.json`) |
| Commit | `d94431a95bd147c11ef3fe95fa1915d1e96b028b` |
| Commit date | 2026-08-22 |
| Upstream root license | GNU AGPL v3.0 (661-line `LICENSE`, copied verbatim) |
| Upstream metadata license | `package.json` declared MIT; see [NOTICE](../NOTICE) |

An earlier copy local to the build workspace came from a different, downstream
0.1.1-rc.2 adaptation and was **not** used as the baseline. The authoritative
source was re-downloaded directly from the upstream `main` branch at the commit
above, and every file below was compared against that snapshot.

## Source-level comparison

The comparison covered all files under upstream `src/`. SHA-256 was calculated
for each file and compared with the standalone `src/` tree.

### Unchanged files (19)

These files are byte-for-byte identical to upstream v1.3.0. They carry the
fluid shader, particle whale, ambient fish, interactive mesh, cursor spotlight,
hover-tilt logic, wallpaper store, palette and tone generators, fonts, locale
strings, controls, and all shared CSS Modules.

| File under `src/` | SHA-256 (first 16 hex) | Status |
| --- | --- | --- |
| `client/AquaAppearanceRow.module.css` | `eb478cb15837da02` | identical |
| `client/AquaControls.tsx` | `fb18da0add126065` | identical |
| `client/AquaPluginCard.module.css` | `2249bab733cc2c35` | identical |
| `client/critters.ts` | `b3449016167c1f18` | identical |
| `client/fluid-interactions.ts` | `9369ac67a4f17e1d` | identical |
| `client/fluid-shader.ts` | `3a7cf4e64a1cdfc0` | identical |
| `client/fluid-tones.ts` | `c810e260aca17f9d` | identical |
| `client/fonts.module.css` | `ab9b90074766e992` | identical |
| `client/greetings.ts` | `ead0fe41d1b04cb7` | identical |
| `client/locales.ts` | `c51cae4a77224cf5` | identical |
| `client/mesh.ts` | `f9faa25a04a955c4` | identical |
| `client/seam-stamper.ts` | `b2063467bcfedf90` | identical |
| `client/spot-core.ts` | `2ed170752c320652` | identical |
| `client/spotlight.ts` | `a276d8a6fd7e19d9` | identical |
| `client/wallpaper-store.ts` | `5ab201010ca24d7b` | identical |
| `client/whale.ts` | `f01e204e6ea2c878` | identical |
| `client/wordmark-badge.ts` | `74e0bdbdf8690e54` | identical |
| `css-modules.d.ts` | `d4395f8ef04ea166` | identical |
| `index.ts` | `8b3b4029127cdb1e` | identical |

### Modified files (7)

Every change below is required by DSH 0.4, by renaming the upstream monorepo
package into a standalone package, or by exposing the DSH 0.4 chat column to
the backdrop. No visual parameter was changed.

| File | Change |
| --- | --- |
| `src/invariant.ts` | Package name `@deepseek-ai/dsh-client-ui-aqua` → `dsh-glass-theme`; invariant companion name → `glass-theme-invariant`. |
| `src/client/settings-store.ts` | `defineStore` / `EngineStoreHandle` imported from `@deepseek-ai/dsh-client-store` instead of removed `@deepseek-ai/dsh-client-runtime/client`. |
| `src/client/theme-layer.ts` | `OVERRIDE_SOURCE` → `dsh-glass-theme` (identity used by the DSH theme override stack). |
| `src/client/AquaAppearanceRow.tsx` | Five toggle icons: removed `IconCheckOutline16` → local `CheckIcon16`. |
| `src/client/AquaPluginCard.tsx` | Master-switch card registers as a `plugins.bundle.config` card; wrapper `<li>` → `<div>` (the 0.4 slot is no longer a list); `IconCheckOutline16` → `CheckIcon16`. |
| `src/client/index.ts` | Master switch injected into `plugins.bundle.config` with `key: 'dsh-glass-theme'`; type-only provider import switched from `dsh-client-ui-settings-plugins/client` to `dsh-client-ui-plugin-manager/client`. The General settings slot (`settings.general.item`) is untouched. |
| `src/client/aqua.module.css` | Added one rule (with an explanatory comment): `[data-dsh-aqua] [data-dsh-frame] [class*='centerCol'] { background: transparent; }`. This is the only stylesheet rule added, removed, or edited. |

### Added file (1)

`src/client/icons.tsx`:

```tsx
import { IconCheckOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'

export function CheckIcon16() {
  return <IconCheckOutlineRegular size={16} />
}
```

DSH 0.4 removed the pre-sized `IconCheckOutline16` export. Rendering the
removed export crashed the plugin settings UI and hid the Glass theme card.
The wrapper restores the same 16 px visual check mark.

### Why the center-column rule is needed

In DSH 0.4, the app frame's center column paints an opaque base background.
Upstream 0.1–0.3 did not have that paint, so the transparent frame alone
revealed the fluid scene. Without the extra rule, the sidebar was glassy but
the main chat area showed a flat near-white surface instead of the fluid /
wallpaper backdrop. Making `centerCol` transparent restores the upstream
full-page appearance; it does not alter any glass card itself.

### License handling

The upstream root `LICENSE` is AGPL-3.0. The upstream `package.json` also
contains an MIT `license` field. This standalone repository:

1. copies the root `LICENSE` verbatim (verified by SHA-256 equality);
2. declares `AGPL-3.0-only` in `package.json`;
3. records both upstream facts in [NOTICE](../NOTICE) without removing
   attribution or copyright information;
4. retains the full upstream `CHANGELOG.md` and adds a port note on top.

## Build

The upstream monorepo compiles the package with `tsdown`. The standalone
edition reproduces the runtime contract with esbuild and PostCSS:

- `lib/client.js` is a browser bundle wrapped in DSH's
  `window.__ModuleLoader__.load({ id, factory })` envelope. React, the JSX
  runtime, `@deepseek-ai/dsh-client-store`, and
  `@deepseek-ai/dsh-client-ui-primitives` stay external and resolve from DSH.
- CSS Modules compile to local class maps; all four stylesheets are injected
  as `<style data-plugin="dsh-glass-theme" data-plugin-css="…">` tags.
- `lib/index.js` is the host entry, and `lib/invariant.js` is the package
  invariant companion.

The built files are committed so a fresh clone can be installed directly.

## Automated checks

`npm run verify` (Node 22.14.0 in this environment) succeeds:

```text
Verified dsh-glass-theme@1.3.0
  externals: @deepseek-ai/dsh-client-ui-primitives, react/jsx-runtime, react, @deepseek-ai/dsh-client-store
  injected styles: 4
  settings slots: plugins.bundle.config + settings.general.item
```

It asserts:

- package name, Cordis patch, module-loader id, and `AGPL-3.0-only` agree;
- only the allowed runtime externals are required, and the removed DSH 0.1
  runtime import is absent;
- the removed `settings.plugin.item` slot and
  `dsh-client-ui-settings-plugins` are absent; the 0.4
  `plugins.bundle.config` card and the `settings.general.item` row are present;
- defining upstream CSS tokens and exact glass mix expressions survive
  minification (`calc(42% * var(--dsh-aqua-frost, 1))`,
  `calc(50% * var(--dsh-aqua-frost, 1))`, `rgb(255 255 255)`,
  `rgb(34 38 47)`, `backdrop-filter`, font face, breather/fish keyframes);
- executing the client bundle in a fake module loader registers the plugin,
  runs its `apply` function, and injects exactly four distinct stylesheets;
- `IconCheckOutline16` is never referenced; `IconCheckOutlineRegular` is used.

## Live verification in DSH

Environment: DeepSeek Harness `0.4.0-rc.2` Desktop on Windows, built-in
Chromium renderer.

Passed:

1. **Install and load** — the standalone `dsh-glass-theme` bundle installs as
   a profile plugin layer and loads without a plugin exception.
2. **Master card** — **Plugins → dsh-glass-theme** shows the `玻璃主题` card with
   description and 开启/关闭 toggle.
3. **Settings surface** — **Settings → General → Appearance** shows the full
   upstream control block: mode, glass blur (20 px), frost (7 %), hue (320°),
   color depth (25), background brightness (50), backdrop (fluid), particle
   whale, fish, interactive mesh, cursor glow, hover tilt, and wallpapers.
4. **Light Mica** — the full-page cyan fluid field is visible behind the
   floating glass sidebar, header, composer, and status line; settings is a
   frosted sheet.
5. **Dark Mica** — switches to the dark neutral glass palette and dark fluid;
   the particle whale renders in white.
6. **Dark Compatibility** — keeps the native layout while applying the glass
   material, and hides Mica-only controls.
7. **Restore** — returned to light Mica with fluid backdrop, all switches on;
   user state restored to the initial configuration.
8. **Main column** — after the `centerCol` rule was added, the fluid scene
   fills the main area behind the transcript and cards instead of an opaque
   slab.
9. **Visual tokens** — the live screenshot in
   [screenshots/dsh-0.4-input-light.png](screenshots/dsh-0.4-input-light.png)
   shows the glass composer, placeholder, controls, and status line with the
   upstream layout and palette.

Source-verified but **not individually exercised at runtime** in this pass:
image wallpaper upload/delete, video wallpaper playback and File System Access
reauthorization, the individual fish/mesh/glow/tilt toggles, and long-session
scrolling under the edge fades. Their implementations and parameters are
byte-identical to upstream v1.3.0, so no behavioral difference is expected, but
those interactions remain a good candidate for manual confirmation on the
target device. macOS, Linux, and non-Chromium browsers were not tested.

## Visual comparison summary

| Visual / interaction area | Upstream source | Standalone edition | Result |
| --- | --- | --- | --- |
| Glass palette, blur, frost, borders, shadows, radii | `aqua.module.css` | Same values; one added transparent-column rule | 1:1 |
| Mica and Compatibility modes | `theme-layer.ts`, `aqua.module.css` | Same logic; identity string only | 1:1 |
| Fluid backdrop, hue/depth/brightness | `fluid-shader.ts`, `fluid-tones.ts`, `mesh.ts` | Byte-identical | 1:1 |
| Particles: whale, fish, bubbles | `whale.ts`, `critters.ts` | Byte-identical | 1:1 |
| Spotlight, hover tilt, interactions | `spotlight.ts`, `spot-core.ts`, `fluid-interactions.ts` | Byte-identical | 1:1 |
| Wallpaper image/video store | `wallpaper-store.ts`, `AquaAppearanceRow.tsx` | Store identical; row differs only in icon wrapper | 1:1 |
| Fonts and typography | `fonts.module.css`, `AquaControls.tsx` | Byte-identical | 1:1 |
| Settings UI layout and copy | `AquaAppearanceRow.module.css`, `locales.ts`, JSX | Same structure and copy; DSH 0.4 slots | 1:1 |
| Master plugin card | `AquaPluginCard.tsx` / `.module.css` | Same card CSS; DSH 0.4 slot and wrapper element changed | Same appearance; necessary 0.4 structure |
| Main chat column backdrop | upstream had no opaque column | transparent `centerCol` | 1:1 to upstream visible result |

All 19 unchanged source files and every untouched declaration in the 7
modified files match upstream byte-for-byte. The only intended visual delta is
the restoration of DSH 0.4's opaque main column so the existing backdrop can
show through.
