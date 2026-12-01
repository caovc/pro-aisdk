import test from 'node:test'
import assert from 'node:assert/strict'
import { chunkText, parseTable, serializeTable } from './data.ts'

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
