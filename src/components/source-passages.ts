import { passages, indexSources, rankPassages } from '../templates/knowledge-model.ts'

export const storageKey = 'fieldwork.component.knowledge.v1'
export const fileLimit = 192 * 1024
export const sourceLimit = 8
export interface SavedSource { id: string; name: string; body: string; pages?: number[] }
export interface SourceLocation { body: string; start: number; end: number; line: number; page?: number }

export function validSourceList(value: unknown): value is SavedSource[] {
  if (!Array.isArray(value) || value.length > sourceLimit) return false
  const ids = new Set<string>()
  return value.every(row => {
    if (!row || typeof row.name !== 'string' || !row.name.trim() || row.name.length > 255 || row.id !== 'file:' + row.name ||
      ids.has(row.id) || typeof row.body !== 'string' || !row.body.trim() || row.body.includes('\0') ||
      row.body.length > fileLimit || new TextEncoder().encode(row.body).length > fileLimit) return false
    if (row.pages !== undefined && (!Array.isArray(row.pages) || row.pages.length !== row.body.split('\n').length ||
      !row.pages.every((page:unknown) => typeof page === 'number' && Number.isInteger(page) && page >= 1 && page <= 12))) return false
    ids.add(row.id)
    return true
  })
}
export function savedSources(): SavedSource[] {
  try {
    const records: unknown = JSON.parse(localStorage.getItem(storageKey) || '[]')
    if (Array.isArray(records)) return records.filter((r): r is SavedSource => r && typeof r.id === 'string' &&
      typeof r.name === 'string' && typeof r.body === 'string' && r.body.length <= fileLimit).slice(0, sourceLimit)
  } catch { /* Imports can remain available in memory. */ }
  return []
}
export function sourceLocation(body: string, start: number, end: number, pages?: number[]): SourceLocation {
  const line = (body.slice(0,start).match(/\r\n?|\n/g)?.length ?? 0) + 1
  return { body, start, end, line, ...(pages?.[line - 1] && { page: pages[line - 1] }) }
}
export function locateMatches(body: string, query: string) {
  const value = query.trim()
  if (!value) return []
  // Escaping a literal query keeps offsets relative to the original text, including Unicode case mappings.
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return Array.from(body.matchAll(new RegExp(escaped, 'giu')), match => match.index)
}
export function citeSources(sources: SavedSource[], question: string) {
  const evidence = rankPassages(indexSources(sources), question)
  return evidence.flatMap(hit => {
    const source = sources.find(row => row.name === hit.source)
    if (!source) return []
    let cursor = 0
    const sections = passages(source)
    for (let index = 0; index <= hit.index; index++) {
      const sentence = sections[index]
      const start = source.body.indexOf(sentence,cursor)
      if (start < 0) return []
      cursor = start + sentence.length
      if (index === hit.index) {
        const location = sourceLocation(source.body, start, cursor, source.pages)
        const id = source.id + ':' + start
        return [{ id, text: sentence, source: { id, documentId: source.id, title: source.name, href: '', excerpt: sentence, location } }]
      }
    }
    return []
  })
}
