export const recording = 'release-review.v1'
const encoder = new TextEncoder()
const maxBytes = 64 * 1024
export interface AnswerCursor { offset: number; rows: string[]; text: string; done: boolean }
export const emptyCursor: AnswerCursor = { offset: 0, rows: [], text: '', done: false }

function append(cursor: AnswerCursor, line: string): AnswerCursor {
  const row = JSON.parse(line)
  if (!row || row.stream !== recording || row.seq !== cursor.rows.length + 1 || typeof row.text !== 'string' ||
    typeof row.last !== 'boolean' || cursor.done || cursor.rows.length >= 256)
    throw new Error('The recording sequence changed. Reset the recording to restart.')
  const offset = cursor.offset + encoder.encode(line + '\n').byteLength
  if (offset > maxBytes) throw new Error('The recording exceeds the supported size.')
  return { offset, rows:[...cursor.rows,line], text:cursor.text + row.text, done:row.last }
}
export function restoreCursor(value: string | null): AnswerCursor {
  if (!value || value.length > maxBytes) return emptyCursor
  try {
    const rows = JSON.parse(value)
    if (!Array.isArray(rows) || !rows.every(line=>typeof line === 'string')) return emptyCursor
    return rows.reduce(append, emptyCursor)
  } catch { return emptyCursor }
}
export async function consumeAnswer(url: string, saved: AnswerCursor, one: boolean, signal: AbortSignal, onPart: (next: AnswerCursor) => void) {
  if (saved.done) return saved
  const response = await fetch(url, { signal, cache:'no-store', headers:saved.offset ? { Range:'bytes=' + saved.offset + '-' } : {} })
  if (!response.ok || !response.body) throw new Error('The recording could not be read (HTTP ' + response.status + ').')
  const range = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('content-range') ?? '')
  if (response.status === 206 && (!range || Number(range[1]) !== saved.offset)) {
    await response.body.cancel()
    throw new Error('The server returned a different byte range. Reset the recording to restart.')
  }
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal:true })
  let cursor = saved
  let skip = response.status === 200 ? saved.rows.length : 0
  let buffer = ''
  let received = 0
  try {
    while (true) {
      const part = await reader.read()
      if (part.done) break
      received += part.value.byteLength
      if (received > maxBytes) throw new Error('The recording exceeds the supported size.')
      buffer += decoder.decode(part.value,{stream:true})
      let newline
      while ((newline = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0,newline)
        buffer = buffer.slice(newline + 1)
        if (skip) {
          if (line !== saved.rows[saved.rows.length - skip]) throw new Error('The source changed since the last part. Reset the recording to restart.')
          skip--
          continue
        }
        cursor = append(cursor,line)
        onPart(cursor)
        if (one || cursor.done) return cursor
      }
    }
    decoder.decode()
    throw new Error('The connection ended before the final part. The last complete part is saved.')
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock() }
}
