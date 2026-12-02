import assert from 'node:assert/strict'
import test from 'node:test'
import { readSchema, extractRecords } from './intake.ts'
import { readPilotNotes, evaluatePilot, isPilotRun } from './pilot-run.ts'

test('schema and input validation keep typed batches atomic', () => {
  const {fields,errors} = readSchema('team: north | east\nreviewed: boolean\ncount: number')
  assert.deepEqual(errors,[])
  const parsed = extractRecords('team: east\nreviewed: false\ncount: 0', fields)
  assert.deepEqual({...parsed.records[0]}, {team:'east',reviewed:false,count:0})
  const invalid = extractRecords('team: east\nreviewed: true\ncount: 1\n\nteam: other\ncount: NaN\ncount: 1', fields)
  assert.deepEqual(invalid.records,[])
  assert.equal(invalid.errors.length,3)
  assert.ok(readSchema('a: number\na: text').errors.length)
})

test('workflow groups real input and revises only unassigned owners', () => {
  const {notes,errors} = readPilotNotes('Audio | | Replace antenna.\nAudio | June | Label radio.\nOther | Lina | Revise checklist.')
  assert.deepEqual(errors,[])
  const run = {phase:'running',position:0,notes,reviewer:'Riley'} as const
  assert.ok(isPilotRun(run))
  assert.equal(isPilotRun({...run,position:5}),false)
  const result = evaluatePilot(run)
  assert.equal(result.outputs.group, 'Audio (2) · Other (1)')
  assert.deepEqual(result.notes.map(n => n.owner),['Riley','June','Lina'])
  assert.equal(run.notes[0].owner,'')
  assert.deepEqual(readPilotNotes('a | b\nok | yes | valid\n | who | incomplete').errors,[1,3])
})
