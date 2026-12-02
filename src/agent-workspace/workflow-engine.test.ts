import { strict as assert } from 'node:assert'
import test from 'node:test'
import { defaults, planEdition } from './workflow-engine.ts'

test('a valid in-stock order reserves only the requested amount', () => {
  const run = planEdition({ ...defaults, quantity: '3', stock: '7', reviews: 2 })
  assert.equal(run.balance, 4)
  assert.equal(run.branch, 'within')
  assert.deepEqual(
    run.events.map((e) => e.id),
    ['input', 'decision', 'within', 'review-0', 'review-1'],
  )
})
test('a missing signature selects the edited review destination', () => {
  const run = planEdition({ ...defaults, requireProof: true, signed: false, over: 'hold' })
  assert.equal(run.branch, 'over')
  assert.equal(run.balance, 480)
  assert.match(run.events[1].text, /no signature/)
  assert.match(run.events[2].text, /on hold/)
})
test('over-limit and invalid requests preserve the ledger', () => {
  const over = planEdition({ ...defaults, quantity: '481' })
  assert.equal(over.action, 'handoff')
  assert.equal(over.balance, 480)
  for (const quantity of ['', '2.7', '-1', '0', 'fifty']) {
    const run = planEdition({ ...defaults, quantity })
    assert.equal(run.action, 'error')
    assert.equal(run.balance, null)
  }
})
