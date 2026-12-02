import assert from 'node:assert/strict'
import test from 'node:test'
import { acceptContacts, resolveDuplicates, checkMapping, emptyMapping, mapContacts, promptOperation, readSheet, reviewContacts, sampleSheet, suggestMapping, transformCell } from './import-data.ts'

test('sheets parse multiline CSV, tabs, string-array JSON, and BOM', () => {
  const first = readSheet('\uFEFFName,Note\r\n"Jun, A","Hi\r\nthere"', 'csv')
  assert.deepEqual(first, { headers: ['Name', 'Note'], rows: [{ row: 1, cells: ['Jun, A', 'Hi\nthere'] }] })
  assert.deepEqual(readSheet('Name\tNote\nJun\tHello', 'tsv').rows[0].cells, ['Jun', 'Hello'])
  assert.deepEqual(readSheet('[["Name"],["Noor"]]', 'json').rows[0].cells, ['Noor'])
})

test('sheets reject ambiguous or malformed source data with useful failure messages', () => {
  assert.throws(() => readSheet('Name,NAME\nJun,Noor', 'csv'), /unique/)
  assert.throws(() => readSheet('Name,\nJun,Noor', 'csv'), /each column/)
  assert.throws(() => readSheet('Name,Note\nJun', 'csv'), /same number/)
  assert.throws(() => readSheet('Name,Note', 'csv'), /at least one data row/)
  assert.throws(() => readSheet('Name\n' + 'é'.repeat(500_001), 'csv'), /1 MB/)
  assert.throws(() => readSheet('Name\n' + 'Jun\n'.repeat(501), 'csv'), /500 rows/)
})

test('aliases suggest unambiguous mappings and require all necessary fields', () => {
  assert.deepEqual(suggestMapping(sampleSheet.headers), {
    name: 'Contact Person', email: 'Work Email', team: 'Group', note: 'Description',
  })
  assert.equal(suggestMapping(['Name', 'Full name', 'Email']).name, '')
  assert.match(checkMapping(emptyMapping, sampleSheet.headers), /Name, Email/)
  assert.match(checkMapping({ name: 'Name', email: 'Name', team: '', note: '' }, ['Name']), /at most once/)
  assert.throws(() => mapContacts(sampleSheet, { ...emptyMapping, name: 'Name', email: 'Email' }), /no longer contains/)
})

test('review preserves edits, rejects invalid rows, and exports only included data', () => {
  const rows = mapContacts(sampleSheet, suggestMapping(sampleSheet.headers))
  const reviewed = reviewContacts(rows)
  assert.deepEqual(reviewed[2].issues, ['Enter a valid email address.'])
  assert.deepEqual(reviewed[3].issues, ['Duplicates row 2.'])
  assert.throws(() => acceptContacts(rows), /Fix or exclude/)
  rows[2].email = 'rae@sample.example'
  rows[3].included = false
  assert.deepEqual(reviewContacts(rows)[3].issues, [])
  const accepted = acceptContacts(rows)
  assert.equal(accepted.length, 4)
  assert.equal(accepted[2].email, 'rae@sample.example')
  assert.equal(Object.hasOwn(accepted[0], 'included'), false)
})

test('duplication ignores excluded and invalid records', () => {
  const row = { row: 1, included: false, name: 'Noor', email: 'noor@example.org', team: '', note: '' }
  const rows = [row, { ...row, row: 2, included: true, name: '' }, { ...row, row: 3, included: true }]
  assert.deepEqual(reviewContacts(rows).map((entry) => entry.issues), [[], ['Name is required.'], []])
})

test('operations show deterministic results and explain blank, ambiguous and malformed values', () => {
  assert.equal(transformCell('  Jun   Park ', 'clean').value, 'Jun Park')
  assert.equal(transformCell('Jun@EXAMPLE.org', 'domain').value, 'example.org')
  assert.equal(transformCell('mail@example', 'domain').status, 'error')
  assert.equal(transformCell(' ', 'clean').status, 'error')
  assert.equal(transformCell('My login needs help', 'classify').value, 'Access')
  assert.equal(transformCell('Payment and shipping update', 'classify').value, 'Review')
  assert.equal(Array.from(transformCell('🎷'.repeat(61), 'excerpt').value).length, 60)
  assert.equal(promptOperation('Extract the email domain'), 'domain')
  assert.throws(() => promptOperation('Classify and summarize the request'), /one operation/)
})

test('record JSON, semicolon CSV and evidence-based mapping preserve field values', () => {
  const imported = readSheet('[{"Name":"Jo","Reach":"jo@example.org","Visits":2},{"Name":"Li","Reach":"li@example.net"}]', 'json')
  assert.deepEqual(imported.rows[1].cells, ['Li', 'li@example.net', ''])
  assert.equal(suggestMapping(imported.headers, imported.rows).email, 'Reach')
  assert.deepEqual(readSheet('Name;Note\nJo;"gate; north"', 'csv').rows[0].cells, ['Jo', 'gate; north'])
  assert.throws(() => readSheet('[42]', 'json'), /array of records/i)
})

test('duplicate policies preserve source rows and merge only matching addresses', () => {
  const rows = mapContacts(sampleSheet, suggestMapping(sampleSheet.headers))
  const merged = resolveDuplicates(rows, 'merge')
  assert.equal(merged[1].included, true)
  assert.match(merged[1].note, /Confirm the access window/)
  assert.equal(merged[3].included, false)
  assert.equal(rows[3].included, true)
  const latest = resolveDuplicates(rows, 'last')
  assert.equal(latest[1].included, false)
  assert.equal(latest[3].included, true)
})
