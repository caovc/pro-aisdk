import test from 'node:test'
import assert from 'node:assert/strict'
import { chunkText, detectDelimiter, markdownTable, parseTable, rankChunks, readStructuredTable, serializeTable } from './data.ts'

test('quoted tables round trip with newlines, quotes, empty cells and tabs', () => {
  const rows = [['A','B'],['one, two','line\nnext'],['"quoted"',''],['','tab\there']]
  for (const format of ['csv','tsv','json'] as const) {
    assert.deepEqual(parseTable(serializeTable(rows, format), format), rows)
  }
})

test('invalid input cannot silently lose cells', () => {
  for (const text of ['A,B\n1','"incomplete','"closed"x']) {
    assert.throws(() => parseTable(text, 'csv'))
  }
  assert.throws(() => parseTable('[{"a": 1}]', 'json'))
})

test('chunkers retain every character without splitting surrogate pairs', () => {
  const text = 'Leaves 🌿 in the garden.\nEach patch has a label.'
  for (const aligned of [true, false]) {
    const chunks = chunkText(text, 11, aligned)
    assert.equal(chunks.join(''), text)
    assert.ok(chunks.every(chunk => Array.from(chunk).length <= 11))
  }
})


test('delimiter detection ignores separators in quoted headings',()=>{
  assert.equal(detectDelimiter('"Paper, color";Sheets\nLinen;20'),';')
  assert.equal(detectDelimiter('Edition\tPaper\nA\tLinen'),'\t')
})
test('records and Markdown output preserve field order and escape table syntax',()=>{
  const table=readStructuredTable('[{"Edition":"A|B","Cost":3},{"Edition":"C"}]')
  assert.deepEqual(table,[['Edition','Cost'],['A|B','3'],['C','']])
  assert.match(markdownTable(table,true),/A\\\|B/)
  assert.throws(()=>readStructuredTable('[{"field":{"nested":true}}]'))
})
test('cosine ranks an exact phrase above an unrelated passage',()=>{
  const ranks=rankChunks(['Spring fair notes','Water level','Water level and rain'], 'Water level')
  assert.equal(ranks[0].index,1)
  assert.ok(Math.abs(ranks[0].score-1)<.000001)
  assert.equal(ranks.at(-1)?.score,0)
})
