import { PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFString } from 'pdf-lib'

export interface PageNote { id: string; page: number; text: string }
const key = PDFName.of

function textNotes(pdf: PDFDocument, pageIndex: number) {
  const list = pdf.getPages()[pageIndex].node.Annots()
  const found: { id: string; index: number; dict: PDFDict }[] = []
  if (list) for (let index = 0; index < list.size(); index++) {
    const dict = pdf.context.lookup(list.get(index))
    if (dict instanceof PDFDict && dict.get(key('Subtype')) === key('Text')) found.push({ id: `original-${pageIndex}-${index}`, index, dict })
  }
  return found
}

function contents(dict: PDFDict) {
  const text = dict.lookup(key('Contents'))
  return text instanceof PDFString || text instanceof PDFHexString ? text.decodeText() : ''
}

export async function readNotes(bytes: Uint8Array): Promise<PageNote[]> {
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false })
  return pdf.getPages().flatMap((_, pageIndex) => textNotes(pdf, pageIndex).map(({ id, dict }) => ({ id, page: pageIndex + 1, text: contents(dict) })))
}

export async function writeNotes(bytes: Uint8Array, notes: PageNote[]) {
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false })
  const byId = new Map(notes.map(note => [note.id, note]))
  for (const [pageIndex, page] of pdf.getPages().entries()) {
    const annotations = page.node.Annots()
    // Remove indices in reverse order to preserve all other annotation types.
    for (const { id, index, dict } of textNotes(pdf, pageIndex).reverse()) {
      const edited = byId.get(id)
      if (!edited) annotations?.remove(index)
      else if (contents(dict) !== edited.text) dict.set(key('Contents'), PDFHexString.fromText(edited.text))
    }
    const box = page.getCropBox()
    const added = notes.filter(note => note.page === pageIndex + 1 && !note.id.startsWith('original-'))
    for (const [offset, note] of added.entries()) {
      const x = box.x + Math.min(32 + 24 * (offset % 6), box.width * .75)
      const y = box.y + Math.max(0, box.height - 42 - 26 * Math.floor(offset / 6))
      const annotation = pdf.context.obj({
        Type: 'Annot', Subtype: 'Text', Name: 'Comment', P: page.ref,
        T: PDFHexString.fromText('Fieldwork'), Contents: PDFHexString.fromText(note.text), NM: PDFHexString.fromText(note.id),
        Rect: [x, y, x + 16, y + 16], C: [1, .78, .24], F: PDFNumber.of(4),
      })
      page.node.addAnnot(pdf.context.register(annotation))
    }
  }
  return pdf.save()
}
