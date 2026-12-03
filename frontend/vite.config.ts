import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    host: '127.0.0.1',
    strictPort: true,
    proxy: {
      '/api': process.env.DEMO_API_ORIGIN || 'http://127.0.0.1:8000',
      '/assets-local': process.env.DEMO_API_ORIGIN || 'http://127.0.0.1:8000',
    },
  },
})
