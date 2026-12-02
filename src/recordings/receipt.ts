export interface UsageReceipt { model: string; inputTokens: number; outputTokens: number; totalCost: number | null; categories: {label: string; tokens: number}[] }
function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}
function count(value: unknown, fallback?: number) {
  if (value === undefined && fallback !== undefined) return fallback
  if (!Number.isSafeInteger(value) || Number(value) < 0) throw new Error('Token counts must be nonnegative whole numbers.')
  return Number(value)
}
export function readUsageReceipt(value: unknown): UsageReceipt {
  const data = object(value)
  const usage = object(data.usage ?? data)
  const inputTokens = count(usage.inputTokens)
  const outputTokens = count(usage.outputTokens)
  const input = object(usage.inputTokenDetails)
  const output = object(usage.outputTokenDetails)
  const read = count(input.cacheReadTokens ?? usage.cachedInputTokens, 0)
  const write = count(input.cacheWriteTokens, 0)
  const reasoning = count(output.reasoningTokens ?? usage.reasoningTokens, 0)
  if (read + write > inputTokens || reasoning > outputTokens) throw new Error('Category counts exceed their input or output total.')
  const price = data.totalCost ?? object(object(data.providerMetadata).gateway).cost
  const totalCost = price === undefined ? null : (typeof price === 'number' || (typeof price === 'string' && /^\d+(\.\d+)?$/.test(price))) ? Number(price) : NaN
  if (totalCost !== null && (!Number.isFinite(totalCost) || totalCost < 0)) throw new Error('The reported USD amount is invalid.')
  const model = object(data.response).modelId ?? data.model
  return {model: typeof model === 'string' && model.trim() ? model.slice(0, 100) : 'Imported model', inputTokens, outputTokens, totalCost,
    categories:[{label:'Input',tokens:inputTokens - read - write},{label:'Cached input',tokens:read},{label:'Cache write',tokens:write},{label:'Output',tokens:outputTokens - reasoning},{label:'Reasoning',tokens:reasoning}]}
}
