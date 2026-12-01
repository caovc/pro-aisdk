import test from 'node:test'
import assert from 'node:assert/strict'
import { runArray, runChoice, runCustomer, runHistoryWindow, runStopLoop, runToolContext } from './controls.ts'

test('stopWhen stops on the first satisfied tool or step condition', async () => {
  assert.equal((await runStopLoop(4, true, true)).at(-1)?.result, 'Ink swatches')
  assert.equal((await runStopLoop(2, true)).length, 2)
  const early = await runStopLoop(4, true)
  assert.deepEqual(early.map(row => row.tool), ['readCard','readCard','markReview'])
  assert.equal(early.at(-1)?.result, 'Marked Fold sequence for review')
  assert.equal((await runStopLoop(4, false)).at(-1)?.result, 'Final proof')
})

test('prepareStep preserves complete recent turns including the current tool call and result', async () => {
  const one = await runHistoryWindow(1)
  assert.deepEqual(one[0].map(row => row.role), ['user'])
  assert.deepEqual(one[1].map(row => row.role), ['user', 'assistant', 'tool'])
  assert.equal(one[0][0].text, 'Check the print proof.')
  assert.equal(one[1].at(-1)?.text, 'inspectProof')
  const three = await runHistoryWindow(3)
  assert.equal(three[0].length, 5)
  assert.equal(three[0][0].text, 'Choose the cover.')
})

test('prepareCall injects the selected customer instructions for the same user request', async () => {
  const request = 'How soon can we review the paper?'
  assert.match(await runCustomer('studio', request), /Westbay Studio · Studio desk · one business day/)
  const archive = await runCustomer('archive', request)
  assert.match(archive, /North Archive · Preservation desk · four business hours/)
  assert.ok(archive.endsWith(request))
  assert.match(await runCustomer('archive',request,'urgent'),/page the duty coordinator/)
})

test('Output.choice accepts a configured destination and rejects a value outside the enum', async () => {
  assert.equal(await runChoice('Mail the edition'), 'Dispatch')
  assert.equal(await runChoice('Bind the book'), 'Production')
  assert.equal(await runChoice('Sketch alternatives'), 'Design')
  await assert.rejects(runChoice('Mail the edition', true))
})

test('Output.array validates each work item before returning typed rows', async () => {
  assert.deepEqual(await runArray('Cut card\n\nMount sample'), [
    {position:1, task:'Cut card'}, {position:2,task:'Mount sample'},
  ])
  await assert.rejects(runArray('Incomplete', true))
})

test('the same tool input reads a different schedule from SDK execution context', async () => {
  const a = await runToolContext('press')
  const b = await runToolContext('bindery')
  assert.deepEqual(a.input, {})
  assert.deepEqual(b.input, {})
  assert.equal(a.output.room, 'Press room')
  assert.deepEqual(b.output, {room:'Bindery',slots:['B4 · 11:30']})
})
