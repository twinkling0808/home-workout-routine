import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'

const { version } = JSON.parse(readFileSync('./package.json', 'utf-8')) as { version: string }
// Build date in Korean time; the commit comes from Cloudflare Workers Builds (or local git).
const built = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)
const commit = (process.env.WORKERS_CI_COMMIT_SHA ?? '').slice(0, 7)

export default defineConfig({
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __BUILD_DATE__: JSON.stringify(built),
    __BUILD_COMMIT__: JSON.stringify(commit),
  },
  server: {
    proxy: {
      '^(/v2/preview/[^/]+)?/api/': {
        target: 'http://127.0.0.1:8787',
        rewrite: (p) => p.replace(/^\/v2\/preview\/[^/]+/, ''),
      },
    },
  },
})
