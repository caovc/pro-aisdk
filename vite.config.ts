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
  const modules = ['virtual:gallery-topics', 'virtual:gallery-references']
  return {
    name: 'fieldwork-gallery-indexes',
    resolveId(source) {
      if (modules.includes(source)) return '\0' + source
    },
    async load(id) {
      if (!modules.some(name => id === '\0' + name)) return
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
          ;(references[localId] ??= []).push({ label, url })
        }
      }
      return 'export default ' + JSON.stringify(id.endsWith('topics') ? topics : references)
    },
    handleHotUpdate({ file, modules: changed, server }) {
      if (file !== inventoryPath) return
      const generated = modules.flatMap(name => server.moduleGraph.getModuleById('\0' + name) ?? [])
      return [...changed, ...generated]
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [galleryIndexes(), tailwindcss()],
  server: { proxy: { '/api/chat': 'http://127.0.0.1:4317' } },
})
