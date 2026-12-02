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
export function rank(sources: Source[], query: string): Passage[] {
  const tokens = [...new Set(query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])].filter(
    (w) => w.length > 1 && !ignored.has(w),
  )
  return sources
    .flatMap((s) =>
      passages(s).map((sentence, index) => ({
        source: s.name,
        sentence,
        index,
        matches: tokens.filter((w) => sentence.toLowerCase().includes(w)),
      })),
    )
    .filter((p) => p.matches.length)
    .sort((a, b) => b.matches.length - a.matches.length)
    .slice(0, 3)
}
