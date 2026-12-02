import { serializeTable, type Format } from '../artifacts/data'
import { maxImportBytes } from './import-data'

export type Codec = 'auto' | 'utf-8' | 'windows-1252' | 'utf-16le'
export interface SourceTab { name: string; text: string }
export interface FileSource { tabs: SourceTab[]; format: Format; kind: string; encoding?: string }

function decode(bytes: Uint8Array, codec: Codec) {
  if (codec !== 'auto') return { text: new TextDecoder(codec, { fatal: true }).decode(bytes), encoding: codec }
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return { text: new TextDecoder('utf-16le').decode(bytes), encoding: 'utf-16le' }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return { text: new TextDecoder('utf-16be').decode(bytes), encoding: 'utf-16be' }
  try { return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'utf-8' } }
  catch { return { text: new TextDecoder('windows-1252').decode(bytes), encoding: 'windows-1252' } }
}

// Check XLSX central-directory bounds before passing the workbook to the XML reader.
function checkWorkbook(bytes: Uint8Array) {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const fail = () => { throw new Error('Choose a valid, unencrypted XLSX workbook.') }
  let footer = bytes.length - 22
  while (footer >= 0 && footer >= bytes.length - 65557 && data.getUint32(footer, true) !== 0x06054b50) footer--
  if (footer < 0 || footer < bytes.length - 65557 || data.getUint16(footer + 4, true) || data.getUint16(footer + 6, true)) fail()
  let pos = data.getUint32(footer + 16, true), total = 0
  const count = data.getUint16(footer + 10, true)
  if (!count || count > 256) throw new Error('Use a workbook with up to 256 archived entries.')
  for (let i = 0; i < count; i++) {
    if (pos + 46 > footer || data.getUint32(pos, true) !== 0x02014b50 || (data.getUint16(pos + 8, true) & 1)) fail()
    total += data.getUint32(pos + 24, true)
    if (total > 8_000_000) throw new Error('Choose a workbook under 8 MB when expanded.')
    pos += 46 + data.getUint16(pos + 28, true) + data.getUint16(pos + 30, true) + data.getUint16(pos + 32, true)
  }
  if (pos > footer) fail()
}

export async function readFileSource(file: File, codec: Codec): Promise<FileSource> {
  if (!file.size || file.size > maxImportBytes) throw new Error('Choose a nonempty file up to 1 MB.')
  const ext = file.name.split('.').at(-1)?.toLowerCase()
  if (!ext || !['csv', 'tsv', 'json', 'xlsx'].includes(ext)) throw new Error('Choose a CSV, TSV, JSON or XLSX file.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (ext === 'xlsx') {
    checkWorkbook(bytes)
    const read = (await import('read-excel-file/browser')).default
    const sheets = await read(file)
    if (!sheets.length) throw new Error('This workbook has no worksheets.')
    return {
      kind: 'XLSX', format: 'csv',
      tabs: sheets.map(sheet => {
        if (sheet.data.length > 501 || sheet.data.some(row => row.length > 32)) throw new Error('Use up to 32 columns and 500 data rows per worksheet.')
        const width = Math.max(0, ...sheet.data.map(row => row.length))
        const values = sheet.data.map(row => Array.from({ length: width }, (_, i) => {
          const cell = row[i]; return cell instanceof Date ? cell.toISOString() : String(cell ?? '')
        }))
        return { name: sheet.sheet, text: serializeTable(values, 'csv') }
      }),
    }
  }
  const { text, encoding } = decode(bytes, codec)
  return { kind: ext.toUpperCase(), format: ext as Format, encoding, tabs: [{ name: file.name, text }] }
}

export async function fetchSource(address: string, signal: AbortSignal) {
  const url = new URL(address)
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Use an HTTPS file URL without embedded credentials.')
  const res = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
  if (!res.ok || !res.body) throw new Error('The source could not be downloaded. Check the URL and cross-origin access.')
  if (Number(res.headers.get('content-length')) > maxImportBytes) throw new Error('Choose a remote file up to 1 MB.')
  const chunks: ArrayBuffer[] = []
  const reader = res.body.getReader()
  let count = 0
  try {
    for (;;) {
      const part = await reader.read(); if (part.done) break
      count += part.value.byteLength
      if (count > maxImportBytes) { await reader.cancel(); throw new Error('Choose a remote file up to 1 MB.') }
      chunks.push(new Uint8Array(part.value).buffer)
    }
  } finally { reader.releaseLock() }
  let name = url.pathname.split('/').at(-1) || 'remote'
  if (!/\.(csv|tsv|json|xlsx)$/i.test(name)) {
    const content = res.headers.get('content-type') ?? ''
    const ext = /spreadsheetml/i.test(content) ? 'xlsx' : /json/i.test(content) ? 'json' : /tab-separated/i.test(content) ? 'tsv' : /csv/i.test(content) ? 'csv' : ''
    if (ext) name += '.' + ext
  }
  return new File(chunks, name)
}
