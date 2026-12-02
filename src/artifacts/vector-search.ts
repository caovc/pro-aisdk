import { rankChunks } from './data.ts'

export function readVectors(source: string) {
  const rows = source.trim().split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  if (!rows.length || source.length > 2_000_000) throw new Error('Use a word-vector text file up to 2 MB.')
  let expected = 0, count = 0
  if (/^\d+\s+\d+$/.test(rows[0])) [count, expected] = rows.shift()!.split(/\s+/).map(Number)
  const vectors = new Map<string, number[]>()
  for (const row of rows) {
    const [term, ...fields] = row.split(/\s+/), values = fields.map(Number)
    if (!expected) expected = values.length
    if (expected < 2 || expected > 768 || values.length !== expected || values.some(n => !Number.isFinite(n)) || !/[\p{L}\p{N}]/u.test(term)) throw new Error('Use one token and 2–768 equal-length numeric vector coordinates per line.')
    const norm = Math.hypot(...values)
    if (!norm) throw new Error('A token vector has zero magnitude.')
    const normalized = term.normalize('NFC').toLowerCase()
    if (vectors.has(normalized)) throw new Error('Use a distinct token on each line.')
    vectors.set(normalized, values.map(n => n / norm))
  }
  if (!vectors.size || (count && count !== vectors.size)) throw new Error('The vector header does not match the token rows.')
  return { vectors, width: expected }
}
type Model = ReturnType<typeof readVectors>
const tokens = (value: string) => value.normalize('NFC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
function embed(terms: string[], model: Model) {
  const result = Array<number>(model.width).fill(0)
  for (const token of terms) {
    const vector = model.vectors.get(token)
    if (vector) for (let i = 0; i < result.length; i++) result[i] += vector[i]
  }
  const norm = Math.hypot(...result)
  return norm ? result.map(n => n / norm) : result
}
export function scoreChunks(chunks: string[], query: string, model: Model | null) {
  if (!model) return rankChunks(chunks, query)
  const question = tokens(query), search = embed(question, model)
  return chunks.map((chunk, index) => {
    const words = tokens(chunk), vector = embed(words, model)
    const score = Math.min(1, Math.max(-1, vector.reduce((sum, weight, i) => sum + weight * search[i], 0)))
    const direct = new Set(words)
    return { chunk, index, matched: [...new Set(question.filter(t => direct.has(t)))], score }
  }).sort((a, b) => b.score - a.score || a.index - b.index)
}
export function benchmark(groups: { name: string; chunks: string[] }[], source: string, model: Model | null) {
  const labels: unknown = JSON.parse(source)
  if (!Array.isArray(labels) || !labels.length || labels.length > 24 || !labels.every(v => v && typeof v.query === 'string' && v.query.trim() && typeof v.passage === 'string' && v.passage.trim())) throw new Error('Provide 1–24 queries, each with a query and a reference passage.')
  return groups.map(group => {
    const queries = labels.map(({ query, passage }) => {
      const index = scoreChunks(group.chunks, query, model).findIndex(r => r.score > 0 && r.chunk.toLowerCase().includes(passage.trim().toLowerCase()))
      return { query, passage, rank: index < 0 ? null : index + 1 }
    })
    return { strategy: group.name, queries, topOne: queries.filter(q => q.rank === 1).length, mrr: queries.reduce((sum, q) => sum + (q.rank ? 1 / q.rank : 0), 0) / queries.length }
  })
}
