import { galleryCatalog } from './build/gallery-catalog'
import tailwindcss from '@tailwindcss/vite'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

interface InventoryRow {
  label: string
  url: string
  localIds: string[]
  section?: string
}

function galleryIndexes(): Plugin {
  const inventoryPath = fileURLToPath(new URL('./docs/inventory.json', import.meta.url))
  const reviewPath = fileURLToPath(new URL('./docs/visual-review.json', import.meta.url))
  const modules = ['virtual:gallery-topics', 'virtual:gallery-references', 'virtual:public-previews']
  return {
    name: 'fieldwork-gallery-indexes',
    resolveId(source) {
      if (modules.includes(source)) return '\0' + source
    },
    async load(id) {
      if (!modules.some(name => id === '\0' + name)) return
      if (id.endsWith('public-previews')) {
        this.addWatchFile(reviewPath)
        const reviews: { entries: { localId: string; publicReferences: {relation: string; publicThumbnail: string | null}[] }[] } =
          JSON.parse(await readFile(reviewPath, 'utf8'))
        const images: Record<string, string> = {}
        for (const entry of reviews.entries) {
          const url = entry.publicReferences.find(ref => ref.relation === 'primary')?.publicThumbnail
          if (url) images[entry.localId] = url
        }
        return 'export default ' + JSON.stringify(images)
      }
      this.addWatchFile(inventoryPath)
      const { entries }: { entries: InventoryRow[] } = JSON.parse(await readFile(inventoryPath, 'utf8'))
      const topics: Record<string, string[]> = {}
      const references: Record<string, { label: string; url: string }[]> = {}
      for (const { localIds, section, label, url } of entries) {
        for (const localId of localIds) {
          if (section) {
            const values = topics[localId] ??= []
            if (!values.includes(section)) values.push(section)
          }
          const pages = references[localId] ??= []
          pages.push({ label, url })
        }
      }
      return 'export default ' + JSON.stringify(id.endsWith('topics') ? topics : references)
    },
    handleHotUpdate({ file, modules: changed, server }) {
      if (file !== inventoryPath && file !== reviewPath) return
      const generated = modules.flatMap(name => server.moduleGraph.getModuleById('\0' + name) ?? [])
      return [...changed, ...generated]
    },
  }
}

export default defineConfig({
  base: './',
  optimizeDeps: { include: ['gpt-tokenizer/encoding/cl100k_base', 'gpt-tokenizer/encoding/o200k_base'] },
  build: { rollupOptions: { input: { main: fileURLToPath(new URL('./index.html', import.meta.url)), widget: fileURLToPath(new URL('./embed.html', import.meta.url)), thread: fileURLToPath(new URL('./thread.html', import.meta.url)) } } },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [galleryCatalog(), galleryIndexes(), tailwindcss()],
  server: {
    proxy: {
      '/api/chat': 'http://127.0.0.1:4317',
      '/api/media': 'http://127.0.0.1:4317',
      '/api/workspaces': 'http://127.0.0.1:4318',
      '/api/workflow-runs': 'http://127.0.0.1:4319',
    },
  },
})
