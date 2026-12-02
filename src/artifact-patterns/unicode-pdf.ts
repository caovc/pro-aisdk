import { PDFDocument, PDFName, PDFRawStream, StandardFonts, decodePDFRawStream, rgb, type PDFFont } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import documentFont from './document-font/fieldwork-document.ttf?url'

export type PdfSection = { heading?: string; text: string }
export type PageSize = 'Letter' | 'A4'
type Face = { font: PDFFont; codes: Set<number> }

export async function typesetPdf(title: string, sections: PdfSection[], pageSize: PageSize, custom?: File) {
  const doc = await PDFDocument.create()
  doc.setTitle(title); doc.setCreator('Fieldwork'); doc.registerFontkit(fontkit)
  const faces: Face[] = []
  async function embed(bytes: ArrayBuffer) {
    const header = new DataView(bytes)
    if (header.byteLength < 12) throw new Error('Invalid font header.')
    const magic = header.getUint32(0)
    if (magic !== 0x00010000 && magic !== 0x4f54544f) throw new Error('Use a TrueType or OpenType file.')
    for (let i = 0; i < header.getUint16(4); i++) {
      const tag = header.getUint32(12 + i * 16)
      if (tag === 0x66766172) throw new Error('Use a static font instance.')
    }
    // Pack compact PostScript outlines as a CFF subset. TrueType can be embedded directly.
    const font = await doc.embedFont(bytes, { subset: magic === 0x4f54544f })
    faces.push({ font, codes: new Set(font.getCharacterSet()) })
  }
  if (custom) {
    if (custom.size > 24 * 1024 * 1024) throw new Error('Choose a font smaller than 24 MB.')
    try { await embed(await custom.arrayBuffer()) } catch { throw new Error('Could not read this font. Choose a static TrueType (.ttf) or OpenType (.otf) font.') }
  }
  const standard = await doc.embedFont(StandardFonts.Helvetica)
  const standardFace = { font: standard, codes: new Set(standard.getCharacterSet()) }
  const content = [title, ...sections.flatMap(s => [s.heading ?? '', s.text])].join('\n').normalize('NFC')
  const needed = new Set([...content].filter(char => !/[\r\n\t]/.test(char)).map(s => s.codePointAt(0)!))
  const missing = () => [...needed].filter(code => !faces.some(face => face.codes.has(code)) && !standardFace.codes.has(code))
  if (missing().length || (custom === undefined && /[^\u0000-\u007f]/.test(content))) {
    const response = await fetch(documentFont)
    if (!response.ok) throw new Error('Could not load the bundled document font.')
    await embed(await response.arrayBuffer())
  }
  const unsupported = missing()
  if (unsupported.length) throw new Error('Choose a local font covering ' + unsupported.slice(0, 5).map(c => String.fromCodePoint(c) + ' (U+' + c.toString(16).toUpperCase() + ')').join(', ') + '.')
  faces.push(standardFace)
  const chosen = new Map<number, PDFFont>()
  for (const code of needed) chosen.set(code, faces.find(face => face.codes.has(code))!.font)
  function runs(text: string) {
    const result: { font: PDFFont; text: string }[] = []
    for (const character of text) {
      const font = chosen.get(character.codePointAt(0)!) ?? standard
      const previous = result.at(-1)
      if (previous?.font === font) previous.text += character
      else result.push({ font, text: character })
    }
    return result
  }
  function measure(text: string, size: number) {
    return runs(text).reduce((sum, run) => sum + run.font.widthOfTextAtSize(run.text, size), 0)
  }

  const [width, height] = pageSize === 'A4' ? [595.28, 841.89] : [612, 792]
  const margin = 48, maxWidth = width - margin * 2
  let page = doc.addPage([width, height]), y = height - margin
  const words = new Intl.Segmenter(undefined, { granularity: 'word' })
  const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  function writeLine(text: string, size: number) {
    if (y - size < margin + 16) { page = doc.addPage([width, height]); y = height - margin }
    let x = margin
    for (const run of runs(text.trimEnd())) {
      page.drawText(run.text, { font: run.font, size, x, y: y - size, color: rgb(.16, .15, .19) })
      x += run.font.widthOfTextAtSize(run.text, size)
    }
    y -= size * 1.48
  }
  function paragraph(value: string, size: number) {
    for (const raw of value.normalize('NFC').replaceAll('\r\n', '\n').replaceAll('\r', '\n').replaceAll('\t', '    ').split('\n')) {
      let line = ''
      function append(token: string) {
        if (measure(line + token, size) > maxWidth && line.trim()) { writeLine(line, size); line = '' }
        if (line || token.trim()) line += token
      }
      for (const word of words.segment(raw)) {
        if (measure(word.segment, size) <= maxWidth) append(word.segment)
        else for (const grapheme of graphemes.segment(word.segment)) append(grapheme.segment)
      }
      writeLine(line, size)
    }
  }
  paragraph(title, 21); y -= 12
  for (const section of sections) {
    if (section.heading) { paragraph(section.heading, 14); y -= 4 }
    paragraph(section.text, 11); y -= 8
  }
  const pages = doc.getPages()
  pages.forEach((sheet, i) => sheet.drawText(`${i + 1} / ${pages.length}`, { font: standard, size: 9, x: margin, y: 25, color: rgb(.43, .42, .46) }))
  await doc.flush()
  // Fontkit 1.1.1 can copy a table length into the CFF 1.0 header's offSize
  // field. That field is a byte width from 1 to 4, and strict PDF readers validate it.
  for (const [ref, object] of doc.context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream) || object.dict.get(PDFName.of('Subtype')) !== PDFName.of('CIDFontType0C')) continue
    const cff = decodePDFRawStream(object).decode()
    if (cff[0] === 1 && cff[2] === 4 && (cff[3] < 1 || cff[3] > 4)) {
      cff[3] = 4
      doc.context.assign(ref, doc.context.flateStream(cff, { Subtype: 'CIDFontType0C' }))
    }
  }
  const bytes = await doc.save()
  return new Blob([Uint8Array.from(bytes).buffer], { type: 'application/pdf' })
}
