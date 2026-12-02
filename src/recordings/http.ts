import type { HttpExchange, RunRecord } from './records'

const headerNames = ['content-type', 'cache-control', 'ratelimit-limit', 'ratelimit-remaining', 'ratelimit-reset', 'retry-after', 'x-ratelimit-limit-requests', 'x-ratelimit-remaining-requests', 'x-ratelimit-limit-tokens', 'x-ratelimit-remaining-tokens']
export function publicHeaders(headers: Headers) {
  return Object.fromEntries(headerNames.flatMap(name => {
    const value = headers.get(name)
    return value === null ? [] : [[name, value]]
  }))
}
export function deadline(value: string | null | undefined, now: number, allowDate = false) {
  if (!value) return null
  if (/^\d+$/.test(value)) {
    const end = now + Number(value) * 1000
    return Number.isSafeInteger(end) ? end : null
  }
  if (!allowDate || !/GMT$/i.test(value)) return null
  const end = Date.parse(value)
  return Number.isFinite(end) ? Math.max(now, end) : null
}
export function readQuota(headers: Headers, now: number) {
  function count(...names: string[]) {
    for (const name of names) {
      const text = headers.get(name)?.split(';')[0].trim()
      if (text && /^\d+$/.test(text) && Number.isSafeInteger(Number(text))) return Number(text)
    }
    return null
  }
  return {limit: count('ratelimit-limit', 'x-ratelimit-limit-requests'), remaining: count('ratelimit-remaining', 'x-ratelimit-remaining-requests'),
    tokens: count('x-ratelimit-limit-tokens'), tokensRemaining: count('x-ratelimit-remaining-tokens'),
    retryAt: deadline(headers.get('retry-after'), now, true), resetAt: deadline(headers.get('ratelimit-reset'), now)}
}
export function parseHeaderText(text: string) {
  const headers = new Headers()
  for (const line of text.split(/\r?\n/)) {
    const split = line.indexOf(':')
    const name = line.slice(0, split).trim().toLowerCase()
    if (split > 0 && headerNames.includes(name)) headers.set(name, line.slice(split + 1).trim())
  }
  return headers
}
export function localDiagnostics() {
  return ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
}
export async function captureHttp(target: HttpExchange['target'], signal: AbortSignal): Promise<RunRecord> {
  const path = target === 'gallery' ? new URL('./recordings/dispatch.json', document.baseURI).pathname : '/api/chat/diagnostics'
  if (target === 'diagnostics' && !localDiagnostics()) throw new Error('Open the diagnostics on localhost.')
  const startedAt = new Date().toISOString()
  const start = performance.now()
  const response = await fetch(path, {method: 'GET', headers: {Accept:'application/json'}, cache: 'no-store', credentials:'omit', redirect:'error', signal})
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error(target === 'diagnostics' ? 'Start npm run dev:api and try again.' : 'The gallery document is unavailable.')
  const received = Math.max(0, Math.round(performance.now() - start))
  const json = await response.json()
  if (json?.service !== (target === 'gallery' ? 'Fieldwork library' : 'Recording diagnostics')) throw new Error('Unexpected response from the recording source.')
  // Only fields belonging to the two published diagnostic schemas enter the log.
  const body = target === 'gallery' ? {service: json.service, title: json.title, entries: json.entries} : {service: json.service, outcome: json.outcome, remaining: json.remaining}
  const total = Math.max(received, Math.round(performance.now() - start))
  const http: HttpExchange = {target, method:'GET', path, startedAt, headers:publicHeaders(response.headers), body}
  return {id: 'HTTP-' + crypto.randomUUID(), task: target === 'gallery' ? 'Read gallery document' : 'Check local quota', spans:[
    {id:'http', label:'GET ' + path, startMs:0, durationMs:total, detail:'Browser fetch and JSON decoding.', input:{method:'GET', path, headers:{accept:'application/json'}}, output:body,
      request:{provider:target === 'gallery' ? 'Gallery HTTP' : 'Local HTTP', status:response.status, input:0, output:0, http}},
    {id:'headers',parentId:'http',label:'Receive headers',startMs:0,durationMs:received,detail:'Elapsed time until fetch returned response headers.',output:http.headers},
    {id:'body',parentId:'http',label:'Read response body',startMs:received,durationMs:total-received,detail:'Elapsed time spent reading the body and decoding JSON.',output:body},
  ]}
}
