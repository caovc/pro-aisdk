import { evaluate, type Rule, type Trial } from './evaluate.ts'

export interface Case extends Trial {
  id: string
  prompt: string
  context: string
  tags: string
  judge?: { score: number; reason: string }
}
export interface Policy extends Rule { judgeWeight: number; rubric: string }
export interface Dataset { name: string; rows: Case[]; policy: Policy }
export interface Suite { draft: Dataset; baseline: Dataset; versions: Dataset[] }

const policy: Policy = {
  minScore: 85, maxLatency: 900, judgeWeight: 0,
  rubric: 'Does the answer follow the supplied service instructions?',
}
const rows: Case[] = [
  { id: 'gate', key: 'Dispatch note', prompt: 'When does Gate C close?', context: 'Gate C closes at nine.', tags: 'dispatch', expected: 'Gate C closes at nine', actual: 'Gate C closes at eight', latency: 730 },
  { id: 'refill', key: 'Service desk', prompt: 'Where can I refill my bottle?', context: 'The refill station is upstairs.', tags: 'facilities', expected: 'The refill station is upstairs', actual: 'The refill station is upstairs', latency: 380 },
  { id: 'pack', key: 'Packing list', prompt: 'What should I bring?', context: 'Carry a map and torch.', tags: 'field guide', expected: 'Carry a map and torch', actual: 'Carry a map', latency: 1250 },
]
export function initialSuite(): Suite {
  const draft = { name: 'Field desk · current', rows, policy }
  const baseline = { ...structuredClone(draft), name: 'Field desk · first run', rows: structuredClone(rows).map(row => row.id === 'gate' ? { ...row, actual: row.expected } : row) }
  return { draft, baseline, versions: [] }
}

export function parseJudge(data: unknown): Case['judge'] {
  if (!data || typeof data !== 'object' || !('score' in data) || !('reason' in data)
    || typeof data.score !== 'number' || !Number.isFinite(data.score) || data.score < 0 || data.score > 100
    || typeof data.reason !== 'string' || !data.reason.trim()) throw new Error('A judge result needs a score from 0 to 100 and an explanation.')
  return { score: data.score, reason: data.reason }
}
export function parseDataset(data: unknown): Dataset {
  if (!data || typeof data !== 'object' || !('name' in data) || typeof data.name !== 'string' || !data.name.trim()
    || !('rows' in data) || !Array.isArray(data.rows) || !data.rows.length || data.rows.length > 500
    || !('policy' in data) || !data.policy || typeof data.policy !== 'object') throw new Error('Import a named run with a policy and 1–500 cases.')
  const config = data.policy as Partial<Policy>
  const within = (v: unknown, limit: number) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= limit
  if (!within(config.minScore, 100) || !within(config.maxLatency, Number.MAX_SAFE_INTEGER) || !within(config.judgeWeight, 100) || typeof config.rubric !== 'string') throw new Error('Invalid evaluation policy.')
  const ids = new Set<string>()
  const cases: Case[] = data.rows.map(row => {
    if (!row || typeof row !== 'object' || ['id','key','prompt','context','tags','expected','actual'].some(field => typeof row[field] !== 'string')
      || !row.id.trim() || ids.has(row.id) || !within(row.latency, Number.MAX_SAFE_INTEGER)) throw new Error('Each case needs a unique ID, its text fields and a valid latency.')
    ids.add(row.id)
    const { id, key, prompt, context, tags, expected, actual, latency } = row
    return { id, key, prompt, context, tags, expected, actual, latency, ...(row.judge === undefined ? {} : { judge: parseJudge(row.judge) }) }
  })
  return { name: data.name, policy: config as Policy, rows: cases }
}

export function measure(data: Dataset) {
  const { policy } = data
  return evaluate(data.rows, policy).map((trial, index) => {
    const row = data.rows[index]
    const pending = policy.judgeWeight > 0 && !row.judge
    const score = Math.round((trial.score * (100 - policy.judgeWeight) + (row.judge?.score ?? 0) * policy.judgeWeight) / 100)
    const issues = [
      ...(pending ? ['Judge required'] : score < policy.minScore ? ['Below target'] : []),
      ...(row.latency > policy.maxLatency ? ['Over time'] : []),
    ]
    return { row, score: pending ? null : score, overlap: trial.score, issues, pass: !issues.length }
  })
}

// Wilson's 95% interval for an observed binomial pass rate.
export function passInterval(passed: number, size: number) {
  if (!size) return null
  const p = passed / size, z = 1.96, z2 = z * z
  const center = p + z2 / (2 * size)
  const margin = z * Math.sqrt((p * (1 - p) + z2 / (4 * size)) / size)
  const scale = 100 / (1 + z2 / size)
  return [Math.max(0, Math.round((center - margin) * scale)), Math.min(100, Math.round((center + margin) * scale))]
}

export function pairedRuns(before: Dataset, after: Dataset) {
  const baseline = new Map(measure(before).map(item => [item.row.id, item]))
  return measure(after).flatMap(next => {
    const previous = baseline.get(next.row.id)
    if (!previous || (['prompt','expected','context'] as const).some(key => previous.row[key] !== next.row[key])) return []
    return [{ previous, next }]
  })
}
