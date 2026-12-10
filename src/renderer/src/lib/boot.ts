import type { LibraryResult, Source } from '@shared/types'

export type SourceInfo = Source & { available: boolean }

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
  if (sources.length > 0) {
    try {
      const snap = await deps.getCachedLibrary()
      if (snap.tracks.length > 0) deps.onSnapshot(snap)
    } catch {
      /* nessuno snapshot: si parte con la scansione */
    }
  }
  deps.onBooted()
  if (sources.some((s) => s.enabled)) void deps.run().catch((e) => deps.onError(msg(e)))
}
