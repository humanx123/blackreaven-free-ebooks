import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

export default defineConfig({
  base: process.env.BLACKREAVEN_PAGES_APP === '1' ? '/blackreaven-free-ebooks/app/' : '/',
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [react()],
})
