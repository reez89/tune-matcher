import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'

// Solo in dev: l'HMR e il preamble di plugin-react richiedono script inline e WebSocket locale.
const relaxedDevCsp: Plugin = {
  name: 'tm-relaxed-dev-csp',
  apply: 'serve',
  transformIndexHtml: (html) =>
    html.replace(
      /(<meta\s+http-equiv="Content-Security-Policy"\s+content=")([^"]*)(")/,
      (_m, pre: string, csp: string, post: string) =>
        pre +
        csp.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'") +
        "; connect-src 'self' ws://localhost:* http://localhost:*" +
        post
    )
}

const shared = { '@shared': resolve(__dirname, 'src/shared') }

export default defineConfig({
  main: { resolve: { alias: shared } },
  preload: { resolve: { alias: shared } },
  renderer: { resolve: { alias: shared }, plugins: [react(), relaxedDevCsp] }
})
