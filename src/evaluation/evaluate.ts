export interface Trial { key: string; expected: string; actual: string; latency: number }
export interface Rule { minScore: number; maxLatency: number }
export function evaluate(rows: Trial[], rule: Rule) {
  return rows.map(row => {
    const tokens = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [])
    const expected = tokens(row.expected)
    const actual = tokens(row.actual)
    const correct = [...expected].filter(token => actual.has(token)).length
    const total = actual.size + expected.size
    const score = total > 0 ? Math.round(200 * correct / total) : 0
    const issues = [
      ...(score < rule.minScore ? ['Content mismatch'] : []),
      ...(row.latency > rule.maxLatency ? ['Slow response'] : []),
    ]
    return { ...row, score, issues }
  })
}
