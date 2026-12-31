/**
 * Aqua client plugin body: the toggleable glassmorphism skin. Owns the durable
 * enable flag, applies/retracts the visual layer through {@link AquaLayer},
 * and registers two settings surfaces:
 * - the master on/off card into the plugin's own detail page
 *   (`plugins.bundle.config`, keyed by the npm package name);
 * - the full appearance workbench into the General section
 *   (`settings.general.item`, right under 外观).
 *
 * The layer is the single source of truth. Both slot stores receive the same
 * revision-guarded projection from the layer's event feed, so controls,
 * media previews and effect status can never drift apart.
 */
import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import type { BoundActions } from '@deepseek-ai/dsh-client-ui-slots'
// Type-only: pulls the `settings.general.item` SlotMap merge.
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
// Type-only: pulls the `plugins.bundle.config` SlotMap merge.
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import { AquaPluginCard, type AquaPluginCardInjected } from './AquaPluginCard.tsx'
import { AquaAppearanceRow, type AquaAppearanceRowInjected } from './AquaAppearanceRow.tsx'
import { createAquaRowStore, type AquaSettingsPayload } from './settings-store.ts'
import { en, NS, zh } from './locales.ts'
import { AquaLayer } from './aqua-layer.ts'
// Side-effect imports: the theme-layer stylesheet (unloaded with the plugin)
// and the self-hosted Space Grotesk @font-face (no shell dependency).
import './aqua.module.css'
import './fonts.module.css'

/** Required services: theme override stack plus the settings-card surfaces. */
export const inject = ['theme', 'slots', 'locale']

/**
 * Client plugin body.
 * @param ctx - client cordis context.
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'ui-aqua: settings dictionaries')

  // The layer owns its lifecycle: enable flag, token stack, media library,
  // performance policy, undo history, and every CSS/DOM effect.
  const layer = new AquaLayer(ctx)

  // Two store mirrors of the same layer state: one for the Plugins card
  // (master switch) and one for the General section workbench.
  const pluginStore = createAquaRowStore()
  const appearanceStore = createAquaRowStore()
  let pluginBound: BoundActions<typeof pluginStore> | undefined
  let appearanceBound: BoundActions<typeof appearanceStore> | undefined
  let revision = 0

  const payload = (): AquaSettingsPayload => {
    const s = layer.getSettings()
    const config = layer.getConfig()
    return {
      ...s,
      enabled: layer.getEnabled(),
      dark: layer.getDark(),
      colorSchemes: { light: config.light, dark: config.dark },
      currentScheme: layer.getDark() ? 'dark' : 'light',
      media: layer.getMediaList(),
      performance: layer.getPerformanceState(),
      videoState: layer.getVideoState(),
      currentMediaKind: layer.getCurrentMediaKind(),
      notice: layer.getLastNotice(),
      undo: layer.getUndoState(),
      slideshow: { ...config.slideshow, ...layer.getSlideshowState() },
    }
  }

  const sync = (): void => {
    const next = payload()
    pluginBound?.sync(next, revision)
    appearanceBound?.sync(next, revision)
    revision += 1
  }

  // A single layer feed fans out to both mirrors. The store revision guard
  // makes duplicate syncs harmless (for example an initial registration sync
  // racing the first media-list emission).
  ctx.effect(() => {
    const disposers = (['change', 'media', 'performance', 'video', 'notice', 'undo', 'slideshow'] as const)
      .map(event => layer.on(event, () => sync()))
    return () => { for (const dispose of disposers) dispose() }
  }, 'ui-aqua: layer store feed')

  const pluginInjected = (actions: BoundActions<typeof pluginStore>): AquaPluginCardInjected => {
    pluginBound = actions
    sync()
    return {
      setEnabled: (enabled) => { layer.setEnabled(enabled) },
    }
  }

  const appearanceInjected = (actions: BoundActions<typeof appearanceStore>): AquaAppearanceRowInjected => {
    appearanceBound = actions
    sync()
    return {
      setMode: (value) => { layer.setMode(value) },
      setBlur: (value) => { layer.setBlur(value) },
      setFrost: (value) => { layer.setFrost(value) },
      setBackground: (value) => { layer.setBackground(value) },
      setWhale: (value) => { layer.setWhale(value) },
      setCritters: (value) => { layer.setCritters(value) },
      setMesh: (value) => { layer.setMesh(value) },
      setSpotlight: (value) => { layer.setSpotlight(value) },
      setPress: (value) => { layer.setPress(value) },
      setScheme: (scope, patch) => { layer.patchScheme(scope, patch) },
      setWallpaper: (value, scope) => { layer.setWallpaper(value, scope) },
      setAccent: (accent, hue) => { layer.setAccent(accent, hue) },
      setDualScheme: (value) => { layer.setDualScheme(value) },
      setPerformance: (value) => { layer.setPerformance(value) },
      setReadability: (value) => { layer.setReadability(value) },
      setFocusMode: (value) => { layer.setFocusMode(value) },
      setMediaQuality: (value) => { layer.setMediaQuality(value) },
      setSlideshow: (patch) => { layer.setSlideshow(patch) },
      applyPreset: (id) => { layer.applyPreset(id) },
      undo: () => { layer.undo() },
      resetDefaults: () => { layer.resetDefaults() },
      addMedia: (media) => layer.addMedia(media),
      removeMedia: (id) => layer.removeMedia(id),
      useWallpaper: (id, scope) => { layer.useWallpaper(id, scope) },
      authorizeVideo: () => layer.authorizeVideo(),
      exportConfig: (includesWallpapers) => layer.exportConfig(includesWallpapers),
      importConfig: (raw) => layer.importConfig(raw),
      nextSlideshow: () => { layer.nextSlideshow() },
    }
  }

  // Master switch card in this bundle's own plugin detail page (DSH 0.4).
  ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
    name: 'plugins.bundle.config',
    key: 'dsh-glass-theme',
    store: pluginStore,
    locale: NS,
    inject: pluginInjected,
  }, AquaPluginCard))

  // Glass workbench in the General section, directly under Appearance (10).
  ctx.slots.inject('settings.general.item', () => ctx.slots.register({
    name: 'settings.general.item',
    id: 'aqua',
    order: 11,
    store: appearanceStore,
    locale: NS,
    inject: appearanceInjected,
  }, AquaAppearanceRow))
}
