import { evaluate, type Rule, type Trial } from './evaluate.ts'

import { initialCriteria, parseCriteria, type Criterion, type Assessment } from './rubrics.ts'

export interface Case extends Trial {
  feedback?: 'up' | 'down'
  assessments?: Record<string,Assessment>
  id: string
  prompt: string
  context: string
  tags: string
  judge?: { score: number; reason: string }
}
export interface Policy extends Rule { judgeWeight: number; rubric: string; criteria?: Criterion[] }
export interface Dataset { name: string; rows: Case[]; policy: Policy }
export interface Suite { draft: Dataset; baseline: Dataset; versions: Dataset[] }

const policy: Policy = {
  criteria: initialCriteria(), minScore: 85, maxLatency: 900, judgeWeight: 0,
  rubric: 'Does the answer follow the supplied service instructions?',
}
const rows: Case[] = [
  { feedback:'down', assessments:{grounding:{answer:'false',reason:'The closing hour differs from the field notes.'},coverage:{answer:'1',reason:'Names the gate and gives an incorrect hour.'}}, id: 'gate', key: 'Dispatch note', prompt: 'When does Gate C close?', context: 'Gate C closes at nine.', tags: 'dispatch', expected: 'Gate C closes at nine', actual: 'Gate C closes at eight', latency: 730 },
  { feedback:'up', assessments:{grounding:{answer:'true',reason:'The location matches the station guide.'},coverage:{answer:'2',reason:'The requested location is present.'}}, id: 'refill', key: 'Service desk', prompt: 'Where can I refill my bottle?', context: 'The refill station is upstairs.', tags: 'facilities', expected: 'The refill station is upstairs', actual: 'The refill station is upstairs', latency: 380 },
  { id: 'pack', key: 'Packing list', prompt: 'What should I bring?', context: 'Carry a map and torch.', tags: 'field guide', expected: 'Carry a map and torch', actual: 'Carry a map', latency: 1250 },
]
export function initialSuite(): Suite {
  const draft = { name: 'Field desk · current', rows, policy }
  const baseline = { ...structuredClone(draft), name: 'Field desk · first run', rows: structuredClone(rows).map(row => row.id === 'gate' ? { ...row, actual: row.expected, assessments:{grounding:{answer:'true',reason:'The hour matches the notes.'},coverage:{answer:'2',reason:'Includes location and time.'}} } : row) }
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
  const criteria = config.criteria === undefined ? undefined : parseCriteria(config.criteria)
  const ids = new Set<string>()
  const cases: Case[] = data.rows.map(row => {
    if (!row || typeof row !== 'object' || ['id','key','prompt','context','tags','expected','actual'].some(field => typeof row[field] !== 'string')
      || !row.id.trim() || ids.has(row.id) || !within(row.latency, Number.MAX_SAFE_INTEGER)) throw new Error('Each case needs a unique ID, its text fields and a valid latency.')
    ids.add(row.id)
    const { id, key, prompt, context, tags, expected, actual, latency } = row
    if (row.feedback!==undefined && row.feedback!=='up' && row.feedback!=='down') throw new Error('Feedback must be up or down.')
    if (row.assessments !== undefined) {
      if (!row.assessments || typeof row.assessments !== 'object' || Array.isArray(row.assessments)) throw new Error('Invalid criterion measurements.')
      for (const [criterionId, entry] of Object.entries(row.assessments)) {
        const assessment = entry as Partial<Assessment> | null
        const definition = criteria?.find(item=>item.id===criterionId)
        if (!assessment || typeof assessment.reason !== 'string' || !definition?.levels.some(level=>level.key===assessment.answer)) throw new Error('A criterion answer must match an available level.')
      }
    }
    return { ...(row.feedback ? {feedback:row.feedback} : {}), ...(row.assessments ? {assessments:row.assessments} : {}), id, key, prompt, context, tags, expected, actual, latency, ...(row.judge === undefined ? {} : { judge: parseJudge(row.judge) }) }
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
      ...(policy.criteria ?? []).filter(c=>{
        const answer = row.assessments?.[c.id]?.answer
        const level = c.levels.find(item=>item.key===answer)
        return level!==undefined && level.points<c.threshold
      }).map(c=>c.id+' below pass mark'),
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

export type MetricVerdict = 'Better' | 'Worse' | 'No material change' | 'More samples needed'
export type ImpactMetric = 'score' | 'overlap' | 'latency' | 'feedback'

// Two-sided 95% Student-t values. Between table entries use the smaller degrees
// of freedom so the reported interval is conservative.
const criticalValues = [[1,12.706],[2,4.303],[3,3.182],[4,2.776],[5,2.571],[6,2.447],[7,2.365],[8,2.306],[9,2.262],[10,2.228],[12,2.179],[15,2.131],[20,2.086],[30,2.043],[60,2.001],[120,1.98]] as const
export function summarizeChange(pairs:ReturnType<typeof pairedRuns>, metric:ImpactMetric) {
  const observations = pairs.flatMap(({previous,next})=>{
    const value = (result:typeof next) => {
      if(metric==='feedback') return result.row.feedback ? (result.row.feedback==='up' ? 100 : 0) : null
      return metric==='latency' ? result.row.latency : result[metric]
    }
    const before=value(previous),after=value(next)
    return before===null || after===null ? [] : [{before,after}]
  })
  const n=observations.length
  const margin=metric==='latency' ? 50 : 2
  const mean=(values:number[])=>values.reduce((sum,v)=>sum+v,0)/values.length
  const before=n?mean(observations.map(p=>p.before)):null
  const after=n?mean(observations.map(p=>p.after)):null
  const differences=observations.map(p=>p.after-p.before)
  const change=n?mean(differences):null
  let interval:[number,number] | null=null
  let verdict:MetricVerdict='More samples needed'
  let required:number | null=null
  if(n>=2 && change!==null){
    const variance=differences.reduce((s,d)=>s+(d-change)**2,0)/(n-1)
    const critical=[...criticalValues].reverse().find(([df])=>df<=n-1)![1]
    const half=critical*Math.sqrt(variance/n)
    interval=[change-half,change+half]
    const [low,high]=metric==='latency' ? [-interval[1],-interval[0]] : interval
    if(low>margin) verdict='Better'
    else if(high< -margin) verdict='Worse'
    else if(low>= -margin && high<=margin) verdict='No material change'
    else required=Math.max(1,Math.ceil(1.96**2*variance/margin**2)-n)
  }
  return {before,after,n,interval,verdict,margin,required}
}
