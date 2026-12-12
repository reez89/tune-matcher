import { createReadStream, promises as fs } from 'fs'
import { extname } from 'path'
import { Readable } from 'stream'

const MIME: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/mp4',
  '.flac': 'audio/flac',
  '.wav': 'audio/wav',
  '.aiff': 'audio/aiff',
  '.aif': 'audio/aiff'
}

export function mimeFor(path: string): string {
  return MIME[extname(path).toLowerCase()] ?? 'application/octet-stream'
}

/** null = nessun Range; 'invalid' = non soddisfacibile/malformato (416). */
export function parseRange(header: string | null, size: number): { start: number; end: number } | 'invalid' | null {
  if (!header) return null
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!m || (m[1] === '' && m[2] === '')) return 'invalid'
  let start: number
  let end: number
  if (m[1] === '') {
    const n = Number(m[2]) // suffisso: ultimi n byte
    if (n === 0) return 'invalid'
    start = Math.max(0, size - n)
    end = size - 1
  } else {
    start = Number(m[1])
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1)
  }
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || start > end) return 'invalid'
  return { start, end }
}

export async function serveAudio(
  id: string,
  rangeHeader: string | null,
  lookup: (id: string) => string | undefined | Promise<string | undefined>
): Promise<Response> {
  const path = await lookup(id)
  if (!path) return new Response('Not found', { status: 404 })
  let size: number
  try {
    const st = await fs.lstat(path) // lstat: i symlink non sono file regolari
    if (!st.isFile()) return new Response('Not found', { status: 404 })
    size = st.size
  } catch {
    return new Response('Not found', { status: 404 })
  }

  const range = parseRange(rangeHeader, size)
  if (range === 'invalid') {
    return new Response('Range Not Satisfiable', { status: 416, headers: { 'Content-Range': `bytes */${size}` } })
  }
  const headers: Record<string, string> = { 'Content-Type': mimeFor(path), 'Accept-Ranges': 'bytes' }
  if (size === 0) return new Response(null, { status: 200, headers: { ...headers, 'Content-Length': '0' } })

  const { start, end } = range ?? { start: 0, end: size - 1 }
  headers['Content-Length'] = String(end - start + 1)
  if (range) headers['Content-Range'] = `bytes ${start}-${end}/${size}`
  const body = Readable.toWeb(createReadStream(path, { start, end })) as unknown as ReadableStream
  return new Response(body, { status: range ? 206 : 200, headers })
}
