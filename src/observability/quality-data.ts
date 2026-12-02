import { parseDataset } from '../evaluation/suite.ts'
import type { AuditEvent, Delivery } from './notification-data.ts'
import { caseSeed, passes, rate, runSeed, type EvaluationCase, type Run } from './quality-model.ts'

export interface QualityState {
  delivery?: Delivery
  audit?: AuditEvent[]
  cases: EvaluationCase[]
  runs: Run[]
  selected: string
  baseline: string
  floor: number
  maxDrop: number | null
  acknowledged: string[]
}
export const qualitySeed: QualityState = {
  cases: caseSeed, runs: runSeed, selected: 'candidate', baseline: 'baseline', floor: 80, maxDrop: null, acknowledged: [],
}
const maxRecords = 500
function entry(value: unknown, index: number): EvaluationCase {
  if (!value || typeof value !== 'object') throw new Error(`Case ${index} must be an object.`)
  const row = value as Record<string, unknown>
  const label = row.label ?? (row.key || row.prompt || row.id), group = row.group ?? (row.tags || 'Ungrouped')
  if (typeof label !== 'string' || !label.trim() || typeof group !== 'string' || !group.trim() ||
      typeof row.expected !== 'string' || !row.expected.trim() || typeof row.actual !== 'string') {
    throw new Error(`Case ${index} needs a name, category, expected text and observed text.`)
  }
  const id = row.id ?? 'case-' + JSON.stringify([group.trim(), label.trim()])
  if (typeof id !== 'string' || !id.trim() || [id, label, group, row.expected, row.actual].some(text => text.length > 8000)) throw new Error(`Invalid ID or oversized text in case ${index}.`)
  return { id: id.trim(), label: label.trim(), group: group.trim(), expected: row.expected, actual: row.actual }
}
function entries(data: unknown): EvaluationCase[] {
  if (!Array.isArray(data) || data.length === 0 || data.length > maxRecords) throw new Error('Supply between 1 and 500 cases.')
  const cases = data.map((item, i) => entry(item, i + 1))
  const known = new Set<string>()
  for (const row of cases) {
    if (known.has(row.id)) throw new Error(`Duplicate case ID: ${row.id}.`)
    known.add(row.id)
  }
  return cases
}
export function readQualityFile(text: string, name: string, now: string, id: string): Run {
  if (new TextEncoder().encode(text).length > 1_000_000) throw new Error('Choose a file up to 1 MB.')
  const source = text.replace(/^\uFEFF/, '')
  const defaultName = name.replace(/\.(jsonl|ndjson|json)$/i, '') || 'Imported run'
  let data: unknown
  if (/\.(ndjson|jsonl)$/i.test(name)) {
    const rows: unknown[] = []
    for (const [index, line] of source.split(/\r?\n/).entries()) {
      if (!line.trim()) continue
      try { rows.push(JSON.parse(line)) } catch { throw new Error(`Line ${index + 1} is not valid JSON.`) }
    }
    data = rows
  } else {
    try { data = JSON.parse(source) } catch { throw new Error('Choose valid JSON, or a .jsonl file with one case per line.') }
  }
  if (Array.isArray(data)) return { id, label: defaultName, at: now, cases: entries(data) }
  if (!data || typeof data !== 'object') throw new Error('Expected an array of cases or a named run.')
  const obj = data as Record<string,unknown>
  let cases: EvaluationCase[], label: string
  if ('rows' in obj && 'policy' in obj) {
    const run = parseDataset(obj)
    label = run.name; cases = entries(run.rows)
  } else {
    if (typeof obj.label !== 'string' || !obj.label.trim()) throw new Error('A named snapshot needs a label.')
    label = obj.label.trim(); cases = entries(obj.cases)
  }
  const time = obj.at ?? obj.recordedAt ?? obj.createdAt ?? now
  if (typeof time !== 'string' || !/^\d{4}-\d\d-\d\dT/.test(time) || !/(Z|[+-]\d\d:\d\d)$/.test(time) || !Number.isFinite(Date.parse(time))) throw new Error('Use an ISO timestamp with a timezone for the run.')
  const storedId = obj.id ?? id
  if (typeof storedId !== 'string' || !storedId.trim() || storedId.length > 400) throw new Error('Invalid run ID.')
  return { id: storedId, label, at: new Date(time).toISOString(), cases }
}
export function orderedRuns(runs: Run[]) {
  return [...runs].sort((a,b) => Date.parse(a.at) - Date.parse(b.at))
}
const normalized = (text: string) => text.trim().toLowerCase()
export function compareQuality(base: Run, next: Run) {
  const previous = new Map(base.cases.map(row => [row.id, row]))
  let fixed = 0, regressed = 0, changed = 0, added = 0, paired = 0, beforePass = 0, afterPass = 0
  for (const row of next.cases) {
    const initial = previous.get(row.id)
    if (!initial) { added++; continue }
    previous.delete(row.id)
    if (normalized(initial.expected) !== normalized(row.expected)) { changed++; continue }
    paired++
    const before = passes(initial), after = passes(row)
    if (before) beforePass++
    if (after) afterPass++
    if (before && !after) regressed++
    if (!before && after) fixed++
  }
  return { paired, fixed, regressed, changed, added, removed: previous.size, delta: paired ? 100 * (afterPass - beforePass) / paired : null }
}

export function qualityReasons(state:QualityState,run:Run) {
  const base=state.runs.find(item=>item.id===state.baseline)!
  const reasons:string[]=[]
  if(rate(run)<state.floor)reasons.push('Below the '+state.floor+'% threshold')
  const delta=compareQuality(base,run).delta
  if(state.maxDrop!==null && run.id!==base.id && Date.parse(run.at)>=Date.parse(base.at) && delta!==null && delta < -state.maxDrop)
    reasons.push('Dropped '+Number((-delta).toFixed(1))+' pp vs '+base.label+' (limit '+state.maxDrop+' pp)')
  return reasons
}
