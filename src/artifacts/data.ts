export type Format = 'csv' | 'tsv' | 'json'
export type Table = string[][]

export function readDelimited(input: string, delimiter: string): Table {
  const text = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const rows: Table = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  let closed = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quoted) {
      if (char !== '"') cell += char
      else if (text[i + 1] === '"') { cell += '"'; i++ }
      else { quoted = false; closed = true }
    } else if (char === delimiter || char === '\n') {
      row.push(cell)
      cell = ''
      closed = false
      if (char === '\n') { rows.push(row); row = [] }
    } else if (char === '"' && !cell.length && !closed) quoted = true
    else if (closed || char === '"') throw new Error('Check the quotation marks in your table.')
    else cell += char
  }
  if (quoted) throw new Error('A quoted field is missing its closing quotation mark.')
  if (row.length || cell || closed || (text && !text.endsWith('\n'))) { row.push(cell); rows.push(row) }
  return rows
}

export function parseTable(input: string, format: Format): Table {
  if (!input.trim()) throw new Error('Paste at least one row.')
  let rows: Table
  if (format === 'json') {
    const value: unknown = JSON.parse(input)
    if (!Array.isArray(value) || !value.length || !value.every(Array.isArray)) {
      throw new Error('Use a JSON array of rows, each containing an array of string cells.')
    }
    rows = value.map(row => row.map((cell: unknown) => {
      if (typeof cell !== 'string') throw new Error('Each JSON cell must be a string.')
      return cell
    }))
  } else rows = readDelimited(input, format === 'csv' ? ',' : '\t')
  if (!rows.length || !rows[0].length || rows.some(row => row.length !== rows[0].length)) {
    throw new Error('Use the same number of cells in every row.')
  }
  return rows
}

export function serializeTable(table: Table, format: Format) {
  if (format === 'json') return JSON.stringify(table, null, 2)
  const separator = format === 'csv' ? ',' : '\t'
  return table.map(row => row.map(cell => !cell || cell.includes(separator) || /["\n\r]/.test(cell)
    ? '"' + cell.replaceAll('"', '""') + '"' : cell).join(separator)).join('\n')
}

export function chunkText(text: string, width: number, aligned: boolean) {
  if (!Number.isInteger(width) || width < 1) throw new RangeError('Chunk width must be a positive integer.')
  const characters = Array.from(text)
  const chunks = []
  for (let start = 0; start < characters.length;) {
    let end = Math.min(characters.length, start + width)
    if (aligned && end < characters.length) {
      for (let i = end - 1; i > start; i--) {
        if (/\s/u.test(characters[i])) { end = i + 1; break }
      }
    }
    chunks.push(characters.slice(start, end).join(''))
    start = end
  }
  return chunks
}
