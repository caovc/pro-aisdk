const encoder = new TextEncoder()

export function xml(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;')
}

export function saveFile(name: string, content: Blob | string, type = 'text/plain') {
  const blob = typeof content === 'string' ? new Blob([content], { type }) : content
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function crc32(bytes: Uint8Array) {
  let value = 0xffffffff
  for (const byte of bytes) {
    value ^= byte
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0)
  }
  return (value ^ 0xffffffff) >>> 0
}

function zipDocument(files: Record<string, string>, type: string) {
  const entries = Object.entries(files).map(([path, text]) => ({
    path: encoder.encode(path), data: encoder.encode(text),
  }))
  const payload = entries.reduce((size, entry) => size + 30 + entry.path.length + entry.data.length, 0)
  const directory = entries.reduce((size, entry) => size + 46 + entry.path.length, 0)
  const result = new Uint8Array(payload + directory + 22)
  const view = new DataView(result.buffer)
  const word = (position: number, value: number) => view.setUint16(position, value, true)
  const number = (position: number, value: number) => view.setUint32(position, value, true)
  let offset = 0
  let central = payload
  for (const entry of entries) {
    const checksum = crc32(entry.data)
    number(offset, 0x04034b50)
    word(offset + 4, 20)
    word(offset + 6, 0x800)
    word(offset + 12, 33)
    number(offset + 14, checksum)
    number(offset + 18, entry.data.length)
    number(offset + 22, entry.data.length)
    word(offset + 26, entry.path.length)
    result.set(entry.path, offset + 30)
    result.set(entry.data, offset + 30 + entry.path.length)

    number(central, 0x02014b50)
    word(central + 4, 20)
    word(central + 6, 20)
    word(central + 8, 0x800)
    word(central + 14, 33)
    number(central + 16, checksum)
    number(central + 20, entry.data.length)
    number(central + 24, entry.data.length)
    word(central + 28, entry.path.length)
    number(central + 42, offset)
    result.set(entry.path, central + 46)
    offset += 30 + entry.path.length + entry.data.length
    central += 46 + entry.path.length
  }
  number(central, 0x06054b50)
  word(central + 8, entries.length)
  word(central + 10, entries.length)
  number(central + 12, directory)
  number(central + 16, payload)
  return new Blob([result.buffer], { type })
}

const relationships = 'http://schemas.openxmlformats.org/package/2006/relationships'
const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const rels = (items: string) => `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${relationships}">${items}</Relationships>`
const rel = (id: string, type: string, target: string) => `<Relationship Id="${id}" Type="${office}/${type}" Target="${target}"/>`
const content = (overrides: string) => `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${overrides}</Types>`
const override = (path: string, type: string) => `<Override PartName="/${path}" ContentType="application/vnd.openxmlformats-officedocument.${type}+xml"/>`

export function wordDocument(title: string, body: string) {
  const paragraphs = [title, ...body.split('\n')].map((line, index) =>
    `<w:p><w:r>${index === 0 ? '<w:rPr><w:b/><w:sz w:val="36"/></w:rPr>' : ''}<w:t xml:space="preserve">${xml(line)}</w:t></w:r></w:p>`,
  )
  return zipDocument({
    '[Content_Types].xml': content(override('word/document.xml', 'wordprocessingml.document.main')),
    '_rels/.rels': rels(rel('rId1', 'officeDocument', 'word/document.xml')),
    'word/document.xml': `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs.join('')}<w:sectPr/></w:body></w:document>`,
  }, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
}

function columnName(index: number) {
  let result = ''
  for (let position = index + 1; position; position = Math.floor((position - 1) / 26)) result = String.fromCharCode(65 + ((position - 1) % 26)) + result
  return result
}

export function spreadsheet(title: string, data: string[][]) {
  const rows = data.map((row, ri) => `<row r="${ri + 1}">${row.map((cell, ci) => {
    const position = `${columnName(ci)}${ri + 1}`
    return ri > 0 && cell.trim() && Number.isFinite(Number(cell))
      ? `<c r="${position}"><v>${Number(cell)}</v></c>`
      : `<c r="${position}" t="inlineStr"><is><t xml:space="preserve">${xml(cell)}</t></is></c>`
  }).join('')}</row>`)
  return zipDocument({
    '[Content_Types].xml': content(override('xl/workbook.xml', 'spreadsheetml.sheet.main') + override('xl/worksheets/sheet1.xml', 'spreadsheetml.worksheet')),
    '_rels/.rels': rels(rel('rId1', 'officeDocument', 'xl/workbook.xml')),
    'xl/_rels/workbook.xml.rels': rels(rel('rId1', 'worksheet', 'worksheets/sheet1.xml')),
    'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${office}"><sheets><sheet name="${xml(title.replace(/[\\[\]:*?/\\]/g, '-').slice(0, 31) || 'Sheet 1')}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/worksheets/sheet1.xml': `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows.join('')}</sheetData></worksheet>`,
  }, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
}

export function pdf(title: string, body: string) {
  const clean = (line: string) => line.replace(/[^\x20-\x7e]/g, '?').replace(/[\\()]/g, '\\$&')
  const remaining = body.replaceAll('\t', ' ').split('\n').flatMap(line => line.match(/.{1,82}(\s|$)|.{1,82}/g) ?? [''])
  const pages: string[][] = []
  do { pages.push(remaining.splice(0, 35)) } while (remaining.length)
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
  const kids: string[] = []
  for (const [index, page] of pages.entries()) {
    const pageId = objects.length + 1
    const stream = `BT /F1 19 Tf 48 746 Td (${clean(title.slice(0, 65))}) Tj /F1 11 Tf 0 -30 Td ${page.map(line => `(${clean(line)}) Tj 0 -18 Td`).join(' ')} 0 -14 Td (${index + 1} / ${pages.length}) Tj ET`
    kids.push(`${pageId} 0 R`)
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${pageId + 1} 0 R >>`, `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`)
  }
  objects[1] = `<< /Type /Pages /Count ${pages.length} /Kids [${kids.join(' ')}] >>`
  let text = '%PDF-1.4\n'
  const offsets = objects.map((object, index) => {
    const offset = text.length
    text += `${index + 1} 0 obj\n${object}\nendobj\n`
    return offset
  })
  const table = text.length
  text += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`
  return new Blob([text], { type: 'application/pdf' })
}
