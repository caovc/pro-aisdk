import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  server: { proxy: { '/api/chat': 'http://127.0.0.1:4317' } },
})
