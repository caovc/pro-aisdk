import test from 'node:test'
import assert from 'node:assert/strict'
import { benchmark, readVectors, scoreChunks } from './vector-search.ts'
import { financialMonths } from './finance-data.ts'
import { asJsonRecords, chunkText, detectDelimiter, markdownTable, parseTable, rankChunks, readStructuredTable, serializeTable } from './data.ts'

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
  const nested = '[{"field":{"nested":true},"list":[1,null],"enabled":false}]'
  assert.deepEqual(readStructuredTable(nested), [['field','list','enabled'],['{"nested":true}','[1,null]','false']])
  assert.deepEqual(JSON.parse(asJsonRecords(readStructuredTable(nested), true, nested)), JSON.parse(nested))
  assert.throws(() => asJsonRecords([['A','A'],['1','2']], true))
  assert.equal(detectDelimiter('Title, note;Amount\nPaper;1\nInk;2'), ';')
})
test('cosine ranks an exact phrase above an unrelated passage',()=>{
  const ranks=rankChunks(['Spring fair notes','Water level','Water level and rain'], 'Water level')
  assert.equal(ranks[0].index,1)
  assert.ok(Math.abs(ranks[0].score-1)<.000001)
  assert.equal(ranks.at(-1)?.score,0)
})

test('statements reconcile cents into monthly revenue and expense and reopen exported periods', () => {
  const result = financialMonths('Date,Amount\n2025-02-11,30.25\n2025-01-10,"($1,020.00)"\n2025-01-09,2500')
  assert.deepEqual(result, [{ id: 1, label: '2025-01', income: '2.5', value: '1.02' }, { id: 2, label: '2025-02', income: '0.03025', value: '0' }])
  assert.deepEqual(financialMonths('Date;Debit;Credit\n2025-01-20;10;25'), [{ id: 1, label: '2025-01', income: '0.025', value: '0.01' }])
  const csv = serializeTable([['Period','Income ($k)','Expense ($k)'], ...result.map(row=>[row.label,row.income,row.value])], 'csv')
  assert.deepEqual(financialMonths(csv), result)
  assert.throws(()=>financialMonths('Date,Amount\n2025-02-31,90'))
})

test('imported word vectors retrieve synonyms and relevance reports account for misses', () => {
  const model = readVectors('3 2\norchard 1 0\ngrove .9 .1\nriver 0 1')
  const chunks = ['river', 'orchard']
  assert.equal(scoreChunks(chunks, 'grove', model)[0].index, 1)
  const [result] = benchmark([{ name: 'Paragraphs', chunks }], '[{"query":"grove","passage":"orchard"},{"query":"unknown","passage":"river"}]', model)
  assert.equal(result.topOne, 1)
  assert.equal(result.mrr, .5)
  assert.throws(() => readVectors('garden 1 2\nwater 1'))
})
