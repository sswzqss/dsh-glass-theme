/**
 * Pure Aqua settings model: versioned defaults, migration/validation, scene
 * presets and accent-token derivation. No DOM, storage or React access lives
 * here so the migration and export path can be unit-tested in Node.
 */

export type AquaMode = 'mica' | 'compat'
export type AquaBackground = 'fluid' | 'wallpaper'
export type AquaFit = 'cover' | 'contain'
export type AquaPerformance = 'original' | 'balanced' | 'saver'
export type AquaReadability = 'off' | 'normal' | 'strong'
export type AquaAccent = 'blue' | 'cyan' | 'violet' | 'rose' | 'amber' | 'green' | 'custom'
export type AquaPresetId = 'original' | 'minimal' | 'deepsea' | 'contrast' | 'custom'
export type AquaMediaQuality = 'compact' | 'high' | 'original'
export type AquaMediaKind = 'image' | 'video'

const MODES: readonly AquaMode[] = ['mica', 'compat']
const BACKGROUNDS: readonly AquaBackground[] = ['fluid', 'wallpaper']
const FITS: readonly AquaFit[] = ['cover', 'contain']
const PERFORMANCES: readonly AquaPerformance[] = ['original', 'balanced', 'saver']
const READABILITIES: readonly AquaReadability[] = ['off', 'normal', 'strong']
const ACCENTS: readonly AquaAccent[] = ['blue', 'cyan', 'violet', 'rose', 'amber', 'green', 'custom']
const PRESETS: readonly AquaPresetId[] = ['original', 'minimal', 'deepsea', 'contrast', 'custom']
const QUALITIES: readonly AquaMediaQuality[] = ['compact', 'high', 'original']

/** Per-scheme appearance values. Both light and dark are stored independently. */
export interface AquaScheme {
  fluidHue: number
  fluidDepth: number
  /** Background colour saturation, 0–200 (100 = neutral). */
  saturation: number
  /** Extra ink-like splashes in the fluid renderer, 0–100. */
  splatter: number
  /** Edge darkening over the backdrop, 0–100. */
  vignette: number
  bgBrightness: number
  /** `media:<id>` for the library, or a legacy `data:` / `idb:` / `fsa:` reference. */
  wallpaper: string
  wallpaperBlur: number
  wallpaperFrost: number
  videoBlur: number
  videoBrightness: number
  wallpaperFit: AquaFit
  wallpaperFocusX: number
  wallpaperFocusY: number
}

export interface AquaSlideshow {
  enabled: boolean
  intervalSec: number
  shuffle: boolean
}

/** The durable configuration written to localStorage. */
export interface AquaConfig {
  mode: AquaMode
  blur: number
  frost: number
  background: AquaBackground
  whale: boolean
  critters: boolean
  mesh: boolean
  spotlight: boolean
  press: boolean
  performance: AquaPerformance
  readability: AquaReadability
  focusMode: boolean
  dualScheme: boolean
  accent: AquaAccent
  accentHue: number
  preset: AquaPresetId
  mediaQuality: AquaMediaQuality
  slideshow: AquaSlideshow
  light: AquaScheme
  dark: AquaScheme
}

/** Live settings view: the config plus the values effective for the current scheme. */
export interface AquaSettings extends AquaConfig {
  fluidHue: number
  fluidDepth: number
  saturation: number
  splatter: number
  vignette: number
  bgBrightness: number
  wallpaper: string
  wallpaperBlur: number
  wallpaperFrost: number
  videoBlur: number
  videoBrightness: number
  wallpaperFit: AquaFit
  wallpaperFocusX: number
  wallpaperFocusY: number
}

export const AQUA_CONFIG_KEY = 'dsh.ui-aqua.settings.v2'
export const AQUA_CONFIG_VERSION = 2
export const AQUA_EXPORT_KIND = 'dsh-glass-theme-export'
export const AQUA_EXPORT_VERSION = 2
export const DEFAULT_SCHEME: AquaScheme = {
  fluidHue: 320,
  fluidDepth: 25,
  saturation: 100,
  splatter: 0,
  vignette: 0,
  bgBrightness: 50,
  wallpaper: '',
  wallpaperBlur: 0,
  wallpaperFrost: 0,
  videoBlur: 6,
  videoBrightness: 45,
  wallpaperFit: 'cover',
  wallpaperFocusX: 50,
  wallpaperFocusY: 50,
}

export const DEFAULT_CONFIG: AquaConfig = {
  mode: 'mica',
  blur: 20,
  frost: 7,
  background: 'fluid',
  whale: true,
  critters: true,
  mesh: true,
  spotlight: true,
  press: true,
  performance: 'original',
  readability: 'off',
  focusMode: false,
  dualScheme: false,
  accent: 'blue',
  accentHue: 217,
  preset: 'original',
  mediaQuality: 'compact',
  slideshow: { enabled: false, intervalSec: 45, shuffle: false },
  light: { ...DEFAULT_SCHEME },
  dark: { ...DEFAULT_SCHEME },
}

export const AQUA_PRESET_IDS: readonly Exclude<AquaPresetId, 'custom'>[] = ['original', 'minimal', 'deepsea', 'contrast']

/** Presets change the atmosphere and effects; wallpaper files and library stay untouched. */
type PresetSpec = Omit<Partial<AquaConfig>, 'light' | 'dark'> & {
  dark?: Partial<AquaScheme>
  light?: Partial<AquaScheme>
}

const PRESET_SPECS: Record<Exclude<AquaPresetId, 'custom'>, PresetSpec> = {
  original: {},
  minimal: {
    blur: 14,
    frost: 5,
    background: 'fluid',
    whale: false,
    critters: false,
    mesh: false,
    spotlight: false,
    press: false,
    performance: 'balanced',
    readability: 'normal',
    focusMode: false,
    dualScheme: false,
    accent: 'cyan',
    accentHue: 190,
    light: { fluidHue: 195, fluidDepth: 40, saturation: 92, splatter: 0, vignette: 0, bgBrightness: 50 },
    dark: { fluidHue: 200, fluidDepth: 35, saturation: 92, splatter: 0, vignette: 0, bgBrightness: 50 },
  },
  deepsea: {
    blur: 24,
    frost: 10,
    background: 'fluid',
    whale: true,
    critters: true,
    mesh: true,
    spotlight: true,
    press: true,
    performance: 'balanced',
    readability: 'normal',
    focusMode: false,
    dualScheme: false,
    accent: 'cyan',
    accentHue: 205,
    light: { fluidHue: 212, fluidDepth: 25, saturation: 116, splatter: 38, vignette: 28, bgBrightness: 42 },
    dark: { fluidHue: 200, fluidDepth: 10, saturation: 116, splatter: 38, vignette: 32, bgBrightness: 36 },
  },
  contrast: {
    blur: 16,
    frost: 20,
    background: 'fluid',
    whale: false,
    critters: false,
    mesh: false,
    spotlight: false,
    press: false,
    performance: 'balanced',
    readability: 'strong',
    focusMode: false,
    dualScheme: false,
    accent: 'blue',
    accentHue: 217,
    light: { fluidHue: 215, fluidDepth: 35, saturation: 88, splatter: 0, vignette: 18, bgBrightness: 50 },
    dark: { fluidHue: 215, fluidDepth: 20, saturation: 88, splatter: 0, vignette: 24, bgBrightness: 50 },
  },
}

/** JSON-safe export envelope, usable both with and without wallpaper bytes. */
export interface AquaExportMedia {
  id: string
  name: string
  kind: AquaMediaKind
  mime: string
  createdAt: number
  data: string
}

export interface AquaExportPayload {
  kind: typeof AQUA_EXPORT_KIND
  version: typeof AQUA_EXPORT_VERSION
  exportedAt: string
  includesWallpapers: boolean
  settings: AquaConfig
  wallpapers: AquaExportMedia[]
}

/** Minimal shape of the pre-2.0 flat localStorage settings. */
export interface LegacyAquaSettings {
  mode?: unknown
  blur?: unknown
  frost?: unknown
  fluidHue?: unknown
  fluidDepth?: unknown
  bgBrightness?: unknown
  saturation?: unknown
  splatter?: unknown
  vignette?: unknown
  background?: unknown
  wallpaper?: unknown
  whale?: unknown
  critters?: unknown
  mesh?: unknown
  spotlight?: unknown
  press?: unknown
  wallpaperBlur?: unknown
  wallpaperFrost?: unknown
  videoBlur?: unknown
  videoBrightness?: unknown
}

/** Preset ids safe for UI iteration. */
export const AQUA_PRESETS: readonly { id: Exclude<AquaPresetId, 'custom'>, zh: string, en: string }[] = [
  { id: 'original', zh: '原版云母', en: 'Original Mica' },
  { id: 'minimal', zh: '极简轻量', en: 'Minimal Lite' },
  { id: 'deepsea', zh: '深色潜水', en: 'Deep Sea' },
  { id: 'contrast', zh: '高对比阅读', en: 'High Contrast' },
]

export const AQUA_ACCENTS: readonly { id: AquaAccent, hue: number, zh: string, en: string }[] = [
  { id: 'blue', hue: 217, zh: '海蓝', en: 'Sea blue' },
  { id: 'cyan', hue: 190, zh: '青蓝', en: 'Cyan' },
  { id: 'violet', hue: 266, zh: '紫罗兰', en: 'Violet' },
  { id: 'rose', hue: 338, zh: '玫瑰', en: 'Rose' },
  { id: 'amber', hue: 35, zh: '琥珀', en: 'Amber' },
  { id: 'green', hue: 150, zh: '松绿', en: 'Pine' },
  { id: 'custom', hue: 217, zh: '自定义', en: 'Custom' },
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asNumber(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : value === 'true' ? true : value === 'false' ? false : fallback
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? value as T : fallback
}

export function normalizeScheme(raw: unknown, fallback: AquaScheme = DEFAULT_SCHEME): AquaScheme {
  const r = isRecord(raw) ? raw : {}
  return {
    fluidHue: asNumber(r.fluidHue, fallback.fluidHue, 0, 360),
    fluidDepth: asNumber(r.fluidDepth, fallback.fluidDepth, 0, 100),
    saturation: asNumber(r.saturation, fallback.saturation, 0, 200),
    splatter: asNumber(r.splatter, fallback.splatter, 0, 100),
    vignette: asNumber(r.vignette, fallback.vignette, 0, 100),
    bgBrightness: asNumber(r.bgBrightness, fallback.bgBrightness, 0, 100),
    wallpaper: asString(r.wallpaper, fallback.wallpaper),
    wallpaperBlur: asNumber(r.wallpaperBlur, fallback.wallpaperBlur, 0, 40),
    wallpaperFrost: asNumber(r.wallpaperFrost, fallback.wallpaperFrost, 0, 100),
    videoBlur: asNumber(r.videoBlur, fallback.videoBlur, 0, 40),
    videoBrightness: asNumber(r.videoBrightness, fallback.videoBrightness, 0, 100),
    wallpaperFit: asEnum(r.wallpaperFit, FITS, fallback.wallpaperFit),
    wallpaperFocusX: asNumber(r.wallpaperFocusX, fallback.wallpaperFocusX, 0, 100),
    wallpaperFocusY: asNumber(r.wallpaperFocusY, fallback.wallpaperFocusY, 0, 100),
  }
}

function legacyScheme(raw: Record<string, unknown>): Partial<AquaScheme> {
  const out: Partial<AquaScheme> = {}
  const numericKeys = ['fluidHue', 'fluidDepth', 'saturation', 'splatter', 'vignette', 'bgBrightness', 'wallpaperBlur', 'wallpaperFrost', 'videoBlur', 'videoBrightness'] as const
  for (const key of numericKeys) {
    if (raw[key] !== undefined) out[key] = raw[key] as number
  }
  if (raw.wallpaper !== undefined) out.wallpaper = asString(raw.wallpaper)
  return out
}

/**
 * Validate a stored or imported config. Handles both v2 nested config and the
 * old flat legacy shape, clamping every number and enum to its safe range.
 */
export function normalizeConfig(raw: unknown, fallback: AquaConfig = DEFAULT_CONFIG): AquaConfig {
  const r = isRecord(raw) ? raw : {}
  const legacy = legacyScheme(r)
  const hasLegacy = Object.keys(legacy).length > 0
  const baseLight = hasLegacy ? normalizeScheme({ ...fallback.light, ...legacy }, fallback.light) : fallback.light
  const baseDark = hasLegacy ? normalizeScheme({ ...fallback.dark, ...legacy }, fallback.dark) : fallback.dark
  const light = isRecord(r.light) ? normalizeScheme(r.light, baseLight) : baseLight
  const dark = isRecord(r.dark) ? normalizeScheme(r.dark, baseDark) : baseDark
  const slideshowRaw = isRecord(r.slideshow) ? r.slideshow : {}
  return {
    mode: asEnum(r.mode, MODES, fallback.mode),
    blur: asNumber(r.blur, fallback.blur, 0, 40),
    frost: asNumber(r.frost, fallback.frost, 0, 100),
    background: asEnum(r.background, BACKGROUNDS, fallback.background),
    whale: asBoolean(r.whale, fallback.whale),
    critters: asBoolean(r.critters, fallback.critters),
    mesh: asBoolean(r.mesh, fallback.mesh),
    spotlight: asBoolean(r.spotlight, fallback.spotlight),
    press: asBoolean(r.press, fallback.press),
    performance: asEnum(r.performance, PERFORMANCES, fallback.performance),
    readability: asEnum(r.readability, READABILITIES, fallback.readability),
    focusMode: asBoolean(r.focusMode, fallback.focusMode),
    dualScheme: asBoolean(r.dualScheme, fallback.dualScheme),
    accent: asEnum(r.accent, ACCENTS, fallback.accent),
    accentHue: asNumber(r.accentHue, fallback.accentHue, 0, 360),
    preset: asEnum(r.preset, PRESETS, fallback.preset),
    mediaQuality: asEnum(r.mediaQuality, QUALITIES, fallback.mediaQuality),
    slideshow: {
      enabled: asBoolean(slideshowRaw.enabled, fallback.slideshow.enabled),
      intervalSec: asNumber(slideshowRaw.intervalSec, fallback.slideshow.intervalSec, 10, 600),
      shuffle: asBoolean(slideshowRaw.shuffle, fallback.slideshow.shuffle),
    },
    light,
    dark,
  }
}

/** Strip runtime-only helpers and return the durable v2 config. */
export function toStoredConfig(config: AquaConfig): AquaConfig {
  return {
    mode: config.mode,
    blur: config.blur,
    frost: config.frost,
    background: config.background,
    whale: config.whale,
    critters: config.critters,
    mesh: config.mesh,
    spotlight: config.spotlight,
    press: config.press,
    performance: config.performance,
    readability: config.readability,
    focusMode: config.focusMode,
    dualScheme: config.dualScheme,
    accent: config.accent,
    accentHue: config.accentHue,
    preset: config.preset,
    mediaQuality: config.mediaQuality,
    slideshow: { ...config.slideshow },
    light: { ...config.light },
    dark: { ...config.dark },
  }
}

export function cloneConfig(config: AquaConfig): AquaConfig {
  return toStoredConfig(config)
}

export function schemeFor(config: AquaConfig, dark: boolean): AquaScheme {
  return dark ? config.dark : config.light
}

/** Project the config into the live shape with the current scheme's values. */
export function effectiveSettings(config: AquaConfig, dark: boolean): AquaSettings {
  const scheme = schemeFor(config, dark)
  return { ...toStoredConfig(config), ...scheme }
}

/** Apply a built-in scene preset. Media choices, slideshow and upload quality are preserved. */
export function applyPreset(config: AquaConfig, id: Exclude<AquaPresetId, 'custom'>): AquaConfig {
  const spec = PRESET_SPECS[id]
  const next = normalizeConfig({ ...DEFAULT_CONFIG, ...spec, preset: id }, DEFAULT_CONFIG)
  // Wallpaper selections are media, not atmosphere: keep both scheme refs and
  // the slideshow so switching scenes never detaches the user's library choice.
  next.light.wallpaper = config.light.wallpaper
  next.dark.wallpaper = config.dark.wallpaper
  next.slideshow = { ...config.slideshow }
  next.mediaQuality = config.mediaQuality
  next.preset = id
  return next
}

/**
 * Parse a v2 settings record. Returns null when the string is unreadable or
 * carries an unsupported future version; older shapes are normalised.
 */
export function parseStoredConfig(raw: string | null): AquaConfig | null {
  if (raw === null || raw.trim() === '') return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (isRecord(parsed) && typeof parsed.version === 'number' && parsed.version > AQUA_CONFIG_VERSION) return null
    const body = isRecord(parsed) && 'settings' in parsed ? parsed.settings : parsed
    return normalizeConfig(body, DEFAULT_CONFIG)
  } catch {
    return null
  }
}

/** Parse an export envelope and validate the envelope before any blob handling. */
export function parseExportPayload(raw: string): { config: AquaConfig, media: AquaExportMedia[], includesWallpapers: boolean } | { error: 'invalid' | 'version' } {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || parsed.kind !== AQUA_EXPORT_KIND) return { error: 'invalid' }
    if (parsed.version !== AQUA_EXPORT_VERSION) return { error: 'version' }
    if (!isRecord(parsed.settings)) return { error: 'invalid' }
    const media: AquaExportMedia[] = []
    if (Array.isArray(parsed.wallpapers)) {
      for (const item of parsed.wallpapers) {
        if (!isRecord(item)) continue
        if (typeof item.id !== 'string' || typeof item.name !== 'string' || typeof item.data !== 'string') continue
        if (item.kind !== 'image' && item.kind !== 'video') continue
        media.push({
          id: item.id,
          name: item.name,
          kind: item.kind,
          mime: asString(item.mime, item.kind === 'video' ? 'video/mp4' : 'image/jpeg'),
          createdAt: asNumber(item.createdAt, Date.now(), 0, Number.MAX_SAFE_INTEGER),
          data: item.data,
        })
      }
    }
    return {
      config: normalizeConfig(parsed.settings, DEFAULT_CONFIG),
      media,
      includesWallpapers: parsed.includesWallpapers === true,
    }
  } catch {
    return { error: 'invalid' }
  }
}

/** Build a downloadable export envelope after media bytes have been collected. */
export function buildExportPayload(
  config: AquaConfig,
  media: AquaExportMedia[],
  includesWallpapers: boolean,
  now: Date = new Date(),
): AquaExportPayload {
  return {
    kind: AQUA_EXPORT_KIND,
    version: AQUA_EXPORT_VERSION,
    exportedAt: now.toISOString(),
    includesWallpapers,
    settings: toStoredConfig(config),
    wallpapers: includesWallpapers ? media : [],
  }
}

/**
 * Accent overrides. `blue` returns nothing so the shipped palette stays
 * byte-for-byte identical; other accents only retint interactive tokens.
 */
export function accentOverrides(accent: AquaAccent, accentHue: number): Record<string, { light: string, dark: string }> {
  if (accent === 'blue') return {}
  const preset = AQUA_ACCENTS.find(item => item.id === accent)
  const h = accent === 'custom' ? ((Number.isFinite(accentHue) ? accentHue : 217) % 360 + 360) % 360 : (preset?.hue ?? 217)
  const lightPrimary = `hsl(${h} 64% 45%)`
  const lightHover = `hsl(${h} 68% 54%)`
  const lightInk = `hsl(${h} 72% 86%)`
  const darkPrimary = `hsl(${h} 70% 68%)`
  const darkHover = `hsl(${h} 72% 76%)`
  const darkTertiary = `hsl(${h} 42% 20%)`
  return {
    '--dsw-alias-brand-primary-new-colorprimary-new-color': { light: lightPrimary, dark: darkPrimary },
    '--dsw-alias-label-primary-bluish': { light: lightPrimary, dark: lightInk },
    '--dsw-alias-state-business-primary': { light: lightPrimary, dark: darkPrimary },
    '--dsw-alias-state-business-tertiary': { light: `hsl(${h} 62% 91%)`, dark: darkTertiary },
    '--dsw-alias-button-primary-fill': { light: lightPrimary, dark: `hsl(${h} 56% 50%)` },
    '--dsw-alias-button-primary-hover': { light: lightHover, dark: `hsl(${h} 62% 59%)` },
    '--dsw-alias-button-primary-dimmed': { light: `hsl(${h} 62% 92%)`, dark: '#162130' },
    '--dsw-alias-button-info-fill': { light: lightPrimary, dark: darkPrimary },
    '--dsw-alias-button-info-hover': { light: lightHover, dark: darkHover },
    '--dsw-specific-sidebar-nav-item-active-accent': { light: lightPrimary, dark: darkPrimary },
    '--dsw-specific-sidebar-nav-item-active': { light: `hsl(${h} 60% 91%)`, dark: darkTertiary },
    '--dsw-alias-interactive-bg-hover': { light: `hsla(${h}, 70%, 48%, 0.08)`, dark: `hsla(${h}, 75%, 70%, 0.1)` },
    '--dsw-alias-interactive-bg-hover-accent': { light: `hsla(${h}, 70%, 48%, 0.14)`, dark: `hsla(${h}, 75%, 70%, 0.2)` },
    '--dsw-alias-interactive-bg-active': { light: `hsla(${h}, 70%, 48%, 0.2)`, dark: `hsla(${h}, 75%, 70%, 0.26)` },
    '--dsw-alias-scrollbar-bg-l1': { light: `hsla(${h}, 70%, 48%, 0.28)`, dark: `hsla(${h}, 75%, 70%, 0.28)` },
    '--dsw-alias-scrollbar-bg-l2': { light: `hsla(${h}, 70%, 48%, 0.4)`, dark: `hsla(${h}, 75%, 70%, 0.36)` },
    '--dsw-alias-scrollbar-hover-l1': { light: `hsla(${h}, 70%, 48%, 0.5)`, dark: `hsla(${h}, 75%, 70%, 0.44)` },
    '--dsw-alias-scrollbar-hover-l2': { light: `hsla(${h}, 70%, 48%, 0.6)`, dark: `hsla(${h}, 75%, 70%, 0.52)` },
  }
}
