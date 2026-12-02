export type Source = { name: string; body: string }
export type Agent = {
  id: string
  name: string
  style: 'Concise answer' | 'Quoted evidence'
  fallback: string
  sources: string[]
}
export type Workspace = { sources: Source[]; agents: Agent[]; selected: string }
export type Passage = { source: string; sentence: string; index: number; matches: string[] }
export const knowledgeKey = 'fieldwork.knowledge-workbench.v1'
const initialSource = {
  name: 'Studio handbook',
  body: 'The print room opens at noon on Tuesdays. Aprons hang beside the south entrance. Book the etching press at reception.',
}
const defaultAgent: Agent = {
  id: 'studio-guide',
  name: 'Studio guide',
  style: 'Concise answer',
  fallback: 'The selected sources do not answer that question.',
  sources: [initialSource.name],
}
export const initialWorkspace: Workspace = {
  sources: [initialSource],
  agents: [defaultAgent],
  selected: defaultAgent.id,
}
export function loadKnowledge(): Workspace {
  try {
    const d = JSON.parse(localStorage.getItem(knowledgeKey) ?? 'null')
    if (
      Array.isArray(d?.sources) &&
      d.sources.every((s: Source) => s && typeof s.name === 'string' && typeof s.body === 'string') &&
      Array.isArray(d.agents) &&
      d.agents.length &&
      d.agents.every(
        (a: Agent) =>
          a &&
          typeof a.id === 'string' &&
          typeof a.name === 'string' &&
          typeof a.fallback === 'string' &&
          ['Concise answer', 'Quoted evidence'].includes(a.style) &&
          Array.isArray(a.sources) &&
          a.sources.every((s) => typeof s === 'string'),
      ) &&
      d.agents.some((a: Agent) => a.id === d.selected)
    )
      return d
  } catch {
    /* Browser storage may be absent in private mode. */
  }
  return initialWorkspace
}
export const passages = (s: Source) =>
  s.body
    .split(/(?<=[.!?])\s+|\n+/)
    .map((x) => x.trim())
    .filter(Boolean)
const ignored = new Set([
  'the',
  'what',
  'which',
  'when',
  'does',
  'that',
  'are',
  'and',
  'for',
  'how',
  'where',
])
function terms(text: string): string[] {
  return (text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter(word => word.length > 1 && !ignored.has(word))
}

function frequencies(tokens: string[]) {
  const counts = new Map<string, number>()
  for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1)
  return counts
}

export function indexSources(sources: Source[]) {
  const documents = sources.flatMap(source => passages(source).map((sentence, index) => ({
    source: source.name, sentence, index, counts: frequencies(terms(sentence)),
  })))
  const documentFrequency = new Map<string, number>()
  for (const document of documents) {
    for (const word of document.counts.keys()) documentFrequency.set(word, (documentFrequency.get(word) ?? 0) + 1)
  }
  const weights = new Map<string, number>()
  for (const [word, count] of documentFrequency) weights.set(word, 1 + Math.log((1 + documents.length) / (1 + count)))
  const vectors = documents.map(({counts, ...passage}) => {
    const vector = new Map<string, number>()
    let squared = 0
    for (const [word, count] of counts) {
      const coordinate = (1 + Math.log(count)) * weights.get(word)!
      vector.set(word, coordinate)
      squared += coordinate * coordinate
    }
    return { ...passage, vector, norm: Math.sqrt(squared) }
  })
  return { weights, vectors }
}

export type PassageIndex = ReturnType<typeof indexSources>
export function rankPassages({weights, vectors}: PassageIndex, query: string): Passage[] {
  const queryVector = new Map<string, number>()
  let squared = 0
  for (const [word,count] of frequencies(terms(query))) {
    if (!weights.has(word)) continue
    const coordinate = (1 + Math.log(count)) * weights.get(word)!
    queryVector.set(word,coordinate)
    squared += coordinate * coordinate
  }
  if (!squared) return []
  const norm = Math.sqrt(squared)
  return vectors.map(({source,sentence,index,vector,norm: passageNorm}) => {
    let dot = 0
    const matches: string[] = []
    for (const [word,coordinate] of queryVector) {
      const weight = vector.get(word)
      if (weight) { matches.push(word); dot += coordinate * weight }
    }
    return { source, sentence, index, matches, similarity: passageNorm ? dot / (norm * passageNorm) : 0 }
  }).filter(passage => passage.similarity > 0).sort((a,b) => b.similarity - a.similarity).slice(0,3)
}
