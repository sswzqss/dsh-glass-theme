/**
 * Aqua theme layer (v2): one toggleable visual skin over the whole Web surface.
 * This module owns the visual runtime only; the durable model and validation
 * live in `theme-schema.ts`, and raw wallpaper bytes live in IndexedDB through
 * `wallpaper-store.ts`.
 */
import type { Context } from '@deepseek-ai/cordis'
import type { ThemeTokenOverrides } from '@deepseek-ai/dsh-client-ui-theme/client'
// Type-only: pulls the locale plugin's Context merge (ctx.locale).
import type {} from '@deepseek-ai/dsh-client-locale/client'
import { ensureAmbientScene, removeAmbientScene, ensurePageFades, removePageFades } from './critters.ts'
import { attachFluidShader, SITE_FLUID_PARAMS, type FluidParams, type FluidShaderHandle, type FluidQuality } from './fluid-shader.ts'
import { fluidToneColors, HUE_BASE } from './fluid-tones.ts'
import {
  deleteMedia,
  getMedia,
  listMedia,
  loadVideoBlob,
  loadVideoHandle,
  requestPersistentStorage,
  saveMedia,
  type StoredMediaMeta,
} from './wallpaper-store.ts'
import { attachFluidInteractions } from './fluid-interactions.ts'
import { startSeamStamper } from './seam-stamper.ts'
import { mountWhale, type WhaleHandle } from './whale.ts'
import { mountMesh, type MeshHandle } from './mesh.ts'
import { startSpotlight, SPOTLIGHT_ATTRIBUTE, PRESS_ATTRIBUTE } from './spotlight.ts'
import { AQUA_TOKEN_OVERRIDES, COMPAT_TOKEN_OVERRIDES } from './theme-tokens.ts'
import {
  AQUA_ACCENTS,
  AQUA_CONFIG_KEY,
  DEFAULT_CONFIG,
  accentOverrides,
  applyPreset,
  buildExportPayload,
  cloneConfig,
  effectiveSettings,
  normalizeConfig,
  parseExportPayload,
  parseStoredConfig,
  schemeFor,
  toStoredConfig,
  type AquaAccent,
  type AquaConfig,
  type AquaExportMedia,
  type AquaPerformance,
  type AquaPresetId,
  type AquaScheme,
  type AquaSettings,
  type AquaSlideshow,
} from './theme-schema.ts'
import { blobToDataUrl, dataUrlToBlob, type PreparedMedia } from './media-utils.ts'

/** html attribute selecting the Aqua layer: CSS hooks and ambient effects. */
export const AQUA_ATTRIBUTE = 'data-dsh-aqua'

/** localStorage key carrying the layer enable flag. */
export const AQUA_ENABLED_KEY = 'dsh.ui-aqua.enabled'

/** Default state when nothing is stored yet: on. */
export const DEFAULT_ENABLED = true

export type { AquaSettings } from './theme-schema.ts'

/** The layer's identity in the theme override stack (inspection-visible). */
const OVERRIDE_SOURCE = 'dsh-glass-theme'
const PERFORMANCE_ATTRIBUTE = 'data-dsh-aqua-performance'
const PERFORMANCE_REASON_ATTRIBUTE = 'data-dsh-aqua-performance-reason'
const READABILITY_ATTRIBUTE = 'data-dsh-aqua-readability'
const FOCUS_ATTRIBUTE = 'data-dsh-aqua-focus'

export type AquaPerfReason = 'configured' | 'blur' | 'battery' | 'reduced-motion' | 'fps' | 'hidden'

export interface AquaPerformanceState {
  configured: AquaPerformance
  effective: AquaPerformance
  reason: AquaPerfReason
  suspended: boolean
  fpsSlow: boolean
  batteryLow: boolean
  blurred: boolean
}

export type AquaVideoState = 'none' | 'inactive' | 'loading' | 'playing' | 'paused' | 'needs-auth' | 'missing' | 'error'

export interface AquaNotice {
  id: number
  key: string
}

export interface AquaUndoState {
  available: boolean
  label: string
}

export interface AquaSlideshowState {
  enabled: boolean
  count: number
  canAdvance: boolean
}

export interface AquaEventMap {
  change: AquaSettings
  notice: AquaNotice
  media: StoredMediaMeta[]
  performance: AquaPerformanceState
  video: AquaVideoState
  undo: AquaUndoState
  slideshow: AquaSlideshowState
}

interface UndoRecord {
  config: AquaConfig
  label: string
}

interface CommitOptions {
  undoLabel?: string
  notice?: string
}

interface BatteryLike extends EventTarget {
  charging: boolean
  level: number
}

interface NavigatorWithBattery extends Navigator {
  getBattery?: () => Promise<BatteryLike>
}

function readEnabled(): boolean {
  try {
    const raw = localStorage.getItem(AQUA_ENABLED_KEY)
    return raw === null ? DEFAULT_ENABLED : raw === 'true'
  } catch {
    return DEFAULT_ENABLED
  }
}

function writeEnabled(value: boolean): void {
  try {
    localStorage.setItem(AQUA_ENABLED_KEY, String(value))
  } catch {
    /* in-memory state still applies for this tab */
  }
}

const LEGACY_KEYS = [
  'blur',
  'frost',
  'fluidHue',
  'fluidDepth',
  'bgBrightness',
  'wallpaperBlur',
  'wallpaperFrost',
  'videoBlur',
  'videoBrightness',
  'mode',
  'background',
  'wallpaper',
  'whale',
  'critters',
  'mesh',
  'spotlight',
  'press',
] as const

function readLegacyFlat(): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  try {
    for (const key of LEGACY_KEYS) {
      const raw = localStorage.getItem(`dsh.ui-aqua.${key}`)
      if (raw !== null) out[key] = raw
    }
  } catch {
    /* storage unavailable — defaults remain */
  }
  return out
}

function clampHue(value: number): number {
  return ((Number.isFinite(value) ? value : 217) % 360 + 360) % 360
}

function samePerformance(a: AquaPerformanceState, b: AquaPerformanceState): boolean {
  return a.configured === b.configured
    && a.effective === b.effective
    && a.reason === b.reason
    && a.suspended === b.suspended
    && a.fpsSlow === b.fpsSlow
    && a.batteryLow === b.batteryLow
    && a.blurred === b.blurred
}

/**
 * The live theme runtime. Constructing it attaches the layer lifecycle; the
 * settings row mirrors it through its getters and event feed.
 */
export class AquaLayer {
  private readonly ctx: Context
  private enabled: boolean
  private dark = false
  private mounted = false
  private disposed = false
  private cfg: AquaConfig = cloneConfig(DEFAULT_CONFIG)
  private settings: AquaSettings = effectiveSettings(DEFAULT_CONFIG, false)
  private perfState: AquaPerformanceState = {
    configured: 'original',
    effective: 'original',
    reason: 'configured',
    suspended: false,
    fpsSlow: false,
    batteryLow: false,
    blurred: false,
  }
  private tokenDisposer: (() => void) | undefined
  private mainFluid: FluidShaderHandle | undefined
  private interactionDisposer: (() => void) | undefined
  private fluidUnavailable = false
  private themeListener: (() => void) | undefined
  private seamDisposer: (() => void) | undefined
  private spotlightDisposer: (() => void) | undefined
  private whaleHandle: WhaleHandle | undefined
  private whalePerf: AquaPerformance | '' = ''
  private meshHandle: MeshHandle | undefined
  private objectUrl: string | undefined
  private objectUrlRef: string | undefined
  private mediaKey = ''
  private mediaSeq = 0
  private media: StoredMediaMeta[] = []
  private mediaLoaded = false
  private videoState: AquaVideoState = 'none'
  private noticeSeq = 0
  private lastNotice: AquaNotice | null = null
  private readonly listeners = new Map<string, Set<(value: unknown) => void>>()
  private undoStack: UndoRecord[] = []
  private lastUndo: { label: string; at: number } | undefined
  private slideshowTimer: number | undefined
  private slideshowGuard = false
  private readonly notified = new Set<string>()
  private blurred = false
  private batteryLow = false
  private reducedMotion = false
  private fpsSlow = false
  private fpsTimer: number | undefined
  private fpsRaf: number | undefined
  private motionQuery: MediaQueryList | undefined
  private batteryCleanup: (() => void) | undefined

  constructor(ctx: Context) {
    this.ctx = ctx
    this.enabled = readEnabled()
    this.dark = this.resolveScheme()
    this.cfg = this.loadInitialConfig()
    this.settings = effectiveSettings(this.cfg, this.dark)
    this.reducedMotion = this.readReducedMotion()
    this.perfState = this.computePerformance()

    ctx.effect(() => {
      this.disposed = false
      const onStorage = (event: StorageEvent): void => this.handleStorage(event)
      const onVisibility = (): void => {
        if (document.hidden) {
          this.cancelFpsProbe()
          // An FPS callback from before backgrounding must not permanently
          // pin the next foreground session to Power saver.
          this.fpsSlow = false
        }
        this.updatePerfState(true)
        if (!document.hidden) this.startFpsProbe()
      }
      const onBlur = (): void => {
        if (this.blurred) return
        this.blurred = true
        this.cancelFpsProbe()
        this.fpsSlow = false
        this.updatePerfState(true)
      }
      const onFocus = (): void => {
        if (!this.blurred) return
        this.blurred = false
        this.updatePerfState(true)
        if (!this.fpsSlow) this.startFpsProbe()
      }
      const onKeyDown = (event: KeyboardEvent): void => {
        if (!event.altKey || !event.shiftKey || event.key.toLowerCase() !== 'f') return
        event.preventDefault()
        this.toggleFocusMode()
      }
      window.addEventListener('storage', onStorage)
      document.addEventListener('visibilitychange', onVisibility)
      window.addEventListener('blur', onBlur)
      window.addEventListener('focus', onFocus)
      window.addEventListener('keydown', onKeyDown)
      this.themeListener = this.ctx.on('theme/change', () => this.handleThemeChange())
      this.motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)')
      const onMotion = (): void => {
        this.reducedMotion = this.readReducedMotion()
        if (this.reducedMotion) {
          this.cancelFpsProbe()
          this.fpsSlow = false
        }
        this.updatePerfState(true)
        if (!this.reducedMotion) this.startFpsProbe()
      }
      this.motionQuery?.addEventListener?.('change', onMotion)
      this.setupBattery()
      void this.refreshMedia(true)
      this.sync()
      return () => {
        this.disposed = true
        window.removeEventListener('storage', onStorage)
        document.removeEventListener('visibilitychange', onVisibility)
        window.removeEventListener('blur', onBlur)
        window.removeEventListener('focus', onFocus)
        window.removeEventListener('keydown', onKeyDown)
        this.motionQuery?.removeEventListener?.('change', onMotion)
        this.themeListener?.()
        this.themeListener = undefined
        this.batteryCleanup?.()
        this.batteryCleanup = undefined
        this.cancelFpsProbe()
        this.unmount()
      }
    }, 'ui-aqua: layer lifecycle')
  }

  /* ------------------------------------------------------------------ *
   * Event feed
   * ------------------------------------------------------------------ */

  on<K extends keyof AquaEventMap>(event: K, listener: (value: AquaEventMap[K]) => void): () => void {
    let bucket = this.listeners.get(event)
    if (bucket === undefined) {
      bucket = new Set()
      this.listeners.set(event, bucket)
    }
    const wrapped = (value: unknown): void => listener(value as AquaEventMap[K])
    bucket.add(wrapped)
    return () => {
      const current = this.listeners.get(event)
      current?.delete(wrapped)
      if (current !== undefined && current.size === 0) this.listeners.delete(event)
    }
  }

  private emit<K extends keyof AquaEventMap>(event: K, value: AquaEventMap[K]): void {
    const bucket = this.listeners.get(event)
    if (bucket === undefined) return
    for (const listener of bucket) listener(value)
  }

  private notify(key: string): void {
    this.noticeSeq += 1
    this.lastNotice = { id: this.noticeSeq, key }
    this.emit('notice', this.lastNotice)
  }

  private notifyOnce(token: string, key: string): void {
    if (this.notified.has(token)) return
    this.notified.add(token)
    this.notify(key)
  }

  /* ------------------------------------------------------------------ *
   * State getters
   * ------------------------------------------------------------------ */

  getEnabled(): boolean {
    return this.enabled
  }

  getSettings(): AquaSettings {
    return effectiveSettings(this.cfg, this.dark)
  }

  /** A detached snapshot of the full configuration (both color schemes). */
  getConfig(): AquaConfig {
    return cloneConfig(this.cfg)
  }

  getDark(): boolean {
    return this.dark
  }

  getPerformanceState(): AquaPerformanceState {
    return { ...this.perfState }
  }

  getVideoState(): AquaVideoState {
    return this.videoState
  }

  getUndoState(): AquaUndoState {
    const last = this.undoStack[this.undoStack.length - 1]
    return last === undefined ? { available: false, label: '' } : { available: true, label: last.label }
  }

  getSlideshowState(): AquaSlideshowState {
    return {
      enabled: this.cfg.slideshow.enabled,
      count: this.media.length,
      canAdvance: this.cfg.slideshow.enabled && this.media.length > 1,
    }
  }

  getMediaList(): StoredMediaMeta[] {
    return this.media.map(item => ({ ...item }))
  }

  getLastNotice(): AquaNotice | null {
    return this.lastNotice === null ? null : { ...this.lastNotice }
  }

  /** Whether the current scheme's wallpaper ref points at a video. */
  getCurrentMediaKind(): 'image' | 'video' | 'none' {
    if (this.cfg.background !== 'wallpaper') return 'none'
    const ref = schemeFor(this.cfg, this.dark).wallpaper
    const info = this.wallpaperInfo(ref)
    return info.kind === 'image' || info.kind === 'video' ? info.kind : 'none'
  }

  /* ------------------------------------------------------------------ *
   * Lifecycle / storage
   * ------------------------------------------------------------------ */

  private resolveScheme(): boolean {
    try {
      return this.ctx.theme.getTheme().active.colorScheme === 'dark'
    } catch {
      const attr = document.documentElement.getAttribute('data-color-scheme')
        ?? document.documentElement.getAttribute('data-theme')
      return attr === 'dark'
    }
  }

  private readReducedMotion(): boolean {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches
    } catch {
      return false
    }
  }

  private loadInitialConfig(): AquaConfig {
    let raw: string | null = null
    try {
      raw = localStorage.getItem(AQUA_CONFIG_KEY)
      localStorage.removeItem('dsh.ui-aqua.tilt')
      localStorage.removeItem('dsh.ui-aqua.lens')
      localStorage.removeItem('dsh.ui-aqua.fluidTone')
      localStorage.removeItem('dsh.ui-aqua.entrance')
    } catch {
      /* storage unavailable */
    }
    if (raw !== null) return parseStoredConfig(raw) ?? cloneConfig(DEFAULT_CONFIG)
    const migrated = normalizeConfig(readLegacyFlat(), DEFAULT_CONFIG)
    try {
      localStorage.setItem(AQUA_CONFIG_KEY, JSON.stringify(toStoredConfig(migrated)))
    } catch {
      /* keep in memory when storage is full */
    }
    return migrated
  }

  private persistConfig(): void {
    try {
      localStorage.setItem(AQUA_CONFIG_KEY, JSON.stringify(toStoredConfig(this.cfg)))
    } catch {
      this.notifyOnce('storage-full', 'aqua.noticeStorageFull')
    }
  }

  private handleStorage(event: StorageEvent): void {
    if (event.key === AQUA_ENABLED_KEY || event.key === null) {
      const next = readEnabled()
      if (next !== this.enabled) {
        this.enabled = next
        this.sync()
        this.emit('change', this.getSettings())
      }
    }
    if (event.key === AQUA_CONFIG_KEY || event.key === null) {
      let raw: string | null = null
      try {
        raw = localStorage.getItem(AQUA_CONFIG_KEY)
      } catch {
        return
      }
      const parsed = parseStoredConfig(raw)
      if (parsed === null) return
      this.cfg = parsed
      this.afterConfigChange()
    }
  }

  private handleThemeChange(): void {
    const next = this.resolveScheme()
    if (next === this.dark) return
    this.dark = next
    this.afterConfigChange()
  }

  private sync(): void {
    if (this.enabled) this.mount()
    else this.unmount()
  }

  setEnabled(value: boolean): void {
    if (value === this.enabled) return
    this.enabled = value
    writeEnabled(value)
    this.sync()
    this.emit('change', this.getSettings())
  }

  /* ------------------------------------------------------------------ *
   * Config changes
   * ------------------------------------------------------------------ */

  private pushUndo(label: string): void {
    const now = Date.now()
    if (this.lastUndo !== undefined && this.lastUndo.label === label && now - this.lastUndo.at < 900) {
      this.lastUndo.at = now
      return
    }
    this.undoStack.push({ config: cloneConfig(this.cfg), label })
    if (this.undoStack.length > 30) this.undoStack.shift()
    this.lastUndo = { label, at: now }
    this.emit('undo', this.getUndoState())
  }

  private commitConfig(next: AquaConfig, options: CommitOptions = {}): boolean {
    if (JSON.stringify(toStoredConfig(next)) === JSON.stringify(toStoredConfig(this.cfg))) return false
    if (options.undoLabel !== undefined) this.pushUndo(options.undoLabel)
    this.cfg = normalizeConfig(next, DEFAULT_CONFIG)
    this.persistConfig()
    this.afterConfigChange()
    if (options.notice !== undefined) this.notify(options.notice)
    return true
  }

  private afterConfigChange(): void {
    this.updatePerfState(false)
    this.settings = effectiveSettings(this.cfg, this.dark)
    if (this.mounted) {
      this.applySettings()
      this.applyTokens()
      this.syncEffects()
    }
    this.syncSlideshow()
    this.emit('change', this.getSettings())
  }

  private patchAppearance(patch: Partial<AquaConfig>, label: string): boolean {
    const next = cloneConfig(this.cfg)
    Object.assign(next, patch)
    next.preset = 'custom'
    return this.commitConfig(next, { undoLabel: label })
  }

  private patchSchemes(next: AquaConfig, scope: 'current' | 'light' | 'dark', patch: Partial<AquaScheme>): void {
    if (!next.dualScheme) {
      next.light = { ...next.light, ...patch }
      next.dark = { ...next.dark, ...patch }
      return
    }
    if (scope === 'light') next.light = { ...next.light, ...patch }
    else if (scope === 'dark') next.dark = { ...next.dark, ...patch }
    else {
      const key = this.dark ? 'dark' : 'light'
      next[key] = { ...next[key], ...patch }
    }
  }

  /** Change one scheme's live appearance (when dualScheme is off, both stay in sync). */
  patchScheme(scope: 'current' | 'light' | 'dark', patch: Partial<AquaScheme>, undoLabel = 'aqua.undoAppearance'): boolean {
    const next = cloneConfig(this.cfg)
    this.patchSchemes(next, scope, patch)
    next.preset = 'custom'
    return this.commitConfig(next, { undoLabel })
  }

  undo(): void {
    const previous = this.undoStack.pop()
    if (previous === undefined) return
    this.lastUndo = undefined
    this.cfg = cloneConfig(previous.config)
    this.persistConfig()
    this.afterConfigChange()
    this.emit('undo', this.getUndoState())
    this.notify('aqua.noticeUndone')
  }

  resetDefaults(): void {
    this.pushUndo('aqua.undoReset')
    this.cfg = cloneConfig(DEFAULT_CONFIG)
    this.persistConfig()
    this.afterConfigChange()
    this.emit('undo', this.getUndoState())
    this.notify('aqua.noticeReset')
  }

  applyPreset(id: Exclude<AquaPresetId, 'custom'>): void {
    const next = applyPreset(this.cfg, id)
    this.commitConfig(next, { undoLabel: 'aqua.undoPreset', notice: 'aqua.noticePreset' })
  }

  setMode(value: 'mica' | 'compat'): void {
    if (this.cfg.mode === value) return
    this.patchAppearance({ mode: value }, 'aqua.undoMode')
  }

  setBlur(value: number): void {
    if (this.settings.blur === value) return
    this.patchAppearance({ blur: value }, 'aqua.undoGlass')
  }

  setFrost(value: number): void {
    if (this.settings.frost === value) return
    this.patchAppearance({ frost: value }, 'aqua.undoGlass')
  }

  setBackground(value: 'fluid' | 'wallpaper'): void {
    if (this.cfg.background === value) return
    this.patchAppearance({ background: value }, 'aqua.undoBackground')
  }

  setWhale(value: boolean): void {
    if (this.cfg.whale === value) return
    this.patchAppearance({ whale: value }, 'aqua.undoEffect')
  }

  setCritters(value: boolean): void {
    if (this.cfg.critters === value) return
    this.patchAppearance({ critters: value }, 'aqua.undoEffect')
  }

  setMesh(value: boolean): void {
    if (this.cfg.mesh === value) return
    this.patchAppearance({ mesh: value }, 'aqua.undoEffect')
  }

  setSpotlight(value: boolean): void {
    if (this.cfg.spotlight === value) return
    this.patchAppearance({ spotlight: value }, 'aqua.undoEffect')
  }

  setPress(value: boolean): void {
    if (this.cfg.press === value) return
    this.patchAppearance({ press: value }, 'aqua.undoEffect')
  }

  setPerformance(value: AquaPerformance): void {
    if (this.cfg.performance === value) return
    this.fpsSlow = false
    this.cancelFpsProbe()
    const next = cloneConfig(this.cfg)
    next.performance = value
    next.preset = 'custom'
    if (!this.commitConfig(next, { undoLabel: 'aqua.undoPerformance' })) return
    this.startFpsProbe()
  }

  setReadability(value: 'off' | 'normal' | 'strong'): void {
    if (this.cfg.readability === value) return
    this.patchAppearance({ readability: value }, 'aqua.undoReadability')
  }

  setFocusMode(value: boolean): void {
    if (this.cfg.focusMode === value) return
    const next = cloneConfig(this.cfg)
    next.focusMode = value
    this.commitConfig(next, { undoLabel: 'aqua.undoFocus' })
    if (value) this.notify('aqua.noticeFocusOn')
    else this.notify('aqua.noticeFocusOff')
  }

  toggleFocusMode(): void {
    this.setFocusMode(!this.cfg.focusMode)
  }

  setDualScheme(value: boolean): void {
    if (this.cfg.dualScheme === value) return
    const next = cloneConfig(this.cfg)
    next.dualScheme = value
    if (!value) {
      const source = this.dark ? cloneConfig(this.cfg).dark : cloneConfig(this.cfg).light
      next.light = { ...source }
      next.dark = { ...source }
    }
    this.commitConfig(next, { undoLabel: 'aqua.undoDualScheme' })
    if (!value) this.notify('aqua.noticeDualOff')
  }

  setAccent(accent: AquaAccent, hue?: number): void {
    const preset = AQUA_ACCENTS.find(item => item.id === accent)
    const next = cloneConfig(this.cfg)
    next.accent = accent
    next.accentHue = accent === 'custom'
      ? clampHue(hue ?? this.cfg.accentHue)
      : (preset?.hue ?? 217)
    next.preset = 'custom'
    this.commitConfig(next, { undoLabel: 'aqua.undoAccent' })
  }

  setMediaQuality(value: 'compact' | 'high' | 'original'): void {
    if (this.cfg.mediaQuality === value) return
    const next = cloneConfig(this.cfg)
    next.mediaQuality = value
    this.commitConfig(next, { undoLabel: 'aqua.undoMediaQuality' })
  }

  setSlideshow(patch: Partial<AquaSlideshow>): void {
    const next = cloneConfig(this.cfg)
    next.slideshow = { ...next.slideshow, ...patch }
    this.commitConfig(next, { undoLabel: 'aqua.undoSlideshow' })
  }

  setFluidHue(value: number): void {
    if (this.settings.fluidHue === value) return
    this.patchScheme('current', { fluidHue: value }, 'aqua.undoTone')
  }

  setFluidDepth(value: number): void {
    if (this.settings.fluidDepth === value) return
    this.patchScheme('current', { fluidDepth: value }, 'aqua.undoTone')
  }

  setBgBrightness(value: number): void {
    if (this.settings.bgBrightness === value) return
    this.patchScheme('current', { bgBrightness: value }, 'aqua.undoTone')
  }

  setWallpaperBlur(value: number): void {
    if (this.settings.wallpaperBlur === value) return
    this.patchScheme('current', { wallpaperBlur: value }, 'aqua.undoWallpaperTone')
  }

  setWallpaperFrost(value: number): void {
    if (this.settings.wallpaperFrost === value) return
    this.patchScheme('current', { wallpaperFrost: value }, 'aqua.undoWallpaperTone')
  }

  setVideoBlur(value: number): void {
    if (this.settings.videoBlur === value) return
    this.patchScheme('current', { videoBlur: value }, 'aqua.undoWallpaperTone')
  }

  setVideoBrightness(value: number): void {
    if (this.settings.videoBrightness === value) return
    this.patchScheme('current', { videoBrightness: value }, 'aqua.undoWallpaperTone')
  }

  /* ------------------------------------------------------------------ *
   * Wallpaper library
   * ------------------------------------------------------------------ */

  private readonly ctxMediaChanged = (): void => {
    this.emit('media', this.getMediaList())
  }

  private async refreshMedia(initial = false): Promise<void> {
    const list = await listMedia()
    if (this.disposed) return
    this.media = list
    this.mediaLoaded = true
    this.ctxMediaChanged()
    if (this.mounted) {
      this.applySettings()
      this.syncSlideshow()
    }
    if (initial && this.lastNotice === null && this.enabled) {
      // Loading is silent; this branch only documents the intended silence.
    }
  }

  async addMedia(media: PreparedMedia): Promise<StoredMediaMeta | null> {
    try {
      const meta = await saveMedia({
        name: media.name,
        kind: media.kind,
        mime: media.mime,
        blob: media.blob,
        width: media.width,
        height: media.height,
        duration: media.duration,
      })
      void requestPersistentStorage()
      await this.refreshMedia()
      this.notify('aqua.noticeMediaSaved')
      return meta
    } catch {
      this.notify('aqua.errSave')
      return null
    }
  }

  async removeMedia(id: string): Promise<void> {
    const ref = `media:${id}`
    await deleteMedia(id)
    const next = cloneConfig(this.cfg)
    let changed = false
    for (const key of ['light', 'dark'] as const) {
      if (next[key].wallpaper === ref) {
        next[key].wallpaper = ''
        changed = true
      }
    }
    if (changed && next.background === 'wallpaper' && schemeFor(next, this.dark).wallpaper === '') {
      next.background = 'fluid'
    }
    this.undoStack = []
    this.lastUndo = undefined
    this.emit('undo', this.getUndoState())
    await this.refreshMedia()
    if (changed) {
      this.cfg = normalizeConfig(next, DEFAULT_CONFIG)
      this.persistConfig()
      this.afterConfigChange()
    }
    this.notify('aqua.noticeMediaRemoved')
  }

  useWallpaper(id: string, scope: 'current' | 'light' | 'dark' = 'current'): void {
    if (!this.media.some(item => item.id === id)) return
    const next = cloneConfig(this.cfg)
    this.patchSchemes(next, scope, { wallpaper: `media:${id}` })
    const target = scope === 'current' ? (this.dark ? 'dark' : 'light') : scope
    if (target === (this.dark ? 'dark' : 'light')) next.background = 'wallpaper'
    next.preset = 'custom'
    this.notified.delete(`missing:media:${id}`)
    this.commitConfig(next, { undoLabel: 'aqua.undoWallpaper' })
  }

  setWallpaper(value: string, scope: 'current' | 'light' | 'dark' = 'current'): void {
    if (schemeFor(this.cfg, this.dark).wallpaper === value && scope === 'current') return
    this.patchScheme(scope, { wallpaper: value }, 'aqua.undoWallpaper')
  }

  authorizeVideo(): Promise<boolean> {
    const ref = this.currentScheme().wallpaper
    if (!ref.startsWith('fsa:')) {
      if (this.mounted) this.applySettings()
      return Promise.resolve(true)
    }
    return this.authorizeLegacyVideo(ref)
  }

  private async authorizeLegacyVideo(ref: string): Promise<boolean> {
    const handle = await loadVideoHandle()
    if (handle === null) {
      this.notify('aqua.noticeMediaMissing')
      return false
    }
    try {
      let permission: PermissionState = await handle.queryPermission({ mode: 'read' })
      if (permission !== 'granted') permission = await handle.requestPermission({ mode: 'read' })
      if (permission !== 'granted') {
        this.notify('aqua.noticeVideoDenied')
        return false
      }
    } catch {
      this.notify('aqua.noticeVideoDenied')
      return false
    }
    this.mediaKey = ''
    this.mediaSeq += 1
    this.clearMediaElements()
    this.revokeObjectUrl()
    if (this.mounted) this.applySettings()
    this.notified.delete('video-auth')
    return this.currentScheme().wallpaper === ref
  }

  /* ------------------------------------------------------------------ *
   * Import / export
   * ------------------------------------------------------------------ */

  async exportConfig(includesWallpapers: boolean): Promise<void> {
    try {
    const media: AquaExportMedia[] = []
    if (includesWallpapers) {
      for (const meta of this.media) {
        const stored = await getMedia(meta.id)
        if (stored === null) continue
        try {
          media.push({
            id: meta.id,
            name: meta.name,
            kind: meta.kind,
            mime: meta.mime,
            createdAt: meta.createdAt,
            data: await blobToDataUrl(stored.blob),
          })
        } catch {
          /* skip an unreadable item rather than dropping the whole export */
        }
      }
    }
    const payload = buildExportPayload(this.cfg, media, includesWallpapers)
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `dsh-glass-theme-${new Date().toISOString().slice(0, 10)}.json`
    anchor.rel = 'noopener'
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1500)
    this.notify('aqua.noticeExported')
    } catch {
      this.notify('aqua.noticeExportFailed')
    }
  }

  async importConfig(raw: string): Promise<{ ok: boolean; error?: string }> {
    const parsed = parseExportPayload(raw)
    if ('error' in parsed) {
      const key = parsed.error === 'version' ? 'aqua.noticeImportVersion' : 'aqua.noticeImportInvalid'
      this.notify(key)
      return { ok: false, error: parsed.error }
    }
    const mapping = new Map<string, string>()
    for (const item of parsed.media) {
      try {
        const blob = dataUrlToBlob(item.data)
        const meta = await saveMedia({
          name: item.name,
          kind: item.kind,
          mime: item.mime,
          blob,
          createdAt: item.createdAt,
        } as Parameters<typeof saveMedia>[0])
        mapping.set(item.id, meta.id)
      } catch {
        /* corrupted media entry: skip and let the ref validation clear it */
      }
    }
    const available = await listMedia()
    const validIds = new Set([...available.map(item => item.id), ...mapping.values()])
    const config = cloneConfig(parsed.config)
    const remap = (ref: string): string => {
      if (!ref.startsWith('media:')) return ref
      const oldId = ref.slice(6)
      const mapped = mapping.get(oldId)
      if (mapped !== undefined) return `media:${mapped}`
      return validIds.has(oldId) ? ref : ''
    }
    for (const key of ['light', 'dark'] as const) {
      config[key].wallpaper = remap(config[key].wallpaper)
    }
    if (config.background === 'wallpaper' && schemeFor(config, this.dark).wallpaper === '') {
      config.background = 'fluid'
    }
    this.pushUndo('aqua.undoImport')
    this.cfg = normalizeConfig(config, DEFAULT_CONFIG)
    this.persistConfig()
    this.media = available
    this.mediaLoaded = true
    this.ctxMediaChanged()
    this.afterConfigChange()
    void requestPersistentStorage()
    this.notify('aqua.noticeImported')
    return { ok: true }
  }

  /* ------------------------------------------------------------------ *
   * Slideshow
   * ------------------------------------------------------------------ */

  private stopSlideshow(): void {
    if (this.slideshowTimer !== undefined) {
      window.clearInterval(this.slideshowTimer)
      this.slideshowTimer = undefined
    }
  }

  private isLibraryRef(ref: string): boolean {
    return ref.startsWith('media:') && this.media.some(item => `media:${item.id}` === ref)
  }

  private pickNextSlideshowRef(): string | undefined {
    if (this.media.length === 0) return undefined
    const current = this.currentScheme().wallpaper
    const candidates = this.media.filter(item => `media:${item.id}` !== current)
    if (candidates.length === 0) return `media:${this.media[0].id}`
    if (this.cfg.slideshow.shuffle) {
      return `media:${candidates[Math.floor(Math.random() * candidates.length)].id}`
    }
    const currentIndex = this.media.findIndex(item => `media:${item.id}` === current)
    if (currentIndex < 0) return `media:${this.media[0].id}`
    for (let step = 1; step < this.media.length; step += 1) {
      const item = this.media[(currentIndex + step) % this.media.length]
      if (`media:${item.id}` !== current) return `media:${item.id}`
    }
    return candidates[0] === undefined ? undefined : `media:${candidates[0].id}`
  }

  private syncSlideshow(): void {
    this.stopSlideshow()
    if (this.slideshowGuard) return
    this.emit('slideshow', this.getSlideshowState())
    if (!this.mounted || !this.enabled || !this.cfg.slideshow.enabled) return
    if (this.media.length === 0) return
    if (!this.isLibraryRef(this.currentScheme().wallpaper)) {
      const ref = this.pickNextSlideshowRef()
      if (ref === undefined) return
      const next = cloneConfig(this.cfg)
      this.patchSchemes(next, 'current', { wallpaper: ref })
      next.background = 'wallpaper'
      this.slideshowGuard = true
      try {
        this.cfg = normalizeConfig(next, DEFAULT_CONFIG)
        this.persistConfig()
        this.afterConfigChange()
      } finally {
        this.slideshowGuard = false
      }
      this.syncSlideshow()
      return
    }
    if (this.media.length > 1) {
      this.slideshowTimer = window.setInterval(() => {
        if (!document.hidden) this.advanceSlideshow(false)
      }, this.cfg.slideshow.intervalSec * 1000)
    }
    this.emit('slideshow', this.getSlideshowState())
  }

  private advanceSlideshow(manual: boolean): void {
    if (!this.mounted) return
    const ref = this.pickNextSlideshowRef()
    if (ref === undefined || ref === this.currentScheme().wallpaper) return
    const next = cloneConfig(this.cfg)
    this.patchSchemes(next, 'current', { wallpaper: ref })
    next.background = 'wallpaper'
    this.commitConfig(next, manual ? { undoLabel: 'aqua.undoWallpaper' } : {})
  }

  nextSlideshow(): void {
    if (this.cfg.slideshow.enabled) this.advanceSlideshow(true)
  }

  /* ------------------------------------------------------------------ *
   * Performance policy
   * ------------------------------------------------------------------ */

  private computePerformance(): AquaPerformanceState {
    const configured = this.cfg.performance
    let effective = configured
    let reason: AquaPerfReason = 'configured'
    let suspended = false
    if (document.hidden) {
      effective = 'saver'
      reason = 'hidden'
      suspended = true
    } else if (this.reducedMotion) {
      effective = 'saver'
      reason = 'reduced-motion'
    } else if (this.batteryLow) {
      effective = 'saver'
      reason = 'battery'
    } else if (this.fpsSlow) {
      effective = 'saver'
      reason = 'fps'
    } else if (this.blurred && configured === 'original') {
      effective = 'balanced'
      reason = 'blur'
    }
    return {
      configured,
      effective,
      reason,
      suspended,
      fpsSlow: this.fpsSlow,
      batteryLow: this.batteryLow,
      blurred: this.blurred,
    }
  }

  private updatePerfState(apply: boolean): void {
    const next = this.computePerformance()
    if (samePerformance(next, this.perfState)) return
    this.perfState = next
    if (apply && this.mounted) {
      this.applySettings()
      this.syncEffects()
    }
    this.emit('performance', { ...next })
  }

  private setupBattery(): void {
    const nav = navigator as NavigatorWithBattery
    if (typeof nav.getBattery !== 'function') return
    void nav.getBattery().then((battery) => {
      if (this.disposed) return
      const update = (): void => {
        const low = !battery.charging && battery.level <= 0.2
        if (low === this.batteryLow) return
        this.batteryLow = low
        if (low) this.cancelFpsProbe()
        this.updatePerfState(true)
        if (!low) this.startFpsProbe()
      }
      update()
      battery.addEventListener('levelchange', update)
      battery.addEventListener('chargingchange', update)
      this.batteryCleanup = () => {
        battery.removeEventListener('levelchange', update)
        battery.removeEventListener('chargingchange', update)
      }
    }).catch(() => {
      /* Battery Status API is optional. */
    })
  }

  private startFpsProbe(): void {
    this.cancelFpsProbe()
    if (!this.mounted || !this.enabled || this.cfg.performance === 'saver') return
    if (this.reducedMotion || this.blurred || document.hidden || this.fpsSlow) return
    let frames = 0
    const started = performance.now()
    const tick = (now: number): void => {
      if (!this.mounted || this.blurred || document.hidden) {
        this.fpsRaf = undefined
        return
      }
      frames += 1
      if (now - started < 2500) {
        this.fpsRaf = requestAnimationFrame(tick)
        return
      }
      this.fpsRaf = undefined
      if (frames < 40) {
        this.fpsSlow = true
        this.updatePerfState(true)
        this.notifyOnce('fps-slow', 'aqua.noticePerformanceSaver')
        this.fpsTimer = window.setTimeout(() => {
          this.fpsSlow = false
          this.updatePerfState(true)
          this.startFpsProbe()
        }, 90_000)
      } else {
        this.fpsTimer = window.setTimeout(() => { this.startFpsProbe() }, 180_000)
      }
    }
    this.fpsRaf = requestAnimationFrame(tick)
  }

  private cancelFpsProbe(): void {
    if (this.fpsRaf !== undefined) {
      cancelAnimationFrame(this.fpsRaf)
      this.fpsRaf = undefined
    }
    if (this.fpsTimer !== undefined) {
      window.clearTimeout(this.fpsTimer)
      this.fpsTimer = undefined
    }
  }

  /* ------------------------------------------------------------------ *
   * CSS / DOM application
   * ------------------------------------------------------------------ */

  private currentScheme(): AquaScheme {
    return schemeFor(this.cfg, this.dark)
  }

  private wallpaperInfo(ref: string): { kind: 'image' | 'video' | 'missing' | 'unknown', item?: StoredMediaMeta } {
    if (ref === '') return { kind: 'missing' }
    if (ref.startsWith('media:')) {
      const item = this.media.find(entry => entry.id === ref.slice(6))
      if (item === undefined) return { kind: this.mediaLoaded ? 'missing' : 'unknown' }
      return { kind: item.kind, item }
    }
    if (ref.startsWith('data:video/') || ref.startsWith('idb:') || ref.startsWith('fsa:')) return { kind: 'video' }
    if (ref.startsWith('data:image/')) return { kind: 'image' }
    return { kind: 'image' }
  }

  private applySettings(): void {
    const s = this.settings
    const perf = this.perfState
    const style = document.documentElement.style
    // Balanced keeps the glass material but stops sampling a large blur when
    // the window/GPU is under pressure. Power saver drops blur in CSS.
    const effectiveBlur = perf.effective === 'balanced' ? Math.min(s.blur, 8) : s.blur
    style.setProperty('--dsh-aqua-blur', `${effectiveBlur}px`)
    style.setProperty('--dsh-aqua-frost', String(Math.min(s.frost / 50, 1.4)))
    style.setProperty('--dsh-aqua-surface-frost', String(Math.min((s.frost + 20) / 50, 1.4)))
    const glowHue = ((s.fluidHue + HUE_BASE) % 360 + 360) % 360
    style.setProperty('--dsh-aqua-spot-color', this.dark
      ? `hsla(${glowHue}, 90%, 62%, 0.17)`
      : `hsla(${glowHue}, 90%, 45%, 0.16)`)
    style.setProperty('--dsh-aqua-wallpaper-blur', `${s.wallpaperBlur}px`)
    style.setProperty('--dsh-aqua-wallpaper-frost', String(s.wallpaperFrost / 100))
    style.setProperty('--dsh-aqua-video-blur', `${s.videoBlur}px`)
    style.setProperty('--dsh-aqua-video-dim', String(((100 - s.videoBrightness) / 100) * 0.65))
    style.setProperty('--dsh-aqua-brightness-black', String(this.dark ? Math.max(0, (50 - s.bgBrightness) / 50) : 0))
    style.setProperty('--dsh-aqua-brightness-white', String(this.dark ? 0 : Math.max(0, (s.bgBrightness - 50) / 50)))
    style.setProperty('--dsh-aqua-wallpaper-fit', s.wallpaperFit)
    style.setProperty('--dsh-aqua-wallpaper-focus', `${s.wallpaperFocusX}% ${s.wallpaperFocusY}%`)
    style.setProperty('--dsh-aqua-saturation', String(s.saturation / 100))
    style.setProperty('--dsh-aqua-vignette', String((s.vignette / 100) * 0.72))

    const root = document.documentElement
    const compat = s.mode === 'compat'
    const focus = s.focusMode
    const readability = focus ? 'strong' : s.readability
    root.toggleAttribute('data-dsh-float', !compat)
    root.toggleAttribute('data-dsh-compat', compat)
    root.setAttribute(PERFORMANCE_ATTRIBUTE, perf.effective)
    root.setAttribute(PERFORMANCE_REASON_ATTRIBUTE, perf.reason)
    root.setAttribute(READABILITY_ATTRIBUTE, readability)
    root.toggleAttribute(FOCUS_ATTRIBUTE, focus)
    const spotlightOn = !compat && s.spotlight && perf.effective === 'original' && !focus && readability === 'off'
    root.toggleAttribute(SPOTLIGHT_ATTRIBUTE, spotlightOn)
    const pressOn = !compat && s.press && perf.effective !== 'saver' && !focus && readability === 'off'
    root.toggleAttribute(PRESS_ATTRIBUTE, pressOn)

    const ambient = document.querySelector<HTMLElement>('[data-dsh-aqua-ambient]')
    if (ambient !== null) {
      ambient.dataset.background = s.background
      ambient.dataset.critters = s.critters && perf.effective !== 'saver' && !focus && readability !== 'strong' ? 'on' : 'off'
    }
    const ref = s.wallpaper
    const info = this.wallpaperInfo(ref)
    const layer = document.querySelector<HTMLElement>('[data-dsh-aqua-wallpaper-layer]')
    if (layer !== null) {
      layer.dataset.background = s.background
      layer.dataset.media = info.kind === 'video' ? 'video' : 'image'
    }
    const valid = info.kind === 'image' || info.kind === 'video'
    const wallpaperOn = s.background === 'wallpaper' && ref !== '' && valid
    root.toggleAttribute('data-dsh-aqua-wallpaper', wallpaperOn)
    if (wallpaperOn) root.setAttribute('data-dsh-aqua-media', info.kind === 'video' ? 'video' : 'image')
    else root.removeAttribute('data-dsh-aqua-media')
    if (s.background === 'wallpaper' && ref !== '' && info.kind === 'missing') this.notifyMissing(ref)
    this.syncWallpaperMedia(wallpaperOn, ref, info.kind === 'video', s.background)
  }

  private notifyMissing(ref: string): void {
    const token = `missing:${ref}`
    if (this.notified.has(token)) return
    this.notified.add(token)
    this.notify('aqua.noticeMediaMissing')
  }

  private revokeObjectUrl(): void {
    if (this.objectUrl !== undefined) {
      URL.revokeObjectURL(this.objectUrl)
      this.objectUrl = undefined
    }
    this.objectUrlRef = undefined
  }

  private clearMediaElements(): void {
    const img = document.querySelector<HTMLImageElement>('[data-dsh-aqua-wallpaper-img]')
    if (img !== null) img.removeAttribute('src')
    const video = document.querySelector<HTMLVideoElement>('[data-dsh-aqua-wallpaper-video]')
    if (video !== null) {
      video.pause()
      video.removeAttribute('src')
      video.load()
    }
  }

  private syncWallpaperMedia(active: boolean, ref: string, isVideo: boolean, _background: 'fluid' | 'wallpaper'): void {
    const key = active ? `${isVideo ? 'v' : 'i'}:${ref}` : ''
    if (key === this.mediaKey) {
      if (active && isVideo) {
        if (this.objectUrl !== undefined && this.objectUrlRef === ref) this.attachVideoUrl(this.objectUrl)
        else if (ref.startsWith('data:video/')) this.attachVideoUrl(ref)
      }
      return
    }
    this.mediaKey = key
    this.mediaSeq += 1
    this.clearMediaElements()
    this.revokeObjectUrl()
    if (!active) {
      this.setVideoState('none')
      return
    }
    if (!isVideo) {
      this.setVideoState('none')
      const img = document.querySelector<HTMLImageElement>('[data-dsh-aqua-wallpaper-img]')
      if (ref.startsWith('data:image/')) {
        if (img !== null) img.src = ref
        return
      }
      void this.beginMediaLoad(ref, false, this.mediaSeq)
      return
    }
    this.setVideoState('loading')
    if (ref.startsWith('data:video/')) {
      this.attachVideoUrl(ref)
      return
    }
    void this.beginMediaLoad(ref, true, this.mediaSeq)
  }

  private async beginMediaLoad(ref: string, isVideo: boolean, seq: number): Promise<void> {
    let blob: Blob | null = null
    let needsPermission = false
    try {
      if (ref.startsWith('media:')) {
        const item = await getMedia(ref.slice(6))
        blob = item?.blob ?? null
      } else if (ref.startsWith('idb:')) {
        blob = await loadVideoBlob(ref.slice(4))
      } else if (ref.startsWith('fsa:')) {
        const handle = await loadVideoHandle()
        if (handle === null) {
          blob = null
        } else {
          let permission: PermissionState = await handle.queryPermission({ mode: 'read' }).catch(() => 'prompt' as PermissionState)
          if (permission !== 'granted') {
            needsPermission = true
          } else {
            const file = await handle.getFile()
            blob = file
          }
        }
      }
    } catch {
      blob = null
    }
    if (seq !== this.mediaSeq) return
    if (needsPermission) {
      this.setVideoState('needs-auth')
      this.notifyOnce('video-auth', 'aqua.noticeVideoAuth')
      return
    }
    if (blob === null) {
      if (isVideo) this.setVideoState('missing')
      this.notifyMissing(ref)
      return
    }
    const url = URL.createObjectURL(blob)
    this.objectUrl = url
    this.objectUrlRef = ref
    if (isVideo) {
      this.attachVideoUrl(url)
    } else {
      const img = document.querySelector<HTMLImageElement>('[data-dsh-aqua-wallpaper-img]')
      if (img !== null) img.src = url
    }
  }

  private attachVideoUrl(url: string): void {
    const video = document.querySelector<HTMLVideoElement>('[data-dsh-aqua-wallpaper-video]')
    if (video === null) return
    if (video.getAttribute('src') !== url) {
      video.pause()
      video.setAttribute('src', url)
      video.load()
    }
    this.configureWallpaperVideo(video)
  }

  private configureWallpaperVideo(video: HTMLVideoElement): void {
    video.loop = true
    video.muted = true
    video.defaultMuted = true
    video.playsInline = true
    video.setAttribute('aria-hidden', 'true')
    if (!this.mounted
      || !this.enabled
      || !this.mediaKey.startsWith('v:')
      || this.perfState.suspended
      || this.perfState.effective === 'saver') {
      if (!video.paused) video.pause()
      if (this.mediaKey.startsWith('v:')) this.setVideoState('paused')
      return
    }
    if (!video.paused && !video.ended) {
      this.setVideoState('playing')
      return
    }
    const key = this.mediaKey
    void video.play().then(() => {
      if (this.mediaKey === key) this.setVideoState('playing')
    }).catch(() => {
      if (this.mediaKey !== key) return
      this.setVideoState('error')
      this.notifyOnce('video-blocked', 'aqua.noticeVideoBlocked')
    })
  }

  private setVideoState(next: AquaVideoState): void {
    if (this.videoState === next) return
    this.videoState = next
    this.emit('video', next)
  }

  private applyTokens(): void {
    const base = this.settings.mode === 'compat' ? COMPAT_TOKEN_OVERRIDES : AQUA_TOKEN_OVERRIDES
    const accent = accentOverrides(this.settings.accent, this.settings.accentHue)
    const tokens = (Object.keys(accent).length === 0 ? base : { ...base, ...accent }) as ThemeTokenOverrides
    this.tokenDisposer?.()
    this.tokenDisposer = this.ctx.theme.overrideTokens(OVERRIDE_SOURCE, tokens)
  }

  /* ------------------------------------------------------------------ *
   * Effects
   * ------------------------------------------------------------------ */

  private applyFluidPalettes(): void {
    this.mainFluid?.setParams(this.fluidParams())
  }

  private fluidParams(): FluidParams {
    return {
      ...SITE_FLUID_PARAMS,
      ...fluidToneColors(this.dark, this.settings.fluidHue, this.settings.fluidDepth),
      splatter: this.settings.splatter / 100,
    }
  }

  private fluidQuality(): FluidQuality {
    return this.perfState.effective === 'balanced'
      ? { fps: 24, dprCap: 1, swirlScale: 0.65, paused: false }
      : { fps: 30, dprCap: 1.5, swirlScale: 1, paused: false }
  }

  private syncFluid(): void {
    if (!this.mounted || !this.enabled) {
      this.teardownFluid()
      return
    }
    const hasWallpaper = this.settings.background === 'wallpaper' && this.settings.wallpaper !== ''
    if (this.perfState.effective === 'saver' || hasWallpaper) {
      this.teardownFluid()
      return
    }
    if (this.mainFluid === undefined && !this.fluidUnavailable) {
      const canvas = document.querySelector<HTMLCanvasElement>('[data-dsh-aqua-fluid-canvas]')
      if (canvas !== null) {
        try {
          this.mainFluid = attachFluidShader(canvas, this.fluidParams())
          this.interactionDisposer = attachFluidInteractions({ main: this.mainFluid, mainCanvas: canvas })
        } catch {
          this.fluidUnavailable = true
          this.mainFluid = undefined
          this.interactionDisposer = undefined
        }
      }
    }
    if (this.mainFluid === undefined) return
    this.mainFluid.setQuality(this.fluidQuality())
    this.applyFluidPalettes()
  }

  private teardownFluid(): void {
    this.interactionDisposer?.()
    this.interactionDisposer = undefined
    this.mainFluid?.dispose()
    this.mainFluid = undefined
  }

  private syncWhale(): void {
    const allowed = this.mounted
      && this.enabled
      && this.settings.whale
      && this.perfState.effective !== 'saver'
      && !this.settings.focusMode
      && (this.settings.focusMode ? 'strong' : this.settings.readability) !== 'strong'
    if (!allowed) {
      this.whaleHandle?.dispose()
      this.whaleHandle = undefined
      this.whalePerf = ''
      return
    }
    const perf = this.perfState.effective
    if (this.whaleHandle !== undefined) {
      if (this.whalePerf === perf) {
        this.whaleHandle.setDark(this.dark)
        return
      }
      this.whaleHandle.dispose()
      this.whaleHandle = undefined
    }
    const ambient = document.querySelector<HTMLElement>('[data-dsh-aqua-ambient]')
    if (ambient === null) return
    this.whaleHandle = mountWhale(ambient, this.dark, perf === 'balanced'
      ? { fps: 24, dprCap: 1, particleStride: 2 }
      : { fps: 30, dprCap: 1.5, particleStride: 1 })
    this.whalePerf = perf
  }

  private syncMesh(): void {
    const allowed = this.mounted
      && this.enabled
      && this.settings.mesh
      && this.perfState.effective === 'original'
      && !this.settings.focusMode
      && this.settings.readability === 'off'
    if (!allowed) {
      this.meshHandle?.dispose()
      this.meshHandle = undefined
      return
    }
    if (this.meshHandle !== undefined) return
    const ambient = document.querySelector<HTMLElement>('[data-dsh-aqua-ambient]')
    if (ambient !== null) this.meshHandle = mountMesh(ambient)
  }

  private syncSpotlightFeed(): void {
    const allowed = this.mounted
      && this.enabled
      && this.settings.spotlight
      && this.perfState.effective === 'original'
      && !this.settings.focusMode
      && this.settings.readability === 'off'
      && this.settings.mode === 'mica'
    if (!allowed) {
      this.spotlightDisposer?.()
      this.spotlightDisposer = undefined
      return
    }
    if (this.spotlightDisposer !== undefined) return
    this.spotlightDisposer = startSpotlight()
  }

  private syncEffects(): void {
    if (!this.mounted) return
    this.syncFluid()
    this.syncWhale()
    this.syncMesh()
    this.syncSpotlightFeed()
  }

  /* ------------------------------------------------------------------ *
   * Mount / unmount
   * ------------------------------------------------------------------ */

  private mount(): void {
    if (this.mounted) return
    this.mounted = true
    this.fluidUnavailable = false
    document.documentElement.setAttribute(AQUA_ATTRIBUTE, '')
    ensureAmbientScene()
    ensurePageFades()
    this.reducedMotion = this.readReducedMotion()
    this.updatePerfState(false)
    this.settings = effectiveSettings(this.cfg, this.dark)
    this.applySettings()
    this.applyTokens()
    if (this.seamDisposer === undefined) this.seamDisposer = startSeamStamper()
    this.syncEffects()
    this.syncSlideshow()
    this.startFpsProbe()
  }

  private unmount(): void {
    if (!this.mounted) return
    this.mounted = false
    this.cancelFpsProbe()
    this.stopSlideshow()
    this.mediaKey = ''
    this.mediaSeq += 1
    this.revokeObjectUrl()
    this.clearMediaElements()
    if (this.videoState !== 'none') this.setVideoState('inactive')
    this.spotlightDisposer?.()
    this.spotlightDisposer = undefined
    this.whaleHandle?.dispose()
    this.whaleHandle = undefined
    this.whalePerf = ''
    this.meshHandle?.dispose()
    this.meshHandle = undefined
    this.tokenDisposer?.()
    this.tokenDisposer = undefined
    this.teardownFluid()
    this.seamDisposer?.()
    this.seamDisposer = undefined
    removeAmbientScene()
    removePageFades()
    const root = document.documentElement
    root.removeAttribute(AQUA_ATTRIBUTE)
    root.removeAttribute('data-dsh-float')
    root.removeAttribute('data-dsh-compat')
    root.removeAttribute(PERFORMANCE_ATTRIBUTE)
    root.removeAttribute(PERFORMANCE_REASON_ATTRIBUTE)
    root.removeAttribute(READABILITY_ATTRIBUTE)
    root.removeAttribute(FOCUS_ATTRIBUTE)
    root.removeAttribute('data-dsh-aqua-wallpaper')
    root.removeAttribute('data-dsh-aqua-media')
    root.removeAttribute(SPOTLIGHT_ATTRIBUTE)
    root.removeAttribute(PRESS_ATTRIBUTE)
  }
}
