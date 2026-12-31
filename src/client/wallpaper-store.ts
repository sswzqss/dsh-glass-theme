/**
 * Wallpaper media storage. New uploads are raw blobs in IndexedDB (never
 * localStorage data URLs): metadata lives in `mediaMeta`, bytes in `media`.
 * The v1 `wallpaper` store is kept only so legacy `idb:<id>` references and
 * the remembered File System Access handle keep working.
 */

import type { AquaMediaKind } from './theme-schema'

const DB_NAME = 'dsh-aqua-media'
const DB_VERSION = 2
const LEGACY_STORE = 'wallpaper'
const MEDIA_STORE = 'media'
const META_STORE = 'mediaMeta'
const HANDLE_KEY = 'videoHandle'

export interface StoredMediaMeta {
  id: string
  name: string
  kind: AquaMediaKind
  mime: string
  createdAt: number
  size: number
  width?: number
  height?: number
  duration?: number
}

export interface StoredMedia extends StoredMediaMeta {
  blob: Blob
}

export interface SaveMediaInput {
  id?: string
  name: string
  kind: AquaMediaKind
  mime: string
  blob: Blob
  width?: number
  height?: number
  duration?: number
}

declare global {
  interface Window {
    /** Chromium-only File System Access picker (absent elsewhere). */
    showOpenFilePicker?: (options?: {
      multiple?: boolean
      types?: Array<{ description?: string, accept: Record<string, string[]> }>
    }) => Promise<FileSystemFileHandle[]>
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(LEGACY_STORE)) db.createObjectStore(LEGACY_STORE)
      if (!db.objectStoreNames.contains(MEDIA_STORE)) db.createObjectStore(MEDIA_STORE)
      if (!db.objectStoreNames.contains(META_STORE)) db.createObjectStore(META_STORE, { keyPath: 'id' })
    }
    request.onsuccess = () => { resolve(request.result) }
    request.onerror = () => { reject(request.error ?? new Error('indexedDB open failed')) }
    request.onblocked = () => { reject(new Error('indexedDB upgrade blocked by another tab')) }
  })
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => { resolve(request.result) }
    request.onerror = () => { reject(request.error ?? new Error('indexedDB request failed')) }
  })
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => { resolve() }
    tx.onerror = () => { reject(tx.error ?? new Error('indexedDB transaction failed')) }
    tx.onabort = () => { reject(tx.error ?? new Error('indexedDB transaction aborted')) }
  })
}

function newMediaId(kind: AquaMediaKind): string {
  return `${kind === 'video' ? 'v' : 'i'}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

/** Ask the browser to keep the origin's storage when quota pressure occurs. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

/** Save one image/video and return its metadata. Throws on quota or DB errors. */
export async function saveMedia(input: SaveMediaInput): Promise<StoredMediaMeta> {
  const id = input.id ?? newMediaId(input.kind)
  const meta: StoredMediaMeta = {
    id,
    name: input.name.trim() || (input.kind === 'video' ? 'video' : 'wallpaper'),
    kind: input.kind,
    mime: input.mime || input.blob.type || (input.kind === 'video' ? 'video/mp4' : 'image/jpeg'),
    createdAt: Date.now(),
    size: input.blob.size,
    width: input.width,
    height: input.height,
    duration: input.duration,
  }
  const db = await openDb()
  try {
    const tx = db.transaction([MEDIA_STORE, META_STORE], 'readwrite')
    tx.objectStore(MEDIA_STORE).put(input.blob, id)
    tx.objectStore(META_STORE).put(meta)
    await transactionDone(tx)
    return meta
  } finally {
    db.close()
  }
}

/** Metadata for every library item, newest first. Never loads media bytes. */
export async function listMedia(): Promise<StoredMediaMeta[]> {
  const db = await openDb()
  try {
    const tx = db.transaction(META_STORE, 'readonly')
    const rows = await requestResult(tx.objectStore(META_STORE).getAll() as IDBRequest<StoredMediaMeta[]>)
    return rows.sort((a, b) => b.createdAt - a.createdAt)
  } catch {
    return []
  } finally {
    db.close()
  }
}

/** Load one library item (metadata + raw blob), or null when missing. */
export async function getMedia(id: string): Promise<StoredMedia | null> {
  try {
    const db = await openDb()
    try {
      const tx = db.transaction([MEDIA_STORE, META_STORE], 'readonly')
      const [blob, meta] = await Promise.all([
        requestResult(tx.objectStore(MEDIA_STORE).get(id) as IDBRequest<Blob | undefined>),
        requestResult(tx.objectStore(META_STORE).get(id) as IDBRequest<StoredMediaMeta | undefined>),
      ])
      if (!blob || !meta) return null
      return { ...meta, blob }
    } finally {
      db.close()
    }
  } catch {
    return null
  }
}

/** Remove one library item from both stores (ignores failures). */
export async function deleteMedia(id: string): Promise<void> {
  try {
    const db = await openDb()
    try {
      const tx = db.transaction([MEDIA_STORE, META_STORE], 'readwrite')
      tx.objectStore(MEDIA_STORE).delete(id)
      tx.objectStore(META_STORE).delete(id)
      await transactionDone(tx)
    } finally {
      db.close()
    }
  } catch {
    /* best effort cleanup */
  }
}

/** Save a video through the original v1 byte-store path (legacy API). */
export async function saveVideoBlob(blob: Blob): Promise<string> {
  try {
    const db = await openDb()
    const id = `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(LEGACY_STORE, 'readwrite')
      const request = tx.objectStore(LEGACY_STORE).put(blob, id)
      request.onsuccess = () => { resolve() }
      request.onerror = () => { reject(request.error ?? new Error('blob put failed')) }
    })
    db.close()
    return `idb:${id}`
  } catch {
    return ''
  }
}

/** Load a v1 blob by id (null when absent). */
export async function loadVideoBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openDb()
    const tx = db.transaction(LEGACY_STORE, 'readonly')
    const blob = await requestResult(tx.objectStore(LEGACY_STORE).get(id) as IDBRequest<Blob | undefined>)
    db.close()
    return blob ?? null
  } catch {
    return null
  }
}

/** Drop a v1 blob (ignores failures). */
export async function deleteVideoBlob(id: string): Promise<void> {
  try {
    const db = await openDb()
    const tx = db.transaction(LEGACY_STORE, 'readwrite')
    tx.objectStore(LEGACY_STORE).delete(id)
    await transactionDone(tx)
    db.close()
  } catch {
    /* nothing to clean */
  }
}

/** Persist the File System Access handle for the original video file. */
export async function saveVideoHandle(handle: FileSystemFileHandle): Promise<boolean> {
  try {
    const db = await openDb()
    const tx = db.transaction(LEGACY_STORE, 'readwrite')
    tx.objectStore(LEGACY_STORE).put(handle, HANDLE_KEY)
    await transactionDone(tx)
    db.close()
    return true
  } catch {
    return false
  }
}

/** Load the remembered video file handle (null when absent). */
export async function loadVideoHandle(): Promise<FileSystemFileHandle | null> {
  try {
    const db = await openDb()
    const tx = db.transaction(LEGACY_STORE, 'readonly')
    const handle = await requestResult(tx.objectStore(LEGACY_STORE).get(HANDLE_KEY) as IDBRequest<FileSystemFileHandle | undefined>)
    db.close()
    return handle ?? null
  } catch {
    return null
  }
}
