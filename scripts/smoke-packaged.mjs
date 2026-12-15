// Starts a packaged app with an empty profile and checks that its window loads.
// Usage: node scripts/smoke-packaged.mjs <path to the executable>
import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const exe = process.argv[2]
if (!exe) {
  console.error('Usage: node scripts/smoke-packaged.mjs <executable>')
  process.exit(2)
}

const profile = mkdtempSync(join(tmpdir(), 'tune-matcher-smoke-'))
const app = spawn(exe, [`--user-data-dir=${profile}`], { env: { ...process.env, TM_DEBUG: '1' } })

let output = ''
let finished = false
function finish(error) {
  if (finished) return
  finished = true
  app.kill()
  console.log(output.trim())
  console.log(error ? `FAILED: ${error}` : 'OK: the window loaded')
  process.exit(error ? 1 : 0)
}

function read(chunk) {
  output += chunk
  // Both lines are printed by src/main/index.ts when TM_DEBUG=1.
  if (output.includes('render-process-gone')) finish('the renderer crashed')
  // Wait a little after loading, to catch errors raised at startup.
  else if (output.includes('[main] renderer caricato')) {
    setTimeout(() => finish(output.includes('[renderer error]') ? 'errors in the renderer' : null), 3000)
  }
}
app.stdout.on('data', read)
app.stderr.on('data', read)
app.on('error', (e) => finish(e.message))
app.on('exit', (code, signal) => finish(`the app closed by itself (${signal ?? code})`))
setTimeout(() => finish('the window did not load within 60 seconds'), 60_000)
