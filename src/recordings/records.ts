export type Provider = 'Cedar' | 'Linden'
export interface Span {
  id: string
  parentId?: string
  input?: unknown
  output?: unknown
  label: string
  startMs: number
  durationMs: number
  detail: string
  request?: { provider: Provider | 'Gallery HTTP' | 'Local HTTP'; status: number; input: number; output: number; http?: HttpExchange }
}
export interface HttpExchange {
  target: 'gallery' | 'diagnostics'
  method: 'GET'
  path: string
  startedAt: string
  headers: Record<string, string>
  body: unknown
}
export interface RunRecord {
  id: string
  task: string
  spans: readonly Span[]
}

export const pricesPerMillion = {
  Cedar: { input: 1, output: 4 },
  Linden: { input: 2, output: 6 },
}

export const exampleRuns: RunRecord[] = [
  { id: 'FW-218', task: 'Index workshop notes', spans: [
    { id: 'intake', label: 'Read brief', startMs: 0, durationMs: 35, detail: 'Opened the local workshop transcript.' },
    { id: 'extract', label: 'Extract topics', startMs: 35, durationMs: 610, detail: 'Extracted five topics.', request: { provider: 'Cedar', status: 200, input: 1100, output: 160 } },
    { id: 'rank', label: 'Rank results', startMs: 645, durationMs: 96, detail: 'Provider concurrency limit reached. Try again after the quota window.', request: { provider: 'Linden', status: 429, input: 0, output: 0 } },
  ] },
  { id: 'FW-217', task: 'Summarize field notes', spans: [
    { id: 'open', label: 'Load notes', startMs: 0, durationMs: 22, detail: 'Loaded the three selected notes.' },
    { id: 'draft', label: 'Prepare summary', startMs: 22, durationMs: 840, detail: 'Prepared a four-paragraph draft.', request: { provider: 'Linden', status: 200, input: 2300, output: 320 } },
    { id: 'review', label: 'Review citations', startMs: 862, durationMs: 185, detail: 'Matched three citations to source notes.', request: { provider: 'Cedar', status: 200, input: 720, output: 42 } },
  ] },
  { id: 'FW-216', task: 'Label new arrivals', spans: [
    { id: 'parse', label: 'Read items', startMs: 0, durationMs: 45, detail: 'Parsed seven lines from the manifest.' },
    { id: 'tag', label: 'Assign labels', startMs: 45, durationMs: 408, detail: 'Assigned a category to every item.', request: { provider: 'Cedar', status: 200, input: 420, output: 60 } },
  ] },
]

export const hasFailure = (span: Span) => (span.request?.status ?? 200) >= 400

export function spanCost(span: Span) {
  if (!span.request) return 0
  const { provider, input, output } = span.request
  if (provider !== 'Cedar' && provider !== 'Linden') return 0
  const rates = pricesPerMillion[provider]
  return (input * rates.input + output * rates.output) / 1_000_000
}

export function summarize(run: RunRecord) {
  return {
    durationMs: Math.max(0, ...run.spans.map(span => span.startMs + span.durationMs)),
    tokens: run.spans.reduce((sum, {request}) => sum + (request?.input ?? 0) + (request?.output ?? 0), 0),
    cost: run.spans.reduce((sum, span) => sum + spanCost(span), 0),
    status: run.spans.some(hasFailure) ? 'Failed' : 'Completed',
  }
}

export interface Quota { requests: number; tokens: number }
export const providerLimits: Record<Provider, Quota> = {
  Cedar: { requests: 3, tokens: 2000 },
  Linden: { requests: 5, tokens: 3000 },
}
export interface UsageEvent { provider: Provider; time: number; tokens: number }
export function quotaAt(events: UsageEvent[], provider: Provider, now: number) {
  const current = events.filter(event => event.provider === provider && event.time <= now && event.time > now - 60)
  return { requests: current.length, tokens: current.reduce((sum, event) => sum + event.tokens, 0) }
}

export function consume(events: UsageEvent[], provider: Provider, now: number, tokens: number) {
  const used = quotaAt(events, provider, now)
  const limit = providerLimits[provider]
  if (!Number.isSafeInteger(tokens) || tokens < 1) return { events, message: 'Enter a positive whole token count.' }
  if (used.requests + 1 > limit.requests || used.tokens + tokens > limit.tokens) {
    return { events, message: 'Request rejected by the current quota.' }
  }
  return { events: [...events.filter(e => e.time > now - 60), {provider, time: now, tokens}], message: 'Request accepted.' }
}
