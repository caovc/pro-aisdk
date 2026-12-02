export interface DiffLine {
  id: string
  type: 'same' | 'added' | 'removed'
  text: string
  before?: number
  after?: number
  hunk?: string
}
export interface DiffFile {
  path: string
  lines: readonly DiffLine[]
  startBefore?: number
  startAfter?: number
  patch?: string
}

const prefixes = { same: ' ', removed: '-', added: '+' }

export function filePatch(file: DiffFile): string {
  if (file.patch) return file.patch
  const beforeCount = file.lines.filter(line => line.type !== 'added').length
  const afterCount = file.lines.filter(line => line.type !== 'removed').length
  const before = Math.max(0, (file.startBefore ?? 1) - (beforeCount ? 0 : 1))
  const after = Math.max(0, (file.startAfter ?? 1) - (afterCount ? 0 : 1))
  return ['--- a/' + file.path, '+++ b/' + file.path, '@@ -' + before + ',' + beforeCount + ' +' +
    after + ',' + afterCount + ' @@', ...file.lines.map(line => prefixes[line.type] + line.text), ''].join('\n')
}

function diffPath(line: string) {
  const literal = line.slice(4).split('\t')[0]
  if (literal.startsWith('"')) {
    try { return String(JSON.parse(literal)).replace(/^[ab]\//, '') }
    catch { throw new Error('This patch uses an unsupported quoted filename.') }
  }
  return literal.replace(/^[ab]\//, '')
}

export function parseUnifiedDiff(text: string): DiffFile[] {
  if (text.length > 262144) throw new Error('Choose a patch smaller than 256 KB.')
  const rows = text.replace(/\r\n/g, '\n').split('\n')
  if (rows.length > 4500) throw new Error('Choose a patch with fewer than 4,500 lines.')
  const files: DiffFile[] = []
  if (rows.some(line => /^(GIT binary patch$|Binary files .+ differ$|diff --(?:cc|combined) |@@@ )/.test(line))) {
    throw new Error('Choose a unified text patch without binary or combined merge changes.')
  }
  let i = 0
  let metadataStart: number | undefined
  while (i < rows.length) {
    if (rows[i].startsWith('diff --git ')) {
      if (metadataStart !== undefined) throw new Error('This patch includes a file without supported text hunks.')
      metadataStart = i++
      continue
    }
    if (!rows[i].startsWith('--- ')) { i++; continue }
    const start = metadataStart ?? i
    metadataStart = undefined
    const beforePath = diffPath(rows[i++])
    if (!rows[i]?.startsWith('+++ ')) throw new Error('A file header is missing its new path.')
    const afterPath = diffPath(rows[i++])
    const path = afterPath === '/dev/null' ? beforePath : afterPath
    if (!path || files.some(file => file.path === path)) throw new Error('Each patch file needs a distinct path.')
    if (files.length === 50) throw new Error('Choose a patch with at most 50 files.')
    const lines: DiffLine[] = []
    while (i < rows.length && rows[i].startsWith('@@')) {
      const header = rows[i++]
      const match = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(?:.*)$/.exec(header)
      if (!match) throw new Error('This hunk has an invalid range.')
      let before = Number(match[1]), oldLeft = Number(match[2] ?? 1)
      let after = Number(match[3]), newLeft = Number(match[4] ?? 1)
      if (![before, oldLeft, after, newLeft].every(Number.isSafeInteger)) throw new Error('This hunk range is too large.')
      let first = true
      while (oldLeft > 0 || newLeft > 0) {
        const row = rows[i++]
        if (row === '\\ No newline at end of file') continue
        if (!row || ![' ', '+', '-'].includes(row[0])) throw new Error('The hunk ends before its declared line count.')
        const type = row[0] === '+' ? 'added' : row[0] === '-' ? 'removed' : 'same'
        if (type !== 'added') oldLeft--
        if (type !== 'removed') newLeft--
        if (oldLeft < 0 || newLeft < 0) throw new Error('A line exceeds its declared hunk range.')
        lines.push({ id: String(i), type, text: row.slice(1), before: type === 'added' ? undefined : before++,
          after: type === 'removed' ? undefined : after++, ...(first ? { hunk: header } : {}) })
        first = false
      }
      if (rows[i] === '\\ No newline at end of file') i++
    }
    if (!lines.length) throw new Error('The file has no supported text hunks.')
    if (/^[+ -]/.test(rows[i] ?? '') && !rows[i].startsWith('--- ')) throw new Error('A line falls outside the declared hunk range.')
    files.push({ path, lines, patch: rows.slice(start, i).join('\n') + '\n' })
  }
  if (metadataStart !== undefined) throw new Error('This patch includes a file without supported text hunks.')
  if (!files.length) throw new Error('Choose a unified text diff with file and hunk headers.')
  return files
}
