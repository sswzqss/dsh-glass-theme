/**
 * Offline unit tests for the DOM-free parts of the theme: settings validation,
 * legacy migration, presets, export/import envelopes and accent derivation.
 * The TypeScript entry is bundled in-memory with esbuild so the suite runs on
 * Node 20+ without a transpiler flag or a global test runner dependency.
 */
import assert from 'node:assert/strict'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const bundled = await build({
  entryPoints: [path.join(root, 'src/client/theme-schema.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node20',
  write: false,
  logLevel: 'silent',
})
const schema = await import(
  'data:text/javascript;base64,' + Buffer.from(bundled.outputFiles[0].text).toString('base64')
)

test('defaults are stable and normalization clamps unsafe input', () => {
  const config = schema.normalizeConfig({
    blur: 999,
    frost: -10,
    mode: 'unknown',
    performance: 'turbo',
    readability: 'extreme',
    accent: 'not-a-color',
    slideshow: { enabled: true, intervalSec: 1, shuffle: 'yes' },
    light: { fluidHue: 999, saturation: 500, splatter: -5, vignette: 150, wallpaperFocusX: -4, wallpaperFit: 'stretch' },
    dark: { bgBrightness: 'not-a-number', saturation: 'not-a-number', wallpaperBlur: 100 },
  }, schema.DEFAULT_CONFIG)
  assert.equal(config.blur, 40)
  assert.equal(config.frost, 0)
  assert.equal(config.mode, 'mica')
  assert.equal(config.performance, 'original')
  assert.equal(config.readability, 'off')
  assert.equal(config.accent, 'blue')
  assert.deepEqual(config.slideshow, { enabled: true, intervalSec: 10, shuffle: false })
  assert.equal(config.light.fluidHue, 360)
  assert.equal(config.light.saturation, 200)
  assert.equal(config.light.splatter, 0)
  assert.equal(config.light.vignette, 100)
  assert.equal(config.light.wallpaperFocusX, 0)
  assert.equal(config.light.wallpaperFit, 'cover')
  assert.equal(config.dark.bgBrightness, schema.DEFAULT_SCHEME.bgBrightness)
  assert.equal(config.dark.saturation, schema.DEFAULT_SCHEME.saturation)
  assert.equal(config.dark.splatter, schema.DEFAULT_SCHEME.splatter)
  assert.equal(config.dark.vignette, schema.DEFAULT_SCHEME.vignette)
  assert.equal(config.dark.wallpaperBlur, 40)
})

test('legacy flat settings migrate into both schemes', () => {
  const config = schema.normalizeConfig({
    fluidHue: 123,
    fluidDepth: 44,
    saturation: 125,
    splatter: 40,
    vignette: 30,
    bgBrightness: 70,
    wallpaper: 'data:image/png;base64,AAAA',
    wallpaperBlur: 9,
  }, schema.DEFAULT_CONFIG)
  for (const scheme of [config.light, config.dark]) {
    assert.equal(scheme.fluidHue, 123)
    assert.equal(scheme.fluidDepth, 44)
    assert.equal(scheme.saturation, 125)
    assert.equal(scheme.splatter, 40)
    assert.equal(scheme.vignette, 30)
    assert.equal(scheme.bgBrightness, 70)
    assert.equal(scheme.wallpaper, 'data:image/png;base64,AAAA')
    assert.equal(scheme.wallpaperBlur, 9)
  }
})

test('stored config parsing rejects future versions and unreadable data', () => {
  assert.equal(schema.parseStoredConfig(null), null)
  assert.equal(schema.parseStoredConfig('{nope'), null)
  assert.equal(schema.parseStoredConfig(JSON.stringify({ version: 3, settings: {} })), null)
  const parsed = schema.parseStoredConfig(JSON.stringify({
    version: 2,
    settings: { blur: 17, accent: 'cyan', light: { fluidHue: 201 } },
  }))
  assert.equal(parsed.blur, 17)
  assert.equal(parsed.accent, 'cyan')
  assert.equal(parsed.light.fluidHue, 201)
})

test('presets keep wallpapers, slideshow and upload quality', () => {
  const start = schema.cloneConfig(schema.DEFAULT_CONFIG)
  start.light.wallpaper = 'media:light-id'
  start.dark.wallpaper = 'media:dark-id'
  start.slideshow = { enabled: true, intervalSec: 90, shuffle: true }
  start.mediaQuality = 'high'
  start.whale = false

  const next = schema.applyPreset(start, 'deepsea')
  assert.equal(next.preset, 'deepsea')
  assert.equal(next.light.wallpaper, 'media:light-id')
  assert.equal(next.dark.wallpaper, 'media:dark-id')
  assert.deepEqual(next.slideshow, start.slideshow)
  assert.equal(next.mediaQuality, 'high')
  assert.equal(next.whale, true)
  assert.equal(next.blur, 24)
  assert.equal(next.readability, 'normal')
  assert.equal(next.light.fluidHue, 212)
  assert.equal(next.dark.fluidHue, 200)
  assert.equal(next.light.saturation, 116)
  assert.equal(next.light.splatter, 38)
  assert.equal(next.light.vignette, 28)
  assert.equal(next.dark.vignette, 32)

  const contrast = schema.applyPreset(next, 'contrast')
  assert.equal(contrast.preset, 'contrast')
  assert.equal(contrast.readability, 'strong')
  assert.equal(contrast.whale, false)
  assert.equal(contrast.light.wallpaper, 'media:light-id')
  assert.equal(contrast.light.saturation, 88)
  assert.equal(contrast.light.splatter, 0)
  assert.equal(contrast.dark.vignette, 24)
})

test('export and import envelopes round-trip and reject bad payloads', () => {
  const config = schema.cloneConfig(schema.DEFAULT_CONFIG)
  config.accent = 'rose'
  config.readability = 'strong'
  config.light.wallpaper = 'media:abc'
  config.light.saturation = 135
  config.light.splatter = 55
  config.light.vignette = 30
  const media = [{
    id: 'abc',
    name: 'wallpaper.png',
    kind: 'image',
    mime: 'image/png',
    createdAt: 1234,
    data: 'data:image/png;base64,AAAA',
  }]
  const now = new Date('2026-12-31T12:00:00Z')
  const exported = schema.buildExportPayload(config, media, true, now)
  assert.equal(exported.kind, schema.AQUA_EXPORT_KIND)
  assert.equal(exported.version, schema.AQUA_EXPORT_VERSION)
  assert.equal(exported.exportedAt, now.toISOString())
  assert.equal(exported.includesWallpapers, true)
  assert.equal(exported.wallpapers.length, 1)

  const parsed = schema.parseExportPayload(JSON.stringify(exported))
  assert.ok(!('error' in parsed))
  assert.deepEqual(parsed.config, config)
  assert.deepEqual(parsed.media, media)
  assert.equal(parsed.includesWallpapers, true)

  const noMedia = schema.buildExportPayload(config, media, false, now)
  assert.deepEqual(noMedia.wallpapers, [])
  const parsedNoMedia = schema.parseExportPayload(JSON.stringify(noMedia))
  assert.ok(!('error' in parsedNoMedia))
  assert.equal(parsedNoMedia.includesWallpapers, false)
  assert.deepEqual(parsedNoMedia.media, [])

  assert.deepEqual(schema.parseExportPayload('{bad'), { error: 'invalid' })
  assert.deepEqual(schema.parseExportPayload(JSON.stringify({ ...exported, kind: 'other' })), { error: 'invalid' })
  assert.deepEqual(schema.parseExportPayload(JSON.stringify({ ...exported, version: 99 })), { error: 'version' })
  const malformedMedia = schema.parseExportPayload(JSON.stringify({
    ...exported,
    wallpapers: [media[0], { id: 'drop', name: 'x', kind: 'audio', data: '' }, 'not-an-object'],
  }))
  assert.ok(!('error' in malformedMedia))
  assert.deepEqual(malformedMedia.media, media)
})

test('accent overrides preserve the default blue and derive safe hues', () => {
  assert.deepEqual(schema.accentOverrides('blue', 123), {})
  const custom = schema.accentOverrides('custom', 380)
  assert.equal(custom['--dsw-alias-brand-primary-new-colorprimary-new-color'].light, 'hsl(20 64% 45%)')
  assert.equal(custom['--dsw-alias-brand-primary-new-colorprimary-new-color'].dark, 'hsl(20 70% 68%)')
  const violet = schema.accentOverrides('violet', 0)
  assert.equal(violet['--dsw-alias-button-primary-fill'].light, 'hsl(266 64% 45%)')
  assert.equal(violet['--dsw-alias-button-primary-fill'].dark, 'hsl(266 56% 50%)')
  const fallback = schema.accentOverrides('custom', Number.NaN)
  assert.match(fallback['--dsw-alias-brand-primary-new-colorprimary-new-color'].light, /^hsl\(217 /)
})

test('effective settings follow the active scheme', () => {
  const config = schema.cloneConfig(schema.DEFAULT_CONFIG)
  config.light.fluidHue = 40
  config.dark.fluidHue = 220
  assert.equal(schema.effectiveSettings(config, false).fluidHue, 40)
  assert.equal(schema.effectiveSettings(config, true).fluidHue, 220)
})
