import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: process.env.BLACKREAVEN_PAGES_APP === '1' ? '/blackreaven-free-ebooks/app/' : '/',
  plugins: [react()],
})
