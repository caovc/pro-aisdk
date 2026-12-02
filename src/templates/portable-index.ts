import { indexSources, locatedPassages, validKnowledge, type PassageIndex, type Source } from './knowledge-model.ts'

import { gatewayEncoder, hashDimensions, localEncoder } from './passage-embeddings.ts'

export const portableKey = 'fieldwork.rag.portable.v1'
export const maxIndexBytes = 4 * 1024 * 1024
const format = 'fieldwork-rag-index/1'
const encoder = 'fieldwork/tfidf-nfkc-sublinear-v1'
const chunks = 'source-lines-and-sentences/1'
export type Coordinate = [number, number]
type Vocabulary = [string, number]
type Chunk = { source: number; passage: number; location: string; coordinates: Coordinate[] }
type Archive = {
  format: string; encoder: string; metric: string; chunking: string; dimensions: number
  name: string; sources: Source[]; vocabulary: Vocabulary[]; chunks: Chunk[]
}
export type VectorArchive = Omit<Archive,'vocabulary'> & { format:'fieldwork-rag-index/2' }
export type OpenIndex = { archive: Archive | VectorArchive; index: PassageIndex; rebuilt: boolean }

export function packIndex(name: string, sources: Source[], index: PassageIndex): Archive {
  const vocabulary = [...index.weights]
  const termIds = new Map(vocabulary.map(([term], i) => [term, i]))
  const sourceIds = new Map(sources.map((source, i) => [source.name, i]))
  return {
    format, encoder, metric: 'cosine', chunking: chunks, dimensions: vocabulary.length,
    name, sources, vocabulary,
    chunks: index.vectors.map(row => ({
      source: sourceIds.get(row.source)!, passage: row.index, location: row.location,
      coordinates: [...row.vector].map(([term, value]): Coordinate => [termIds.get(term)!, value]),
    })),
  }
}
const positive = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= 1e6
const integer = (n: unknown, limit: number): n is number => Number.isInteger(n) && Number(n) >= 0 && Number(n) < limit

export function openIndex(value: unknown): OpenIndex {
  if (!value || typeof value !== 'object') throw new Error('Choose a portable RAG index or a source snapshot.')
  if ('format' in value && value.format === 'fieldwork-notebook/1' &&
    'kind' in value && value.kind === 'source-index' && 'data' in value && validKnowledge(value.data)) {
    const workspace = value.data
    const agent = workspace.agents.find(a => a.id === workspace.selected)!
    const sources = workspace.sources.filter(s => agent.sources.includes(s.name))
    const index = indexSources(sources)
    return { archive: packIndex(agent.name, sources, index), index, rebuilt: true }
  }
  const archive = value as Archive
  const encoded = archive.format === 'fieldwork-rag-index/2'
  const supported = encoded ? (archive.encoder === localEncoder || gatewayEncoder(archive.encoder)) : archive.format === format && archive.encoder === encoder
  if (!supported || archive.metric !== 'cosine' || archive.chunking !== chunks)
    throw new Error('Unsupported index version, encoder, metric or chunking rule.')
  if (typeof archive.name !== 'string' || !archive.name.trim() || !Array.isArray(archive.sources) || !archive.sources.length ||
    !archive.sources.every(s => s && typeof s.name === 'string' && s.name.trim() && typeof s.body === 'string' && s.body.trim() &&
      (s.locations === undefined || (Array.isArray(s.locations) && s.locations.length === s.body.split('\n').length &&
        s.locations.every(loc => typeof loc === 'string' && loc.trim())))) ||
    new Set(archive.sources.map(s => s.name)).size !== archive.sources.length)
    throw new Error('The index has invalid source documents or locations.')
  if (encoded && (!Number.isInteger(archive.dimensions) || archive.dimensions<1 || archive.dimensions>4096 ||
    (archive.encoder===localEncoder && archive.dimensions!==hashDimensions))) throw new Error('The dimensions do not match the vector encoder.')
  if (!encoded && (!Array.isArray(archive.vocabulary) || archive.vocabulary.length !== archive.dimensions))
    throw new Error('The vocabulary does not match the encoded dimensions.')
  const weights = new Map<string, number>()
  for (const entry of encoded ? [] : archive.vocabulary) {
    if (!Array.isArray(entry) || entry.length !== 2 || typeof entry[0] !== 'string' || !/^[\p{L}\p{N}]+$/u.test(entry[0]) ||
      entry[0].normalize('NFKC').toLowerCase() !== entry[0] || !positive(entry[1]) || weights.has(entry[0]))
      throw new Error('The index contains an invalid vocabulary entry.')
    weights.set(...entry)
  }
  const passages = archive.sources.map(locatedPassages)
  if (!Array.isArray(archive.chunks) || archive.chunks.length !== passages.reduce((sum, rows) => sum + rows.length, 0))
    throw new Error('The chunk count does not match the original text.')
  const visited = new Set<string>()
  const vectors = archive.chunks.map(row => {
    if (!row || !integer(row.source, passages.length) || !integer(row.passage, passages[row.source].length))
      throw new Error('A chunk points outside its source document.')
    const key = row.source + '/' + row.passage
    const original = passages[row.source][row.passage]
    if (visited.has(key) || row.location !== original.location || !Array.isArray(row.coordinates))
      throw new Error('A chunk has a repeated or incompatible source location.')
    visited.add(key)
    const vector = new Map<string, number>()
    let squared = 0
    for (const pair of row.coordinates) {
      if (!Array.isArray(pair) || pair.length !== 2 || !integer(pair[0], archive.dimensions) || !positive(encoded ? Math.abs(pair[1]) : pair[1]) || typeof pair[1] !== 'number')
        throw new Error('A sparse coordinate is out of range.')
      const term = encoded ? String(pair[0]) : archive.vocabulary[pair[0]][0]
      if (vector.has(term)) throw new Error('A chunk repeats a sparse coordinate.')
      vector.set(term, pair[1])
      squared += pair[1] ** 2
    }
    return { ...original, source: archive.sources[row.source].name, index: row.passage, vector, norm: Math.sqrt(squared) }
  })
  return { archive, index: { weights, vectors }, rebuilt: false }
}

export function readSavedIndex(): OpenIndex | null {
  try {
    const raw = localStorage.getItem(portableKey)
    return raw ? openIndex(JSON.parse(raw)) : null
  } catch { return null }
}
