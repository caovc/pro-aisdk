export interface CaseDraft {
  label: string
  group: string
  expected: string
  actual: string
}

export interface EvaluationCase extends CaseDraft {
  id: string
}

export interface Run {
  id: string
  label: string
  at: string
  cases: EvaluationCase[]
}

export const emptyCase: CaseDraft = { label: '', group: 'Timing', expected: '', actual: '' }

export const caseSeed: EvaluationCase[] = [
  { id: 'trial-1', label: 'First pickup window', group: 'Timing', expected: '09:00', actual: '09:00' },
  { id: 'trial-2', label: 'Last pickup window', group: 'Timing', expected: '17:00', actual: '19:00' },
  { id: 'trial-3', label: 'Equipment shelf', group: 'Routing', expected: 'Aisle C', actual: 'Aisle C' },
  { id: 'trial-4', label: 'Cold storage shelf', group: 'Routing', expected: 'Bay 4', actual: 'Aisle A' },
]

export const runSeed: Run[] = [
  { id: 'baseline', label: 'Baseline', at: '2026-11-16T09:00:00.000Z', cases: caseSeed.map(item => ({ ...item, actual: item.expected })) },
  { id: 'candidate', label: 'First candidate', at: '2026-11-18T14:15:00.000Z', cases: caseSeed },
]

export function passes(item: EvaluationCase) {
  return item.expected.trim().toLowerCase() === item.actual.trim().toLowerCase()
}

export function rate(run: Run) {
  return run.cases.length ? 100 * run.cases.filter(passes).length / run.cases.length : 0
}

export function failureGroups(items: EvaluationCase[]) {
  const groups = new Map<string, EvaluationCase[]>()
  for (const item of items) {
    if (passes(item)) continue
    const group = groups.get(item.group) ?? []
    group.push(item)
    groups.set(item.group, group)
  }
  return [...groups].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
}
