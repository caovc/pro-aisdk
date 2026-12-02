import {readUsageReceipt} from '../recordings/receipt.ts'

export interface Rate { input: number; output: number }
export interface Sample { model: string; input: number; output: number; reported: number | null; durationMs?: number }
export function parseSamples(text: string): Sample[] {
  const data: unknown = JSON.parse(text)
  const values = Array.isArray(data) ? data : [data]
  if (!values.length || values.length > 500) throw new Error('Choose between 1 and 500 usage receipts.')
  return values.map(value => {
    const usage = readUsageReceipt(value)
    const durationMs = value && typeof value === 'object' && 'durationMs' in value ? value.durationMs : undefined
    if (durationMs !== undefined && (typeof durationMs !== 'number' || !Number.isFinite(durationMs) || durationMs < 0)) throw new Error('Duration must be a nonnegative number of milliseconds.')
    return {model:usage.model,input:usage.inputTokens,output:usage.outputTokens,reported:usage.totalCost,...(typeof durationMs === 'number' ? {durationMs} : {})}
  })
}
export function quote(samples: Sample[], rates: Rate, count: number, usdPerCredit: number) {
  const valid = samples.length && [rates.input,rates.output,count,usdPerCredit].every(value => Number.isFinite(value) && value >= 0)
    && Number.isSafeInteger(count) && usdPerCredit > 0 && samples.every(s => Number.isSafeInteger(s.input) && Number.isSafeInteger(s.output) && s.input >= 0 && s.output >= 0)
  if (!valid) return null
  const costs = samples.map(sample => sample.reported ?? (sample.input * rates.input + sample.output * rates.output) / 1_000_000)
  const mean = costs.reduce((sum,cost) => sum + cost,0) / costs.length
  const usd = mean * count
  const credits = Math.ceil(Number((usd / usdPerCredit).toPrecision(12)))
  if (!Number.isSafeInteger(credits)) return null
  return {count,usd,credits,min: Math.min(...costs) * count,max: Math.max(...costs) * count}
}
