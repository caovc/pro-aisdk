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

export type Delimiter = ',' | '\t' | ';'
export function detectDelimiter(input: string): Delimiter {
  const choices: Delimiter[] = [',', '\t', ';']
  const samples: number[][] = []
  let counts = [0, 0, 0], quoted = false, content = false
  for (let i = 0; i < input.length && samples.length < 16; i++) {
    const c = input[i]
    if (c === '"') {
      if (quoted && input[i + 1] === '"') i++
      else quoted = !quoted
    } else if (!quoted && (c === '\n' || c === '\r')) {
      if (content) samples.push(counts)
      counts = [0, 0, 0]; content = false
      if (c === '\r' && input[i + 1] === '\n') i++
      continue
    } else if (!quoted) {
      const index = choices.indexOf(c as Delimiter)
      if (index >= 0) counts[index]++
    }
    content = true
  }
  if (content) samples.push(counts)
  const scores = choices.map((delimiter, i) => {
    const positive = samples.map(s => s[i]).filter(n => n > 0)
    const frequency = new Map<number, number>()
    for (const count of positive) frequency.set(count, (frequency.get(count) ?? 0) + 1)
    return { delimiter, agreement: Math.max(0, ...frequency.values()), present: positive.length, count: positive.reduce((a, n) => a + n, 0) }
  })
  return scores.sort((a, b) => b.agreement - a.agreement || b.present - a.present || b.count - a.count)[0].delimiter
}

export function readStructuredTable(input: string): Table {
  const parsed: unknown = JSON.parse(input)
  if (Array.isArray(parsed) && parsed.length && Array.isArray(parsed[0])) {
    if (!parsed.every(row => Array.isArray(row) && row.length === parsed[0].length) || !parsed[0].length) throw new Error('Use the same number of cells in every row.')
    return parsed.map(row => row.map(tableCell))
  }
  if (!Array.isArray(parsed) || !parsed.length) throw new Error('Use a nonempty array of records or row arrays.')
  if (!parsed.every(row => row !== null && typeof row === 'object' && !Array.isArray(row))) throw new Error('Use an array of records or row arrays.')
  const headers = [...new Set(parsed.flatMap(row => Object.keys(row)))]
  if (!headers.length) throw new Error('At least one record needs a field.')
  if (headers.length > 500 || headers.length * parsed.length > 250000) throw new Error('Use at most 500 record keys and 250,000 rectangular cells.')
  return [headers, ...parsed.map(row => headers.map(header => {
    const value = Object.hasOwn(row,header) ? row[header] : null
    return tableCell(value)
  }))]
}

function tableCell(value: unknown) {
  return value === null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value)
}

export function asJsonRecords(rows: Table, header: boolean, original?: string) {
  if (original) {
    const source = JSON.parse(original)
    if (Array.isArray(source) && source.every(row => row && typeof row === 'object' && !Array.isArray(row))) return JSON.stringify(source, null, 2)
  }
  const names = rows[0].map((cell, i) => header ? cell.trim() : 'Column ' + (i + 1))
  if (names.some(name => !name) || new Set(names).size !== names.length) throw new Error('Record keys require distinct, nonempty column names.')
  const values = header ? rows.slice(1) : rows
  return JSON.stringify(values.map(row => Object.fromEntries(names.map((key, i) => [key, row[i]]))), null, 2)
}

export function markdownTable(table:Table, header:boolean) {
  if (!table.length) return ''
  const columns = table[0].map((value,i) => header ? value : 'Column '+(i+1))
  const escape = (cell:string) => cell.replaceAll('\\','\\\\').replaceAll('|','\\|').replace(/\r?\n/g,'<br>')
  return [columns,columns.map(()=>'---'),...(header?table.slice(1):table)].map(row=>'| '+row.map(escape).join(' | ')+' |').join('\n')
}

export function rankChunks(chunks:string[], query:string) {
  const tokens=(input:string)=>input.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu)??[]
  function frequency(terms:string[]) {
    const map=new Map<string,number>()
    for(const term of terms)map.set(term,(map.get(term)??0)+1)
    return map
  }
  const corpus=chunks.map(c=>frequency(tokens(c)))
  const df=new Map<string,number>()
  for(const counts of corpus)for(const term of counts.keys())df.set(term,(df.get(term)??0)+1)
  const idf=(t:string)=>1+Math.log((corpus.length+1)/(1+(df.get(t)??0)))
  const question=frequency(tokens(query))
  const magnitude=(counts:Map<string,number>)=>Math.hypot(...Array.from(counts,([t,c])=>c*idf(t)))
  const queryNorm=magnitude(question)
  return corpus.map((counts,index)=>{
    const matched=[...question.keys()].filter(t=>counts.has(t))
    const dot=matched.reduce((sum,t)=>sum+question.get(t)!*counts.get(t)!*idf(t)**2,0)
    const norm=queryNorm*magnitude(counts)
    return {index,chunk:chunks[index],matched,score:norm?Math.min(1,dot/norm):0}
  }).sort((a,b)=>b.score-a.score||a.index-b.index)
}
