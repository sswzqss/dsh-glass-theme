/**
 * Aqua row slot store: a mirror of the layer's live state. Both the Plugins
 * card and the General settings workbench subscribe to one layer event feed;
 * the store is a pure revision-guarded projection, never a second source of
 * truth.
 */
import { defineStore, type EngineStoreHandle } from '@deepseek-ai/dsh-client-store'
import {
  DEFAULT_CONFIG,
  effectiveSettings,
  type AquaNotice,
  type AquaPerformanceState,
  type AquaScheme,
  type AquaSettings,
  type AquaSlideshow,
  type AquaSlideshowState,
  type AquaUndoState,
  type AquaVideoState,
} from './types.ts'
import type { StoredMediaMeta } from './wallpaper-store.ts'

/** Store state mirrored from the Aqua layer. */
export interface AquaRowState extends Omit<AquaSettings, 'slideshow' | 'performance' | 'light' | 'dark'> {
  /** Persisted layer enable flag. */
  enabled: boolean
  /** Resolved palette is dark. */
  dark: boolean
  /** Both independently editable color schemes (equal when dualScheme is off). */
  colorSchemes: { light: AquaScheme, dark: AquaScheme }
  /** Which color scheme the shell currently resolves to. */
  currentScheme: 'light' | 'dark'
  /** Stored wallpaper library metadata (bytes stay in IndexedDB). */
  media: StoredMediaMeta[]
  /** Effective performance policy and its current reason. */
  performance: AquaPerformanceState
  /** Current video wallpaper state (for auth/error guidance). */
  videoState: AquaVideoState
  /** Kind of the active backdrop's media, if any. */
  currentMediaKind: 'image' | 'video' | 'none'
  /** Last one-shot notification. */
  notice: AquaNotice | null
  /** Undo availability and the action label for the next undo. */
  undo: AquaUndoState
  /** Slideshow settings plus live status for the scene controls. */
  slideshow: AquaSlideshow & AquaSlideshowState
  /** Monotonic revision; -1 until first sync so revision 0 lands as a change. */
  revision: number
}

/** The complete payload the layer pushes into the row store. */
export type AquaSettingsPayload = Omit<AquaRowState, 'revision'>

/** Declared action shape giving the exported factory a stable return type. */
type AquaRowActions = {
  sync: (draft: AquaRowState, next: AquaSettingsPayload, revision: number) => void
}

/**
 * Declares the Aqua row state and write surface.
 * @returns the store handle.
 */
export function createAquaRowStore(): EngineStoreHandle<AquaRowState, AquaRowActions> {
  const initialSettings = effectiveSettings(DEFAULT_CONFIG, false)
  return defineStore({
    init: (): AquaRowState => ({
      ...initialSettings,
      enabled: true,
      dark: false,
      colorSchemes: { light: { ...DEFAULT_CONFIG.light }, dark: { ...DEFAULT_CONFIG.dark } },
      currentScheme: 'light',
      media: [],
      performance: {
        configured: DEFAULT_CONFIG.performance,
        effective: DEFAULT_CONFIG.performance,
        reason: 'configured',
        suspended: false,
        fpsSlow: false,
        batteryLow: false,
        blurred: false,
      },
      videoState: 'none',
      currentMediaKind: 'none',
      notice: null,
      undo: { available: false, label: '' },
      slideshow: { ...DEFAULT_CONFIG.slideshow, enabled: false, count: 0, canAdvance: false },
      revision: -1,
    }),
    actions: {
      sync: (d, next: AquaSettingsPayload, revision: number) => {
        if (revision <= d.revision) return
        Object.assign(d, next)
        d.revision = revision
      },
    },
  })
}
