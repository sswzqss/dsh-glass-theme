# 1:1 replication record and 1.4.0 extension delta

This document records how `dsh-glass-theme` was reproduced from
`WYH66666666/DSH-Transparent-UI-Plugin`, what was verified on DSH 0.4, and how the
current **1.4.0** workbench extends the audited **1.3.0 compatibility baseline**.
The byte-level comparison below is the historical 1.3.0 audit; after 1.4.0 the
four stylesheets, UI components, theme layer and some helpers have intentional
extensions described under [1.4.0 extension delta](#140-extension-delta-current).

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

## Historical 1.3.0 source-level comparison

The 1.3.0 comparison covered all files under upstream `src/`. SHA-256 was
calculated for each file and compared with the standalone 1.3.0 `src/` tree.
These hashes describe the audited baseline, not the current extended files.

### Unchanged files in 1.3.0 baseline (19)

At the 1.3.0 baseline these files were byte-for-byte identical to upstream v1.3.0.
They carried the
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

### Modified files in 1.3.0 baseline (7)

At the 1.3.0 baseline, every change below was required by DSH 0.4, by renaming the upstream monorepo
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

## 1.4.0 extension delta (current)

Version 1.4.0 keeps upstream v1.3.0 as the default visual baseline
(**Original Mica**) and adds an optional personalization layer. The current
`src/` is therefore not byte-identical to upstream; the 1.3.0 hashes above
remain valid as an audit of the compatibility port that 1.4.0 started from.

| Area | Current 1.4.0 implementation |
| --- | --- |
| Theme model and presets | New `src/client/theme-schema.ts`, `theme-tokens.ts` and `types.ts`: schema version 3, defaults, validated migration from the legacy flat config, seven accents plus custom hue, four scene presets, export/import validation. |
| Settings state | `src/client/settings-store.ts`: store-backed undo stack, immediate persistence, import / preset undo, media-aware export. |
| Runtime layer | New `src/client/aqua-layer.ts`: wallpaper synchronization, slideshow, focus mode and `Alt+Shift+F`, readability tokens, performance tiers with automatic low-FPS/blur/battery/hidden-tab fallback, video error and permission handling, storage retry, responsive shader quality. |
| Wallpaper media | `src/client/wallpaper-store.ts` and new `media-utils.ts`: IndexedDB image/video library, Compact / High / Original import, metadata, explicit revision updates, independent light / dark wallpaper references, fit and focal point. |
| Workbench UI | `src/client/AquaAppearanceRow.tsx` and `.module.css` rebuilt as a four-tab workbench (Appearance, Wallpapers & media, Scenes & automation, More & diagnostics) with shared undo/reset, upload drafts, compact-retry, library, presets, slideshow, export / import and diagnostics. 1.4.0 also aligns its top actions, tabs, toggles and chips to one 12 px-radius control family. |
| Visual extensions | `src/client/aqua.module.css`: wallpaper fit/focus/frost, readability backing, focus mode, saturation and vignette tokens, plus the 1.3.0 transparent `centerCol` rule. `fluid-shader.ts` accepts a default-off splatter parameter; `theme-layer.ts`, `locales.ts`, `index.ts` and package metadata are extended for 1.4.0. |
| Build and distribution | `scripts/build.mjs` now updates an existing injected `<style data-plugin-css>` when its text changed (previously a stale style tag was skipped after hot reload); `scripts/verify.mjs` and `scripts/test.mjs` check the 1.4.0 contract and config model. Root TypeScript config, lockfile and GitHub Actions CI were added. |

Under the default **Original Mica** preset, the upstream glass blur, opacity,
frost, border, shadow, radius, motion, fluid and particle parameters remain the
baseline values. The theme controls and the 12 px control-radius alignment are
intentional 1.4.0 UI changes contained in the workbench; the original four
upstream previews are preserved unchanged under `docs/screenshots/upstream/`.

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

`npm run check` (Node 26.14.0 in this environment) succeeds and runs typecheck,
build, contract verification and seven unit tests. Representative output:

```text
Verified dsh-glass-theme@1.4.0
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

`npm test` contains seven Node tests for default normalization/clamping, legacy
flat-setting migration into both schemes, rejection of future or unreadable
stored config, preset retention rules, export/import envelopes, accent hue
derivation and active-scheme selection. Performance policy, wallpaper
pipelines and UI interactions are implemented in the runtime and partly
exercised live (below); they are not all covered by the offline unit suite.

## 1.4.0 live verification in DSH

Environment: DeepSeek Harness `0.4.0-rc.2` Desktop on Windows, built-in
Chromium renderer, DSH Web GUI `http://127.0.0.1:55658`.

Observed on the live 1.4.0 build:

1. **Hot reload and stylesheet refresh** — after rebuilding, a stale
   `AquaAppearanceRow` style tag (old length about 3.6 kB) was replaced by the
   new stylesheet (about 18 kB); computed styles showed the new control rules
   applied. This verified the build-script fix for updating existing injected
   styles.
2. **Workbench surface** — Settings → General exposes four tabs (Appearance,
   Wallpapers & media, Scenes & automation, More & diagnostics), shared Undo /
   Reset, Chinese copy, the dual-scheme scope control, wallpapers library and
   upload entry points, scene cards, focus / slideshow controls, performance
   tiers and diagnostics / backup controls.
3. **Control alignment** — the top Undo / Reset pair and the four tabs render
   as one segmented-control family with 12 px outer radius, neutral bounded
   segments and an accent-soft selected segment. Toggles, chips and segmented
   controls were aligned to the same 12 px radius token. Verified by live
   screenshots and computed styles (`--aq-radius: 12px`).
4. **Actual performance tier** — under the current machine/viewport the UI
   reported the effective tier and reason (including automatic low-FPS /
   battery policy); switching the performance tier was exercised in the
   workbench. Hidden-tab, blur and recovery paths remain source-level until
   tested with a controlled frame probe.
5. **Baseline rendering** — the default Original Mica light mode, the cyan
   fluid, glass sidebar and composer remained intact; the earlier 1.3.0
   verification of dark Mica, dark Compatibility and return to light Mica still
   applies to the shared upstream rendering path.
6. **Wallpaper media** — wallpapers for images and videos are managed from one
   library; fill mode and focal X/Y are shown for both media kinds. Video
   playback / permission expiry, image/video drag-drop, compact retry, slideshow
   rotation, focus mode, export/import bundle download and deletion require a
   dedicated manual interaction pass and are **not** all claimed as live-tested
   here.

## Historical 1.3.0 baseline verification in DSH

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

## Historical 1.3.0 visual comparison summary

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

At the 1.3.0 baseline, all 19 unchanged source files and every untouched
declaration in the 7 modified files matched upstream byte-for-byte. The only
intended visual delta in that baseline was the restoration of DSH 0.4's opaque
main column so the existing backdrop could show through.

## Current 1.4.0 comparison conclusion

- **Default visual baseline:** Original Mica keeps the upstream glass
  parameters, font, layout tokens, wallpaper fit semantics and motion; the
  transparent `centerCol` rule is retained so the backdrop reaches the chat.
- **Intentional 1.4.0 additions:** a four-tab workbench with undo/reset,
  optional wallpaper library and slideshow, independent light/dark schemes,
  finer fluid/image controls, four scene presets, focus mode, readability
  levels, three performance tiers with automatic degradation, storage retry,
  export/import and diagnostics. These extend rather than replace the upstream
  baseline, and default-off presets leave the original look in place.
- **Intentional UI alignment:** top workbench actions, tabs, toggles and chips
  now share one segmented / pill-like bounded control language (12 px radius)
  so the 1.4.0 controls read consistently with the DSH workbench. This is a
  1.4.0 visual change documented in `CHANGELOG.md`, not an upstream baseline
  parameter.
- **Validation boundary:** the byte-level audit and all visual comparisons
  above refer to the historical 1.3.0 baseline. For 1.4.0, automated contracts
  and the seven config-model tests pass; live verification covers the items in
  [1.4.0 live verification](#140-live-verification-in-dsh). Remaining
  interactions listed there are implemented and source-reviewed but need
  explicit manual confirmation on the target device.
