import { defineConfig } from 'vite'

const target = process.env.DEMO_API_ORIGIN || 'http://127.0.0.1:8000'
const proxy = { '/api': target, '/assets-local': target }
const host = '127.0.0.1'

export default defineConfig({
  cacheDir: '.vite-cache',
  server: { host, strictPort: true, proxy },
  preview: { host, strictPort: true, proxy },
})
