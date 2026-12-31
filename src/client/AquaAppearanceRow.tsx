/**
 * Aqua workbench registered into the General settings section
 * (`settings.general.item`, right under Appearance). The four tabs separate
 * the frequent appearance controls from the wallpaper library, scene/scene
 * automation, and maintenance tools while every write still lands on the live
 * layer. Nothing renders while the master switch in Plugins is off.
 */
import { useEffect, useRef, useState } from 'react'
import type { PropsLocale, PropsRuntime, PropsStore } from '@deepseek-ai/dsh-client-ui-slots'
import { CheckIcon16 } from './icons.tsx'
// Type-only: pulls the `settings.general.item` SlotMap merge.
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import { Knob, Segmented } from './AquaControls.tsx'
import {
  AQUA_ACCENTS,
  AQUA_PRESETS,
  type AquaAccent,
  type AquaMediaQuality,
  type AquaPerformance,
  type AquaPresetId,
  type AquaReadability,
  type AquaScheme,
  type AquaSlideshow,
  type AquaVideoState,
} from './types.ts'
import {
  MediaPrepareError,
  prepareImageFile,
  prepareVideoFile,
  type PreparedMedia,
} from './media-utils.ts'
import { getMedia, type StoredMediaMeta } from './wallpaper-store.ts'
import type { createAquaRowStore } from './settings-store.ts'
import css from './AquaAppearanceRow.module.css'

/** Which color scheme a scheme-scoped write targets. */
export type SchemeScope = 'current' | 'light' | 'dark'

/** Injected business face: every workbench write except the master switch. */
export interface AquaAppearanceRowInjected {
  setMode: (value: 'mica' | 'compat') => void
  setBlur: (value: number) => void
  setFrost: (value: number) => void
  setBackground: (value: 'fluid' | 'wallpaper') => void
  setScheme: (scope: SchemeScope, patch: Partial<AquaScheme>) => void
  setWallpaper: (value: string, scope: SchemeScope) => void
  setAccent: (accent: AquaAccent, hue?: number) => void
  setDualScheme: (value: boolean) => void
  setWhale: (value: boolean) => void
  setCritters: (value: boolean) => void
  setMesh: (value: boolean) => void
  setSpotlight: (value: boolean) => void
  setPress: (value: boolean) => void
  setPerformance: (value: AquaPerformance) => void
  setReadability: (value: AquaReadability) => void
  setFocusMode: (value: boolean) => void
  setMediaQuality: (value: AquaMediaQuality) => void
  setSlideshow: (patch: Partial<AquaSlideshow>) => void
  applyPreset: (id: Exclude<AquaPresetId, 'custom'>) => void
  undo: () => void
  resetDefaults: () => void
  addMedia: (media: PreparedMedia) => Promise<StoredMediaMeta | null>
  removeMedia: (id: string) => Promise<void>
  useWallpaper: (id: string, scope: SchemeScope) => void
  authorizeVideo: () => Promise<boolean>
  exportConfig: (includesWallpapers: boolean) => Promise<void>
  importConfig: (raw: string) => Promise<{ ok: boolean, error?: string }>
  nextSlideshow: () => void
}

/** Full component props: runtime share + store share + locale seat + injected face. */
export type AquaAppearanceRowComponentProps =
  PropsRuntime<'settings.general.item'> & PropsStore<ReturnType<typeof createAquaRowStore>>
  & PropsLocale<'settings.aqua'> & AquaAppearanceRowInjected

type TabId = 'appearance' | 'wallpaper' | 'scene' | 'advanced'
type Tx = (key: string) => string
type SchemeTab = 'light' | 'dark'

interface DraftMedia {
  media: PreparedMedia
  previewUrl: string
  originalSize: number
  size: number
}

interface PrepState {
  phase: 'idle' | 'preparing' | 'ready' | 'saving' | 'error'
  name: string
  kind: 'image' | 'video'
  draft?: DraftMedia
  error?: string
}

const TABS: readonly { id: TabId, labelKey: string }[] = [
  { id: 'appearance', labelKey: 'aqua.tabAppearance' },
  { id: 'wallpaper', labelKey: 'aqua.tabWallpaper' },
  { id: 'scene', labelKey: 'aqua.tabScene' },
  { id: 'advanced', labelKey: 'aqua.tabAdvanced' },
]

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB'
  if (bytes >= 1024 * 1024) {
    const mb = bytes / (1024 * 1024)
    return `${mb >= 10 ? mb.toFixed(0) : mb.toFixed(1)} MB`
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function formatDuration(seconds: number | undefined): string {
  if (seconds === undefined || !Number.isFinite(seconds)) return ''
  const total = Math.max(0, Math.round(seconds))
  const minutes = Math.floor(total / 60)
  const rest = total % 60
  return `${minutes}:${String(rest).padStart(2, '0')}`
}

function prepareErrorKey(error: unknown): string {
  if (error instanceof MediaPrepareError) {
    switch (error.code) {
      case 'unsupported': return 'aqua.errUnsupported'
      case 'too_large': return 'aqua.errTooLarge'
      case 'decode_failed': return 'aqua.errDecode'
      case 'encode_failed': return 'aqua.errEncode'
    }
  }
  return 'aqua.errPrepare'
}

function SwitchRow(props: { label: string, checked: boolean, onChange: (value: boolean) => void, tx: Tx }) {
  const { label, checked, onChange, tx } = props
  return (
    <div className={css.row}>
      <span className={css.rowLabel}>{label}</span>
      <button
        type="button"
        className={checked ? css.toggleOn : css.toggle}
        aria-pressed={checked}
        onClick={() => { onChange(!checked) }}
      >
        <span className={css.check}>{checked && <CheckIcon16 />}</span>
        {checked ? tx('aqua.enable') : tx('aqua.disable')}
      </button>
    </div>
  )
}

function MediaThumb(props: { id: string, kind: 'image' | 'video' }) {
  const { id, kind } = props
  const [url, setUrl] = useState<string | undefined>(undefined)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    let created: string | undefined
    void getMedia(id).then((item) => {
      if (!alive) return
      if (item !== null) {
        created = URL.createObjectURL(item.blob)
        setUrl(created)
      } else {
        setFailed(true)
      }
    }).catch(() => { if (alive) setFailed(true) })
    return () => {
      alive = false
      if (created !== undefined) URL.revokeObjectURL(created)
    }
  }, [id])
  if (failed) return <div className={css.tileMissing} aria-hidden="true">!</div>
  if (url === undefined) return <div className={css.tileLoading} aria-hidden="true" />
  if (kind === 'video') {
    return <video className={css.tilePreviewVideo} src={url} muted playsInline preload="metadata" aria-hidden="true" />
  }
  return <img className={css.tilePreviewImg} src={url} alt="" aria-hidden="true" />
}

function MediaTile(props: {
  meta: StoredMediaMeta
  selected: boolean
  tx: Tx
  onUse: (id: string) => void
  onRemove: (id: string) => Promise<void>
}) {
  const { meta, selected, tx, onUse, onRemove } = props
  const [confirming, setConfirming] = useState(false)
  useEffect(() => {
    if (!confirming) return
    const timer = window.setTimeout(() => { setConfirming(false) }, 3200)
    return () => { window.clearTimeout(timer) }
  }, [confirming])
  return (
    <div className={selected ? css.tileSelected : css.tile}>
      <button type="button" className={css.tilePreview} onClick={() => { onUse(meta.id) }} title={tx('aqua.useAsWallpaper')}>
        <MediaThumb id={meta.id} kind={meta.kind} />
        {meta.kind === 'video' && (
          <span className={css.videoBadge}>{formatDuration(meta.duration) || 'VIDEO'}</span>
        )}
        {selected && <span className={css.selectedBadge}>{tx('aqua.inUse')}</span>}
      </button>
      <div className={css.tileMeta}>
        <div className={css.tileName} title={meta.name}>{meta.name}</div>
        <div className={css.tileSub}>
          {meta.kind === 'image' && meta.width !== undefined && meta.height !== undefined
            ? `${meta.width}×${meta.height} · `
            : ''}
          {formatBytes(meta.size)}
        </div>
      </div>
      <div className={css.tileActions}>
        <button
          type="button"
          className={css.smallButton}
          onClick={() => { onUse(meta.id) }}
          disabled={selected}
        >
          {selected ? tx('aqua.applied') : tx('aqua.useAsWallpaper')}
        </button>
        <button
          type="button"
          className={confirming ? css.smallDangerArmed : css.smallDanger}
          onClick={() => {
            if (confirming) {
              setConfirming(false)
              void onRemove(meta.id)
            } else {
              setConfirming(true)
            }
          }}
        >
          {confirming ? tx('aqua.confirmDelete') : tx('aqua.delete')}
        </button>
      </div>
    </div>
  )
}

/**
 * Render the Aqua appearance workbench.
 * @param props - composed slot props.
 * @returns the General section row.
 */
export function AquaAppearanceRow(props: AquaAppearanceRowComponentProps) {
  const tx = props.t as unknown as Tx
  const {
    useStore, setMode, setBlur, setFrost, setBackground, setScheme, setWallpaper,
    setAccent, setDualScheme, setWhale, setCritters, setMesh, setSpotlight, setPress,
    setPerformance, setReadability, setFocusMode, setMediaQuality, setSlideshow,
    applyPreset, undo, resetDefaults, addMedia, removeMedia, useWallpaper,
    authorizeVideo, exportConfig, importConfig, nextSlideshow,
  } = props

  const enabled = useStore(s => s.enabled)
  const dark = useStore(s => s.dark)
  const mode = useStore(s => s.mode)
  const blur = useStore(s => s.blur)
  const frost = useStore(s => s.frost)
  const background = useStore(s => s.background)
  const whale = useStore(s => s.whale)
  const critters = useStore(s => s.critters)
  const mesh = useStore(s => s.mesh)
  const spotlight = useStore(s => s.spotlight)
  const press = useStore(s => s.press)
  const colorSchemes = useStore(s => s.colorSchemes)
  const currentScheme = useStore(s => s.currentScheme)
  const dualScheme = useStore(s => s.dualScheme)
  const preset = useStore(s => s.preset)
  const accent = useStore(s => s.accent)
  const accentHue = useStore(s => s.accentHue)
  const performance = useStore(s => s.performance)
  const readability = useStore(s => s.readability)
  const focusMode = useStore(s => s.focusMode)
  const media = useStore(s => s.media)
  const mediaQuality = useStore(s => s.mediaQuality)
  const slideshow = useStore(s => s.slideshow)
  const undoState = useStore(s => s.undo)
  const notice = useStore(s => s.notice)
  const videoState = useStore(s => s.videoState)

  const [tab, setTab] = useState<TabId>('appearance')
  const [schemeTab, setSchemeTab] = useState<SchemeTab | null>(null)
  const [dismissedNotice, setDismissedNotice] = useState(0)
  const [prep, setPrep] = useState<PrepState>({ phase: 'idle', name: '', kind: 'image' })
  const [dragOver, setDragOver] = useState(false)
  const [exporting, setExporting] = useState(false)
  const imageInputRef = useRef<HTMLInputElement | null>(null)
  const videoInputRef = useRef<HTMLInputElement | null>(null)
  const importInputRef = useRef<HTMLInputElement | null>(null)
  const previewUrlRef = useRef<string | undefined>(undefined)
  const prepSeqRef = useRef(0)
  const sourceFileRef = useRef<File | undefined>(undefined)
  const retryApplyRef = useRef(false)

  const activeSchemeTab: SchemeTab = schemeTab ?? currentScheme
  const scope: SchemeScope = dualScheme ? activeSchemeTab : 'current'
  const targetScheme = dualScheme ? colorSchemes[activeSchemeTab] : colorSchemes[currentScheme]
  const schemeIsDark = dualScheme ? activeSchemeTab === 'dark' : dark
  const editingInactive = dualScheme && activeSchemeTab !== currentScheme

  const targetWallpaper = targetScheme.wallpaper
  const targetMedia = media.find(item => `media:${item.id}` === targetWallpaper)
  const targetLegacyVideo = targetWallpaper.startsWith('data:video/')
    || targetWallpaper.startsWith('idb:')
    || targetWallpaper.startsWith('fsa:')
  const targetKind: 'image' | 'video' | 'none' = targetMedia?.kind
    ?? (targetLegacyVideo ? 'video' : (targetWallpaper !== '' && !targetWallpaper.startsWith('media:') ? 'image' : 'none'))
  const targetIsActive = !dualScheme || activeSchemeTab === currentScheme
  const targetVisible = targetIsActive && background === 'wallpaper'

  const releasePreview = (): void => {
    if (previewUrlRef.current !== undefined) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = undefined
    }
  }

  useEffect(() => () => { releasePreview() }, [])

  useEffect(() => {
    if (notice === null) return
    const timer = window.setTimeout(() => { setDismissedNotice(notice.id) }, 6500)
    return () => { window.clearTimeout(timer) }
  }, [notice, dismissedNotice])

  const discardDraft = (): void => {
    prepSeqRef.current += 1
    releasePreview()
    sourceFileRef.current = undefined
    retryApplyRef.current = false
    setPrep({ phase: 'idle', name: '', kind: 'image' })
  }

  const handleFile = (file: File | undefined): void => {
    if (file === undefined) return
    sourceFileRef.current = undefined
    const mimeKind: 'image' | 'video' | null = file.type.startsWith('image/')
      ? 'image'
      : (file.type.startsWith('video/') ? 'video' : null)
    // Files dropped from some Windows folders arrive with an empty MIME type,
    // so fall back to the extension before rejecting a perfectly valid file.
    const extension = file.name.toLowerCase()
    const extensionKind: 'image' | 'video' | null = /\.(avif|bmp|gif|jpe?g|png|svg|webp)$/.test(extension)
      ? 'image'
      : (/\.(m4v|mkv|mov|mp4|ogv|webm)$/.test(extension) ? 'video' : null)
    const kind = mimeKind ?? extensionKind
    if (kind === null) {
      discardDraft()
      setPrep({ phase: 'error', name: file.name, kind: 'image', error: 'aqua.errUnsupported' })
      return
    }
    sourceFileRef.current = file
    const seq = prepSeqRef.current + 1
    prepSeqRef.current = seq
    releasePreview()
    setPrep({ phase: 'preparing', name: file.name, kind })
    void (async () => {
      try {
        const prepared = kind === 'image'
          ? await prepareImageFile(file, mediaQuality)
          : await prepareVideoFile(file)
        if (prepSeqRef.current !== seq) return
        const previewUrl = URL.createObjectURL(prepared.blob)
        previewUrlRef.current = previewUrl
        setPrep({
          phase: 'ready',
          name: file.name,
          kind,
          draft: { media: prepared, previewUrl, originalSize: file.size, size: prepared.blob.size },
        })
      } catch (error) {
        if (prepSeqRef.current !== seq) return
        setPrep({ phase: 'error', name: file.name, kind, error: prepareErrorKey(error) })
      }
    })()
  }

  const applyDraft = (applyAsWallpaper: boolean): void => {
    const draft = prep.draft
    if (draft === undefined) return
    retryApplyRef.current = applyAsWallpaper
    setPrep(previous => ({ ...previous, phase: 'saving' }))
    void (async () => {
      const meta = await addMedia(draft.media)
      if (meta === null) {
        // Keep the draft preview and the original file so the user can choose
        // a compact re-encode without being sent back to the file picker.
        setPrep({ phase: 'error', name: prep.name, kind: prep.kind, draft, error: 'aqua.errSave' })
        return
      }
      if (applyAsWallpaper) useWallpaper(meta.id, scope)
      releasePreview()
      sourceFileRef.current = undefined
      retryApplyRef.current = false
      setPrep({ phase: 'idle', name: '', kind: 'image' })
    })()
  }

  const retryCompact = (): void => {
    const file = sourceFileRef.current
    if (file === undefined || prep.kind !== 'image') return
    const seq = prepSeqRef.current + 1
    prepSeqRef.current = seq
    releasePreview()
    setPrep({ phase: 'saving', name: file.name, kind: 'image' })
    void (async () => {
      try {
        const prepared = await prepareImageFile(file, 'compact')
        if (prepSeqRef.current !== seq) return
        const meta = await addMedia(prepared)
        if (prepSeqRef.current !== seq) return
        if (meta === null) {
          setPrep({ phase: 'error', name: file.name, kind: 'image', error: 'aqua.errSaveCompact' })
          return
        }
        if (retryApplyRef.current) useWallpaper(meta.id, scope)
        sourceFileRef.current = undefined
        retryApplyRef.current = false
        setPrep({ phase: 'idle', name: '', kind: 'image' })
      } catch (error) {
        if (prepSeqRef.current !== seq) return
        setPrep({ phase: 'error', name: file.name, kind: 'image', error: prepareErrorKey(error) })
      }
    })()
  }

  const startExport = (includesWallpapers: boolean): void => {
    if (exporting) return
    setExporting(true)
    void exportConfig(includesWallpapers).catch(() => undefined).finally(() => { setExporting(false) })
  }

  const bgMin = schemeIsDark ? 0 : 50
  const bgMax = schemeIsDark ? 50 : 100
  const bgValue = targetScheme.bgBrightness
  const bgDisplay = Math.min(bgMax, Math.max(bgMin, bgValue))
  const visibleNotice = notice !== null && notice.id !== dismissedNotice ? notice : null

  if (!enabled) return null

  const requiredAccent = (accent: AquaAccent): void => {
    setAccent(accent, accent === 'custom' ? accentHue : undefined)
  }

  return (
    <div className={css.group}>
      <div className={css.head}>
        <div className={css.headText}>
          <div className={css.headTitle}>{tx('aqua.workbenchTitle')}</div>
          <div className={css.headHint}>{tx('aqua.workbenchHint')}</div>
        </div>
        <div className={css.headActions}>
          <button
            type="button"
            className={css.ghostButton}
            onClick={undo}
            disabled={!undoState.available}
            title={undoState.available ? tx('aqua.undo') : tx('aqua.undoUnavailable')}
          >
            {tx('aqua.undo')}
          </button>
          <button type="button" className={css.ghostButton} onClick={resetDefaults}>
            {tx('aqua.reset')}
          </button>
        </div>
      </div>

      <div className={css.tabs} role="tablist" aria-label={tx('aqua.workbenchTitle')}>
        {TABS.map(item => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={tab === item.id ? css.tabActive : css.tab}
            onClick={() => { setTab(item.id) }}
          >
            {tx(item.labelKey)}
          </button>
        ))}
      </div>

      {visibleNotice !== null && (
        <div className={css.notice} role="status">
          <span>{tx(visibleNotice.key)}</span>
          <button
            type="button"
            className={css.noticeClose}
            aria-label={tx('aqua.dismiss')}
            onClick={() => { setDismissedNotice(visibleNotice.id) }}
          >
            ×
          </button>
        </div>
      )}

      {tab === 'appearance' && (
        <>
          <section className={css.section}>
            <div className={css.sectionHead}>
              <div className={css.subTitle}>{tx('aqua.colorSchemeGroup')}</div>
              {dualScheme && (
                <Segmented<SchemeTab>
                  label={tx('aqua.schemeEdit')}
                  value={activeSchemeTab}
                  options={[
                    { id: 'light', label: tx('aqua.schemeLight') },
                    { id: 'dark', label: tx('aqua.schemeDark') },
                  ]}
                  onSelect={(value) => { setSchemeTab(value) }}
                />
              )}
            </div>
            <div className={css.controls}>
              <div className={css.row}>
                <span className={css.rowLabel}>{tx('aqua.dualScheme')}</span>
                <button
                  type="button"
                  className={dualScheme ? css.toggleOn : css.toggle}
                  aria-pressed={dualScheme}
                  onClick={() => {
                    const next = !dualScheme
                    setDualScheme(next)
                    setSchemeTab(next ? currentScheme : null)
                  }}
                >
                  <span className={css.check}>{dualScheme && <CheckIcon16 />}</span>
                  {dualScheme ? tx('aqua.enable') : tx('aqua.disable')}
                </button>
              </div>
              <div className={css.knobHint}>
                {tx(dualScheme ? 'aqua.dualSchemeHintOn' : 'aqua.dualSchemeHintOff')}
              </div>
              {editingInactive && (
                <div className={css.statusBanner}>{tx('aqua.editingInactiveHint')}</div>
              )}
            </div>
          </section>

          <section className={css.section}>
            <div className={css.subTitle}>{tx('aqua.mode')}</div>
            <div className={css.controls}>
              <Segmented
                label={tx('aqua.mode')}
                value={mode}
                options={[
                  { id: 'mica', label: tx('aqua.modeMica') },
                  { id: 'compat', label: tx('aqua.modeCompat') },
                ]}
                onSelect={setMode}
              />
              {mode === 'mica' && (
                <>
                  <div className={css.subTitle}>{tx('aqua.materialGroup')}</div>
                  <Knob label={tx('aqua.blur')} value={blur} min={0} max={40} step={0.5} unit="px" onChange={setBlur} />
                  <Knob label={tx('aqua.frost')} value={frost} min={0} max={100} step={1} unit="%" onChange={setFrost} />
                </>
              )}
            </div>
          </section>

          <section className={css.section}>
            <div className={css.subTitle}>{tx('aqua.background')}</div>
            <div className={css.controls}>
              <Segmented
                label={tx('aqua.background')}
                value={background}
                options={[
                  { id: 'fluid', label: tx('aqua.backgroundFluid') },
                  { id: 'wallpaper', label: tx('aqua.backgroundWallpaper') },
                ]}
                onSelect={setBackground}
              />
              <Knob
                label={tx('aqua.saturation')}
                value={targetScheme.saturation}
                min={0}
                max={200}
                step={1}
                unit="%"
                onChange={(value) => { setScheme(scope, { saturation: value }) }}
              />
              {background === 'fluid' && (
                <>
                  <Knob
                    label={tx('aqua.fluidHue')}
                    value={targetScheme.fluidHue}
                    min={0}
                    max={360}
                    step={1}
                    unit="°"
                    onChange={(value) => { setScheme(scope, { fluidHue: value }) }}
                  />
                  <Knob
                    label={tx('aqua.fluidDepth')}
                    value={targetScheme.fluidDepth}
                    min={0}
                    max={100}
                    step={1}
                    unit="%"
                    onChange={(value) => { setScheme(scope, { fluidDepth: value }) }}
                  />
                  <Knob
                    label={tx('aqua.splatter')}
                    value={targetScheme.splatter}
                    min={0}
                    max={100}
                    step={1}
                    unit="%"
                    onChange={(value) => { setScheme(scope, { splatter: value }) }}
                  />
                </>
              )}
              <Knob
                label={tx('aqua.vignette')}
                value={targetScheme.vignette}
                min={0}
                max={100}
                step={1}
                unit="%"
                onChange={(value) => { setScheme(scope, { vignette: value }) }}
              />
              <Knob
                label={tx('aqua.bgBrightness')}
                value={bgDisplay}
                min={bgMin}
                max={bgMax}
                step={1}
                unit="%"
                onChange={(value) => { setScheme(scope, { bgBrightness: value }) }}
              />
              <div className={css.knobHint}>
                {tx(schemeIsDark ? 'aqua.bgBrightnessHintDark' : 'aqua.bgBrightnessHintLight')}
              </div>
            </div>
          </section>

          <section className={css.section}>
            <div className={css.subTitle}>{tx('aqua.accentGroup')}</div>
            <div className={css.controls}>
              <div className={css.accentChips} role="group" aria-label={tx('aqua.accentGroup')}>
                {AQUA_ACCENTS.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    className={accent === item.id ? css.chipActive : css.chip}
                    aria-pressed={accent === item.id}
                    onClick={() => { requiredAccent(item.id) }}
                  >
                    <span
                      className={css.swatch}
                      style={{ background: item.id === 'custom' ? `hsl(${accentHue} 82% 55%)` : `hsl(${item.hue} 82% 55%)` }}
                    />
                    {tx(`aqua.accent_${item.id}`)}
                  </button>
                ))}
              </div>
              {accent === 'custom' && (
                <Knob
                  label={tx('aqua.accentHue')}
                  value={accentHue}
                  min={0}
                  max={360}
                  step={1}
                  unit="°"
                  onChange={(value) => { setAccent('custom', value) }}
                />
              )}
            </div>
          </section>

          <section className={css.section}>
            <div className={css.subTitle}>{tx('aqua.readabilityGroup')}</div>
            <div className={css.controls}>
              <Segmented<AquaReadability>
                label={tx('aqua.readabilityGroup')}
                value={readability}
                options={[
                  { id: 'off', label: tx('aqua.readabilityOff') },
                  { id: 'normal', label: tx('aqua.readabilityNormal') },
                  { id: 'strong', label: tx('aqua.readabilityStrong') },
                ]}
                onSelect={setReadability}
              />
              <div className={css.knobHint}>
                {tx(focusMode ? 'aqua.readabilityFocusHint' : 'aqua.readabilityHint')}
              </div>
            </div>
          </section>
        </>
      )}

      {tab === 'wallpaper' && (
        <>
          <section className={css.section}>
            <div className={css.sectionHead}>
              <div className={css.subTitle}>{tx('aqua.wallpaperLibrary')}</div>
              <Segmented<AquaMediaQuality>
                label={tx('aqua.mediaQuality')}
                value={mediaQuality}
                options={[
                  { id: 'compact', label: tx('aqua.qualityCompact') },
                  { id: 'high', label: tx('aqua.qualityHigh') },
                  { id: 'original', label: tx('aqua.qualityOriginal') },
                ]}
                onSelect={setMediaQuality}
              />
            </div>
            <div className={css.controls}>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                className={css.fileInput}
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  handleFile(file)
                  event.target.value = ''
                }}
              />
              <input
                ref={videoInputRef}
                type="file"
                accept="video/*"
                className={css.fileInput}
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  handleFile(file)
                  event.target.value = ''
                }}
              />
              <div
                className={dragOver ? css.dropZoneActive : css.dropZone}
                onDragOver={(event) => { event.preventDefault(); setDragOver(true) }}
                onDragLeave={(event) => {
                  if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
                  setDragOver(false)
                }}
                onDrop={(event) => {
                  event.preventDefault()
                  setDragOver(false)
                  handleFile(event.dataTransfer.files?.[0])
                }}
              >
                <div className={css.dropText}>{tx('aqua.dropHint')}</div>
                <div className={css.dropHint}>{tx('aqua.uploadLimits')}</div>
                <div className={css.dropActions}>
                  <button type="button" className={css.pickButton} onClick={() => { imageInputRef.current?.click() }}>
                    {tx('aqua.chooseImage')}
                  </button>
                  <button type="button" className={css.pickButton} onClick={() => { videoInputRef.current?.click() }}>
                    {tx('aqua.chooseVideo')}
                  </button>
                </div>
              </div>

              {prep.phase === 'preparing' && (
                <div className={css.statusBanner}>
                  <span className={css.spinner} aria-hidden="true" />
                  {tx('aqua.preparing')} {prep.name}
                </div>
              )}
              {prep.phase === 'saving' && prep.draft === undefined && (
                <div className={css.statusBanner}>
                  <span className={css.spinner} aria-hidden="true" />
                  {tx('aqua.saving')} {prep.name}
                </div>
              )}
              {prep.phase === 'error' && (
                <div className={css.errorBanner} role="alert">
                  <span>{tx(prep.error ?? 'aqua.errPrepare')} {prep.name !== '' ? `· ${prep.name}` : ''}</span>
                  {prep.error === 'aqua.errSave' && prep.kind === 'image' && sourceFileRef.current !== undefined && (
                    <button type="button" className={css.secondaryButton} onClick={retryCompact}>
                      {tx('aqua.retryCompact')}
                    </button>
                  )}
                  <button type="button" className={css.noticeClose} aria-label={tx('aqua.dismiss')} onClick={discardDraft}>×</button>
                </div>
              )}
              {prep.draft !== undefined && (prep.phase === 'ready' || prep.phase === 'saving') && (
                <div className={css.draft}>
                  <div className={css.draftPreview}>
                    {prep.kind === 'video' ? (
                      <video src={prep.draft.previewUrl} muted loop autoPlay playsInline aria-hidden="true" />
                    ) : (
                      <img src={prep.draft.previewUrl} alt="" />
                    )}
                  </div>
                  <div className={css.draftInfo}>
                    <div className={css.tileName} title={prep.name}>{prep.name}</div>
                    <div className={css.tileSub}>
                      {prep.kind === 'video'
                        ? `${tx('aqua.kindVideo')}${prep.draft.media.duration !== undefined ? ` · ${formatDuration(prep.draft.media.duration)}` : ''}`
                        : `${prep.draft.media.width ?? '?'}×${prep.draft.media.height ?? '?'} · ${tx('aqua.kindImage')}`}
                      {' · '}{formatBytes(prep.draft.originalSize)} → {formatBytes(prep.draft.size)}
                    </div>
                    <div className={css.knobHint}>{tx('aqua.draftHint')}</div>
                    <div className={css.draftActions}>
                      <button
                        type="button"
                        className={css.primaryButton}
                        disabled={prep.phase === 'saving'}
                        onClick={() => { applyDraft(true) }}
                      >
                        {prep.phase === 'saving' ? tx('aqua.saving') : tx('aqua.applyAndSave')}
                      </button>
                      <button
                        type="button"
                        className={css.secondaryButton}
                        disabled={prep.phase === 'saving'}
                        onClick={() => { applyDraft(false) }}
                      >
                        {tx('aqua.saveOnly')}
                      </button>
                      <button
                        type="button"
                        className={css.ghostButton}
                        disabled={prep.phase === 'saving'}
                        onClick={discardDraft}
                      >
                        {tx('aqua.cancel')}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {media.length === 0 ? (
                <div className={css.empty}>{tx('aqua.libraryEmpty')}</div>
              ) : (
                <div className={css.tileGrid}>
                  {media.map(item => (
                    <MediaTile
                      key={item.id}
                      meta={item}
                      selected={background === 'wallpaper' && targetWallpaper === `media:${item.id}`}
                      tx={tx}
                      onUse={(id) => { useWallpaper(id, scope) }}
                      onRemove={removeMedia}
                    />
                  ))}
                </div>
              )}
              <div className={css.knobHint}>{tx('aqua.mediaQualityHint')}</div>
            </div>
          </section>

          <section className={css.section}>
            <div className={css.subTitle}>{tx('aqua.wallpaperAdjust')}</div>
            <div className={css.controls}>
              {targetWallpaper === '' && <div className={css.empty}>{tx('aqua.noWallpaper')}</div>}
              {targetWallpaper !== '' && targetKind === 'none' && (
                <div className={css.errorBanner}>{tx('aqua.wallpaperMissing')}</div>
              )}
              {(targetKind === 'image' || targetKind === 'video') && (
                <>
                  <div className={css.row}>
                    <span className={css.rowLabel}>{tx('aqua.wallpaperFit')}</span>
                    <Segmented<'cover' | 'contain'>
                      label={tx('aqua.wallpaperFit')}
                      value={targetScheme.wallpaperFit}
                      options={[
                        { id: 'cover', label: tx('aqua.fitCover') },
                        { id: 'contain', label: tx('aqua.fitContain') },
                      ]}
                      onSelect={(value) => { setScheme(scope, { wallpaperFit: value }) }}
                    />
                  </div>
                  <Knob
                    label={tx('aqua.focusX')}
                    value={targetScheme.wallpaperFocusX}
                    min={0}
                    max={100}
                    step={1}
                    unit="%"
                    onChange={(value) => { setScheme(scope, { wallpaperFocusX: value }) }}
                  />
                  <Knob
                    label={tx('aqua.focusY')}
                    value={targetScheme.wallpaperFocusY}
                    min={0}
                    max={100}
                    step={1}
                    unit="%"
                    onChange={(value) => { setScheme(scope, { wallpaperFocusY: value }) }}
                  />
                </>
              )}
              {targetKind === 'image' && (
                <>
                  <Knob
                    label={tx('aqua.wallpaperBlur')}
                    value={targetScheme.wallpaperBlur}
                    min={0}
                    max={40}
                    step={0.5}
                    unit="px"
                    onChange={(value) => { setScheme(scope, { wallpaperBlur: value }) }}
                  />
                  <Knob
                    label={tx('aqua.wallpaperFrost')}
                    value={targetScheme.wallpaperFrost}
                    min={0}
                    max={100}
                    step={1}
                    unit="%"
                    onChange={(value) => { setScheme(scope, { wallpaperFrost: value }) }}
                  />
                </>
              )}
              {targetKind === 'video' && (
                <>
                  <Knob
                    label={tx('aqua.videoBlur')}
                    value={targetScheme.videoBlur}
                    min={0}
                    max={40}
                    step={0.5}
                    unit="px"
                    onChange={(value) => { setScheme(scope, { videoBlur: value }) }}
                  />
                  <Knob
                    label={tx('aqua.videoBrightness')}
                    value={targetScheme.videoBrightness}
                    min={0}
                    max={100}
                    step={1}
                    unit="%"
                    onChange={(value) => { setScheme(scope, { videoBrightness: value }) }}
                  />
                  <div className={css.knobHint}>{tx('aqua.videoHint')}</div>
                </>
              )}
              {targetVisible && targetKind === 'video' && videoState !== 'none' && videoState !== 'inactive' && videoState !== 'playing' && (
                <div className={videoState === 'error' || videoState === 'needs-auth' ? css.errorBanner : css.statusBanner}>
                  <span>{tx(videoStateKey(videoState))}</span>
                  {videoState === 'needs-auth' && (
                    <button type="button" className={css.inlineButton} onClick={() => { void authorizeVideo() }}>
                      {tx('aqua.authorizeVideo')}
                    </button>
                  )}
                </div>
              )}
              {targetWallpaper !== '' && (
                <div className={css.row}>
                  <button
                    type="button"
                    className={css.deleteButton}
                    onClick={() => { setWallpaper('', scope) }}
                  >
                    {tx('aqua.clearSchemeWallpaper')}
                  </button>
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {tab === 'scene' && (
        <>
          <section className={css.section}>
            <div className={css.subTitle}>{tx('aqua.presetGroup')}</div>
            <div className={css.presetGrid}>
              {AQUA_PRESETS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className={preset === item.id ? css.presetActive : css.preset}
                  aria-pressed={preset === item.id}
                  onClick={() => { applyPreset(item.id) }}
                >
                  <span className={css.presetName}>{tx(`aqua.preset_${item.id}`)}</span>
                  <span className={css.presetDesc}>{tx(`aqua.preset_${item.id}_hint`)}</span>
                </button>
              ))}
            </div>
            <div className={css.knobHint}>{tx('aqua.presetHint')}</div>
          </section>

          <section className={css.section}>
            <div className={css.subTitle}>{tx('aqua.focusGroup')}</div>
            <div className={css.controls}>
              <SwitchRow label={tx('aqua.focusMode')} checked={focusMode} onChange={setFocusMode} tx={tx} />
              <div className={css.knobHint}>{tx('aqua.focusHint')}</div>
            </div>
          </section>

          <section className={css.section}>
            <div className={css.subTitle}>{tx('aqua.slideshowGroup')}</div>
            <div className={css.controls}>
              <SwitchRow
                label={tx('aqua.slideshowEnable')}
                checked={slideshow.enabled}
                onChange={(enabledNow) => { setSlideshow({ enabled: enabledNow }) }}
                tx={tx}
              />
              <Knob
                label={tx('aqua.slideshowInterval')}
                value={slideshowInterval(slideshow)}
                min={10}
                max={600}
                step={5}
                unit="s"
                onChange={(value) => { setSlideshow({ intervalSec: value }) }}
              />
              <SwitchRow
                label={tx('aqua.slideshowShuffle')}
                checked={slideshowShuffle(slideshow)}
                onChange={(value) => { setSlideshow({ shuffle: value }) }}
                tx={tx}
              />
              <div className={css.row}>
                <span className={css.rowLabel}>{tx('aqua.slideshowStatus')}</span>
                <span className={css.inlineMeta}>{tx('aqua.slideshowCount')} {slideshow.count}</span>
                <button
                  type="button"
                  className={css.pickButton}
                  disabled={!slideshow.canAdvance}
                  onClick={nextSlideshow}
                >
                  {tx('aqua.slideshowNext')}
                </button>
              </div>
              <div className={css.knobHint}>{tx('aqua.slideshowHint')}</div>
            </div>
          </section>
        </>
      )}

      {tab === 'advanced' && (
        <>
          <section className={css.section}>
            <div className={css.subTitle}>{tx('aqua.performanceGroup')}</div>
            <div className={css.controls}>
              <Segmented<AquaPerformance>
                label={tx('aqua.performanceGroup')}
                value={performance.configured}
                options={[
                  { id: 'original', label: tx('aqua.perfOriginal') },
                  { id: 'balanced', label: tx('aqua.perfBalanced') },
                  { id: 'saver', label: tx('aqua.perfSaver') },
                ]}
                onSelect={setPerformance}
              />
              <div className={css.statusBanner}>
                <span>{tx('aqua.perfNow')} {tx(performanceLabel(performance.effective))}</span>
                <span className={css.inlineMeta}>{tx(performanceReason(performance.reason))}</span>
              </div>
              <div className={css.knobHint}>{tx('aqua.performanceHint')}</div>
            </div>
          </section>

          <section className={css.section}>
            <div className={css.subTitle}>{tx('aqua.decorAmbient')}</div>
            <div className={css.controls}>
              <SwitchRow label={tx('aqua.whale')} checked={whale} onChange={setWhale} tx={tx} />
              <SwitchRow label={tx('aqua.critters')} checked={critters} onChange={setCritters} tx={tx} />
              <SwitchRow label={tx('aqua.mesh')} checked={mesh} onChange={setMesh} tx={tx} />
            </div>
          </section>

          <section className={css.section}>
            <div className={css.subTitle}>{tx('aqua.decorHover')}</div>
            <div className={css.controls}>
              <SwitchRow label={tx('aqua.spotlight')} checked={spotlight} onChange={setSpotlight} tx={tx} />
              <SwitchRow label={tx('aqua.press')} checked={press} onChange={setPress} tx={tx} />
              {mode !== 'mica' && <div className={css.knobHint}>{tx('aqua.hoverMicaOnly')}</div>}
            </div>
          </section>

          <section className={css.section}>
            <div className={css.subTitle}>{tx('aqua.backupGroup')}</div>
            <div className={css.controls}>
              <div className={css.row}>
                <button
                  type="button"
                  className={css.secondaryButton}
                  disabled={exporting}
                  onClick={() => { startExport(false) }}
                >
                  {tx('aqua.exportConfig')}
                </button>
                <button
                  type="button"
                  className={css.secondaryButton}
                  disabled={exporting}
                  onClick={() => { startExport(true) }}
                >
                  {tx('aqua.exportWithWallpapers')}
                </button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json,.json"
                  className={css.fileInput}
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (file !== undefined) {
                      void file.text().then(raw => importConfig(raw)).catch(() => undefined)
                    }
                    event.target.value = ''
                  }}
                />
                <button
                  type="button"
                  className={css.secondaryButton}
                  onClick={() => { importInputRef.current?.click() }}
                >
                  {tx('aqua.importConfig')}
                </button>
              </div>
              <div className={css.knobHint}>{tx('aqua.backupHint')}</div>
              <div className={css.knobHint}>{tx('aqua.privateNote')}</div>
            </div>
          </section>
        </>
      )}
    </div>
  )
}

function slideshowInterval(slideshow: { intervalSec: number }): number {
  return slideshow.intervalSec
}

function slideshowShuffle(slideshow: { shuffle: boolean }): boolean {
  return slideshow.shuffle
}

function videoStateKey(state: AquaVideoState): string {
  switch (state) {
    case 'loading': return 'aqua.videoLoading'
    case 'paused': return 'aqua.videoPaused'
    case 'needs-auth': return 'aqua.videoNeedsAuth'
    case 'missing': return 'aqua.videoMissing'
    case 'error': return 'aqua.videoError'
    default: return 'aqua.videoLoading'
  }
}

function performanceLabel(value: AquaPerformance): string {
  switch (value) {
    case 'balanced': return 'aqua.perfBalanced'
    case 'saver': return 'aqua.perfSaver'
    default: return 'aqua.perfOriginal'
  }
}

function performanceReason(reason: 'configured' | 'blur' | 'battery' | 'reduced-motion' | 'fps' | 'hidden'): string {
  switch (reason) {
    case 'blur': return 'aqua.perfReasonBlur'
    case 'battery': return 'aqua.perfReasonBattery'
    case 'reduced-motion': return 'aqua.perfReasonMotion'
    case 'fps': return 'aqua.perfReasonFps'
    case 'hidden': return 'aqua.perfReasonHidden'
    default: return 'aqua.perfReasonConfigured'
  }
}
