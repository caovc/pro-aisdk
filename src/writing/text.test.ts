import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyEdit, compileInstructions, completionAt, completionFor, defaultPreferences, diffProse, interpretInstruction, readPreferences, replaceRange, reviewChanges, rewriteText } from './text.ts'
import { initialRevisions, revise, validRevisions } from './history.ts'

function assertDiffRoundTrip(before: string, after: string) {
  const diff = diffProse(before, after)
  assert.equal(diff.filter(part => part.kind !== 'added').map(part => part.text).join(''), before)
  assert.equal(diff.filter(part => part.kind !== 'removed').map(part => part.text).join(''), after)
}

test('diff retains punctuation, whitespace, and Unicode on both sides', () => {
  assertDiffRoundTrip('North\n路面安全 👋', 'North  revised\n路面不安全 👋!')
  assertDiffRoundTrip('', 'Text for an empty draft.')
  assertDiffRoundTrip('Text to delete.', '')
  assert.deepEqual(diffProse('', ''), [])
  assert.deepEqual(diffProse('Same', 'Same'), [{ kind: 'same', text: 'Same' }])
})

test('large unmatched passages fall back to a bounded diff without losing characters', () => {
  assertDiffRoundTrip('Intro ' + 'north '.repeat(500) + 'end', 'Intro ' + 'south '.repeat(500) + 'end')
})

test('review offsets let each change be resolved independently', () => {
  const before = 'North gate status pending.'
  const after = 'South gate status clear.'
  const changes = reviewChanges(diffProse(before, after))
  assert.equal(changes.length, 2)
  assert.equal(replaceRange(before, changes[0].before, after.slice(changes[0].after.start, changes[0].after.end)), 'South gate status pending.')
  assert.equal(replaceRange(after, changes[1].after, before.slice(changes[1].before.start, changes[1].before.end)), 'South gate status pending.')
})

test('edits apply inside the requested range and refuse stale, invalid or oversized changes', () => {
  const edit = { start: 3, end: 6, source: 'old', replacement: 'new' }
  assert.equal(applyEdit('An old route', edit), 'An new route')
  assert.equal(applyEdit('An OLD route', edit), null)
  assert.equal(applyEdit('An old route', { ...edit, start: 7 }), null)
  assert.equal(applyEdit('An old route', { ...edit, replacement: 'x'.repeat(4000) }), null)
  assert.equal(applyEdit('', { start: 0, end: 0, source: '', replacement: 'Start here' }), 'Start here')
})

test('rewrite commands preserve outer whitespace and distinguish literal text from instructions', () => {
  assert.equal(rewriteText('  In order to leave\n', 'Tighten'), '  To leave\n')
  assert.equal(rewriteText('FIRST.\nSECOND!', 'Sentence case'), 'First.\nSecond!')
  assert.equal(rewriteText('First. Second.', 'Bullets'), '- First.\n- Second.')
  assert.deepEqual(interpretInstruction('Tighten', 'In order to start.'), { replacement: 'To start.' })
  assert.deepEqual(interpretInstruction('Insert: $&\nNext', ''), { replacement: '$&\nNext' })
  assert.ok(interpretInstruction('Tighten', '').error)
  assert.ok(interpretInstruction('Insert: ', 'Old').error)
  assert.ok(interpretInstruction('Unknown', 'Old').error)
})

test('completion uses an explicit suffix and respects the draft limit', () => {
  assert.equal(completionFor('We will '), 'confirm the route before the first team departs.')
  assert.equal(completionFor('We will'), '')
  assert.equal(completionFor(''), '')
  assert.equal(completionFor('x'.repeat(3980) + '. We will '), '')
})

test('saved preferences are resilient to malformed data and preserve trimmed instruction text', () => {
  assert.deepEqual(readPreferences('{invalid}'), defaultPreferences)
  const prefs = readPreferences(JSON.stringify({ tone: 'Direct', format: 'Checklist', audience: ' Crew leads ', guidance: ' Confirm timing. ' }))
  assert.equal(compileInstructions(prefs), 'Use a direct tone.\nRespond with a checklist.\nWrite for Crew leads.\nConfirm timing.')
  assert.equal(readPreferences(JSON.stringify({ tone: 'wrong', guidance: 4 })).tone, 'Neutral')
  assert.equal(readPreferences(JSON.stringify({ audience: 'x'.repeat(1000) })).audience.length, 80)
  assert.equal(compileInstructions(readPreferences(JSON.stringify({ ...prefs, enabled: false }))), '')
})

test('a contextual completion preserves the next paragraph and leaves a word untouched', () => {
  const text = 'Bring a map before noon.\nBring a map\nStay together.'
  assert.equal(completionAt(text, text.indexOf('\nStay')), ' before noon.')
  assert.equal(completionAt(text, text.lastIndexOf('map') + 1), '')
  assert.equal(completionAt('We will \n' + 'x'.repeat(3980), 8), '')
})

test('literal substitutions preserve replacement markers and stay within the selected passage', () => {
  assert.deepEqual(interpretInstruction('Replace "north" with "$&"', 'north and north'), { replacement: '$& and $&' })
  assert.deepEqual(interpretInstruction('Remove: old ', 'old gate'), { replacement: ' gate' })
  assert.deepEqual(interpretInstruction('More formal', "We'll check out the gate."), { replacement: 'We will review the gate.' })
})

test('revision checks distinguish stale heads and bounded snapshots', () => {
  const saved = revise(initialRevisions, 2, 'A revised dispatch.', '  Dispatch  ')
  assert.ok(validRevisions(saved.rows))
  assert.equal(saved.rows[0].label, 'Dispatch')
  assert.equal(revise(saved.rows, 2, 'Other draft.', '').conflict, true)
  assert.throws(() => revise(initialRevisions, 2, 'x'.repeat(4001), ''), /limit/)
  assert.equal(validRevisions([...saved.rows].reverse()), false)
  assert.equal(validRevisions([{ ...saved.rows[0], savedAt: 'invalid' }]), false)
})
