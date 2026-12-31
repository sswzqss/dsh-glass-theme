/**
 * Local, minimal declarations for the DSH 0.4 client packages this plugin
 * compiles against. The published DSH packages ship the runtime client, not
 * their generated declaration files, so these keep `tsc --noEmit` useful
 * without copying DSH's own sources into the repository.
 */
declare module '*.module.css' {
  const classes: Record<string, string>
  export default classes
}

declare module '*.css'

interface FileSystemFileHandle {
  queryPermission(descriptor?: { mode?: 'read' | 'readwrite' }): Promise<PermissionState>
  requestPermission(descriptor?: { mode?: 'read' | 'readwrite' }): Promise<PermissionState>
}

declare module '@deepseek-ai/dsh-client-ui-primitives' {
  import type { ComponentType } from 'react'
  export const IconCheckOutlineRegular: ComponentType<{ size?: number, className?: string }>
}

declare module '@deepseek-ai/dsh-client-ui-slots' {
  export interface BoundActions<_Store = unknown> {
    sync: (next: unknown, revision: number) => void
  }
  export type PropsLocale<_N extends string = string> = {
    t: (key: string, params?: Record<string, string | number>) => string
  }
  export type PropsRuntime<_K extends string = string> = Record<string, unknown>
  export type InjectFace<I extends object> = I
  export type PropsStore<H> = H extends { __state?: infer S }
    ? { useStore: <R>(selector: (state: S) => R) => R }
    : { useStore: <R>(selector: (state: any) => R) => R }
}

declare module '@deepseek-ai/dsh-client-store' {
  export interface EngineStoreHandle<S = any, A = any> {
    __state?: S
    __actions?: A
  }
  export function defineStore<S, A>(definition: {
    init: () => S
    actions: A
  }): EngineStoreHandle<S, A>
}

declare module '@deepseek-ai/dsh-client-runtime/client' {
  import type { Context } from '@deepseek-ai/cordis'
  import type { ThemeTokenOverrides } from '@deepseek-ai/dsh-client-ui-theme/client'
  export interface ClientContext extends Context {
    theme: {
      getTheme(): { active: { colorScheme: string } }
      overrideTokens(source: string, tokens: ThemeTokenOverrides): () => void
    }
    locale: {
      register(namespace: string, dictionaries: { zh: Record<string, string>, en: Record<string, string> }):
        () => void
    }
    slots: {
      inject(slot: string, callback: () => unknown): void
      register(options: Record<string, unknown>, component: unknown): unknown
    }
  }
}

declare module '@deepseek-ai/cordis' {
  import type { ThemeTokenOverrides } from '@deepseek-ai/dsh-client-ui-theme/client'
  export interface Context {
    theme: {
      getTheme(): { active: { colorScheme: string } }
      overrideTokens(source: string, tokens: ThemeTokenOverrides): () => void
    }
    invariants: { register(packageName: string, installer: unknown): () => void }
    effect(callback: () => void | (() => void), label?: string): () => void
    on(event: string, listener: (...args: any[]) => void): () => void
    emit(event: string, ...args: any[]): void
  }
}

declare module '@deepseek-ai/dsh-client-ui-theme/client' {
  export type ThemeTokenValue = string | { light?: string, dark?: string }
  export type ThemeTokenOverrides = Record<string, ThemeTokenValue>
}

declare module '@deepseek-ai/dsh-client-locale/client' {}
declare module '@deepseek-ai/dsh-client-ui-settings/client' {}
declare module '@deepseek-ai/dsh-client-ui-plugin-manager/client' {}
declare module '@deepseek-ai/dsh-invariants' {
  export type InvariantInstaller = unknown
}
