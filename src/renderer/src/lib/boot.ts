export interface BootDeps {
  getLastFolder(): Promise<string | null>
  run(root: string): Promise<void>
  onBooted(): void
  onError(msg: string): void
}

/** Esce dallo stato di avvio appena si sa la cartella; la scansione prosegue in background. */
export async function bootLibrary(deps: BootDeps): Promise<void> {
  let last: string | null = null
  try {
    last = await deps.getLastFolder()
  } catch (e) {
    deps.onError(e instanceof Error ? e.message : String(e))
  }
  deps.onBooted()
  if (last) void deps.run(last).catch((e) => deps.onError(e instanceof Error ? e.message : String(e)))
}
