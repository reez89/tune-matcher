import type { LibraryResult, SourceInfo } from '@shared/types'

export type { SourceInfo }

export interface BootDeps {
  getSources(): Promise<SourceInfo[]>
  getCachedLibrary(): Promise<LibraryResult>
  run(): Promise<void>
  onSources(sources: SourceInfo[]): void
  onSnapshot(snapshot: LibraryResult): void
  onBooted(): void
  onError(msg: string): void
}

const msg = (e: unknown): string => (e instanceof Error ? e.message : String(e))

/**
 * Avvio: sorgenti + snapshot in cache (la libreria compare subito), poi scansione completa in background.
 * Senza sorgenti non si scansiona nulla.
 */
export async function bootLibrary(deps: BootDeps): Promise<void> {
  let sources: SourceInfo[] = []
  try {
    sources = await deps.getSources()
  } catch (e) {
    deps.onError(msg(e))
  }
  deps.onSources(sources)
  const hasEnabledSources = sources.some((s) => s.enabled)
  if (sources.length > 0) {
    try {
      const snap = await deps.getCachedLibrary()
      if (snap.tracks.length > 0 || !hasEnabledSources) deps.onSnapshot(snap)
    } catch {
      if (!hasEnabledSources) deps.onSnapshot({ tracks: [], skipped: [], sources: [] })
    }
  }
  deps.onBooted()
  if (hasEnabledSources) void deps.run().catch((e) => deps.onError(msg(e)))
}
