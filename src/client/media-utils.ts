/**
 * Browser-side media preparation for the wallpaper library. Everything stays
 * local: files are read, optionally downscaled, and persisted as Blobs in
 * IndexedDB. Keeping this logic free of React and theme state lets the panel
 * display precise, localised failure feedback.
 */

export type MediaPrepareErrorCode =
  | 'unsupported'
  | 'too_large'
  | 'decode_failed'
  | 'encode_failed'

/** User-facing preparation failure with a stable code for localised feedback. */
export class MediaPrepareError extends Error {
  readonly code: MediaPrepareErrorCode

  constructor(code: MediaPrepareErrorCode, message?: string) {
    super(message ?? code)
    this.name = 'MediaPrepareError'
    this.code = code
  }
}

export type PreparedMediaQuality = 'compact' | 'high' | 'original'

export const MAX_IMAGE_UPLOAD_BYTES = 40 * 1024 * 1024
export const MAX_VIDEO_UPLOAD_BYTES = 300 * 1024 * 1024

const IMAGE_DIMENSION_LIMIT: Record<Exclude<PreparedMediaQuality, 'original'>, number> = {
  compact: 1920,
  high: 3840,
}

export interface PreparedMedia {
  kind: 'image' | 'video'
  name: string
  mime: string
  blob: Blob
  width?: number
  height?: number
  duration?: number
}

function fail(code: MediaPrepareErrorCode, message?: string): never {
  throw new MediaPrepareError(code, message)
}

function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    const timer = window.setTimeout(() => { finish(new MediaPrepareError('decode_failed', 'image timeout')) }, 20000)
    const finish = (error?: Error): void => {
      window.clearTimeout(timer)
      image.onload = null
      image.onerror = null
      URL.revokeObjectURL(url)
      if (error !== undefined) reject(error)
      else resolve(image)
    }
    image.onload = () => { finish() }
    image.onerror = () => { finish(new MediaPrepareError('decode_failed', 'image decode failed')) }
    image.src = url
  })
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise(resolve => { canvas.toBlob(blob => { resolve(blob) }, type, quality) })
}

function canvasHasTransparency(canvas: HTMLCanvasElement): boolean {
  try {
    const sample = document.createElement('canvas')
    sample.width = 64
    sample.height = 64
    const context = sample.getContext('2d', { willReadFrequently: true })
    if (context === null) return false
    context.clearRect(0, 0, 64, 64)
    context.drawImage(canvas, 0, 0, 64, 64)
    const data = context.getImageData(0, 0, 64, 64).data
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 254) return true
    }
    return false
  } catch {
    return false
  }
}

function isGifOrVector(mime: string): boolean {
  return mime === 'image/gif' || mime === 'image/svg+xml'
}

function imageMimeFromName(name: string): string {
  const extension = name.toLowerCase().split('.').pop() ?? ''
  if (extension === 'gif') return 'image/gif'
  if (extension === 'svg') return 'image/svg+xml'
  if (extension === 'png') return 'image/png'
  if (extension === 'webp') return 'image/webp'
  if (extension === 'avif') return 'image/avif'
  if (extension === 'bmp') return 'image/bmp'
  if (extension === 'jpg' || extension === 'jpeg') return 'image/jpeg'
  return ''
}

/**
 * Validate and prepare an image. GIFs and SVGs stay byte-identical so
 * animation/vector sharpness survives; PNG alpha turns into WebP when the
 * chosen quality re-encodes the file, never into a matted JPEG.
 */
export async function prepareImageFile(file: File, quality: PreparedMediaQuality): Promise<PreparedMedia> {
  // Windows drag/drop can leave File.type empty; trust the extension then so
  // GIF/SVG stay animated/vector instead of being re-encoded as a still image.
  const mime = file.type.startsWith('image/') ? file.type : imageMimeFromName(file.name)
  if (mime === '') fail('unsupported', 'not an image')
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) fail('too_large', 'image is larger than 40 MB')
  let image: HTMLImageElement
  try {
    image = await loadImage(file)
  } catch (error) {
    if (error instanceof MediaPrepareError) throw error
    fail('decode_failed')
  }
  const sourceWidth = image.naturalWidth || image.width
  const sourceHeight = image.naturalHeight || image.height
  if (sourceWidth < 1 || sourceHeight < 1) fail('decode_failed')

  if (quality === 'original' || isGifOrVector(mime)) {
    return {
      kind: 'image',
      name: file.name,
      mime,
      blob: file,
      width: sourceWidth,
      height: sourceHeight,
    }
  }

  const limit = IMAGE_DIMENSION_LIMIT[quality]
  const scale = Math.min(1, limit / Math.max(sourceWidth, sourceHeight))
  const width = Math.max(1, Math.round(sourceWidth * scale))
  const height = Math.max(1, Math.round(sourceHeight * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (context === null) fail('encode_failed', 'canvas unavailable')
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, width, height)

  const hasAlpha = canvasHasTransparency(canvas)
  const outputMime = hasAlpha ? 'image/webp' : 'image/jpeg'
  const encodeQuality = quality === 'compact' ? 0.82 : 0.92
  let blob: Blob | null = null
  try {
    blob = await canvasToBlob(canvas, outputMime, encodeQuality)
    if (blob === null && hasAlpha) blob = await canvasToBlob(canvas, 'image/png')
  } catch {
    fail('encode_failed')
  }
  if (blob === null) fail('encode_failed', 'browser could not encode the image')
  // Never make a file larger just for re-encoding. Keep the source dimensions
  // when we fall back to the original.
  if (blob.size >= file.size && scale === 1) {
    return {
      kind: 'image',
      name: file.name,
      mime,
      blob: file,
      width: sourceWidth,
      height: sourceHeight,
    }
  }
  return {
    kind: 'image',
    name: file.name,
    mime: blob.type || outputMime,
    blob,
    width,
    height,
  }
}

function readVideoMeta(file: Blob): Promise<{ width: number, height: number, duration?: number }> {
  const url = URL.createObjectURL(file)
  return new Promise((resolve, reject) => {
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.muted = true
    const timer = window.setTimeout(() => { finish(new MediaPrepareError('decode_failed', 'video metadata timeout')) }, 20000)
    const finish = (error?: Error): void => {
      window.clearTimeout(timer)
      const meta = {
        width: video.videoWidth,
        height: video.videoHeight,
        duration: Number.isFinite(video.duration) ? video.duration : undefined,
      }
      video.onloadedmetadata = null
      video.onerror = null
      video.removeAttribute('src')
      video.load()
      URL.revokeObjectURL(url)
      if (error !== undefined) reject(error)
      else resolve(meta)
    }
    video.onloadedmetadata = () => {
      if (video.videoWidth < 1 || video.videoHeight < 1) {
        finish(new MediaPrepareError('decode_failed', 'video has no picture'))
        return
      }
      finish()
    }
    video.onerror = () => { finish(new MediaPrepareError('decode_failed', 'video metadata failed')) }
    video.src = url
  })
}

/** Validate a video (type, size, browser metadata) and keep the original bytes. */
export async function prepareVideoFile(file: File): Promise<PreparedMedia> {
  const looksLikeVideo = file.type.startsWith('video/') || /\.(mp4|webm|ogg|ogv|mov|m4v|mkv)$/i.test(file.name)
  if (!looksLikeVideo) fail('unsupported', 'not a video')
  if (file.size > MAX_VIDEO_UPLOAD_BYTES) fail('too_large', 'video is larger than 300 MB')
  let meta: { width: number, height: number, duration?: number }
  try {
    meta = await readVideoMeta(file)
  } catch (error) {
    if (error instanceof MediaPrepareError) throw error
    fail('decode_failed')
  }
  return {
    kind: 'video',
    name: file.name,
    mime: file.type || 'video/mp4',
    blob: file,
    ...meta,
  }
}

/** Read a Blob as a data URL for the optional media-inclusive JSON export. */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => { resolve(String(reader.result)) }
    reader.onerror = () => { reject(reader.error ?? new Error('blob read failed')) }
    reader.readAsDataURL(blob)
  })
}

/** Convert an exported data URL back to a Blob during config import. */
export function dataUrlToBlob(dataUrl: string): Blob {
  const match = /^data:([^;,]+)?(?:;base64)?,(.*)$/s.exec(dataUrl)
  if (match === null) fail('decode_failed', 'invalid data URL')
  const mime = match[1] || 'application/octet-stream'
  const body = match[2]
  if (dataUrl.includes(';base64,')) {
    const binary = atob(body)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return new Blob([bytes], { type: mime })
  }
  return new Blob([decodeURIComponent(body)], { type: mime })
}
