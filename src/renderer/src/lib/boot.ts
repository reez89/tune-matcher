import type { ScanResult } from '@shared/types'

export interface BootDeps {
  getLastFolder(): Promise<string | null>
  getCachedLibrary(root: string): Promise<ScanResult | null>
  run(root: string): Promise<void>
  onSnapshot(root: string, snapshot: ScanResult): void
  onBooted(): void
  onError(msg: string): void
}

const msg = (e: unknown): string => (e instanceof Error ? e.message : String(e))

/**
 * Esce dallo stato di avvio appena si sa la cartella (e l'eventuale snapshot in cache);
 * la scansione di aggiornamento prosegue in background.
 */
export async function bootLibrary(deps: BootDeps): Promise<void> {
  let last: string | null = null
  try {
    last = await deps.getLastFolder()
  } catch (e) {
    deps.onError(msg(e))
  }
  if (last) {
    try {
      const snap = await deps.getCachedLibrary(last)
      if (snap) deps.onSnapshot(last, snap)
    } catch {
      /* nessuno snapshot: si parte con la scansione */
    }
  }
  deps.onBooted()
  if (last) void deps.run(last).catch((e) => deps.onError(msg(e)))
}
