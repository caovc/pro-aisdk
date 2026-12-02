import assert from 'node:assert/strict'
import { test } from 'node:test'
import { initialApproval, reviewSeconds, updateApproval } from './approval-model.ts'

test('approval records a nonblank subject once', () => {
  const blank = updateApproval(initialApproval, { type: 'edit', field: 'subject', value: '   ' })
  assert.equal(updateApproval(blank, { type: 'decide', outcome: 'approved', now: 0 }), blank)
  const edited = updateApproval(blank, { type: 'edit', field: 'subject', value: '  Dock follow-up  ' })
  const approved = updateApproval(edited, { type: 'decide', outcome: 'approved', now: 0 })
  assert.equal(approved.view, 'approved')
  assert.equal(approved.draft, null)
  assert.deepEqual(approved.records, [{ id: 1, outcome: 'approved', subject: 'Dock follow-up', reason: '' }])
  assert.equal(updateApproval(approved, { type: 'decide', outcome: 'denied', now: 0 }), approved)
})

test('decline retains a trimmed reason and restarting clears it', () => {
  const edited = updateApproval(initialApproval, { type: 'edit', field: 'reason', value: '  Needs a confirmed reviewer.  ' })
  const denied = updateApproval(edited, { type: 'decide', outcome: 'denied', now: 0 })
  assert.equal(denied.records[0].reason, 'Needs a confirmed reviewer.')
  const restarted = updateApproval(denied, { type: 'restart' })
  assert.equal(restarted.view, 'pending')
  assert.equal(restarted.draft?.reason, '')
  assert.deepEqual(restarted.records, denied.records)
})

test('expiry beats a late manual action and records only once', () => {
  const startTime = 700
  const timed = updateApproval(initialApproval, { type: 'timer', now: startTime })
  const deadline = startTime + reviewSeconds * 1000
  const reading = updateApproval(timed, { type: 'tick', now: deadline - 1 })
  assert.equal(reading.records.length, 0)
  const expired = updateApproval(reading, { type: 'decide', outcome: 'approved', now: deadline })
  assert.equal(expired.view, 'expired')
  assert.equal(expired.records[0].outcome, 'expired')
  assert.equal(updateApproval(expired, { type: 'tick', now: deadline + 250 }), expired)
})

test('viewing receipts preserves the draft and removing a timer keeps the draft active', () => {
  const edited = updateApproval(initialApproval, { type: 'edit', field: 'subject', value: 'Current work' })
  const timed = updateApproval(edited, { type: 'timer', now: 0 })
  const elsewhere = updateApproval(timed, { type: 'view', view: 'denied' })
  assert.equal(updateApproval(elsewhere, { type: 'restart' }).draft?.subject, 'Current work')
  const untimed = updateApproval(elsewhere, { type: 'timer', now: 2000 })
  assert.equal(untimed.draft?.deadline, null)
  assert.equal(updateApproval(untimed, { type: 'tick', now: 20000 }).records.length, 0)
})

test('high-impact decisions require acknowledgement and retain the scenario in the receipt', () => {
  const result = updateApproval(initialApproval, { type: 'scenario', scenario: 'high-impact', now: 100 })
  assert.equal(updateApproval(result, { type: 'decide', outcome: 'approved', now: 100 }), result)
  const confirmed = updateApproval(result, { type: 'acknowledge', value: true })
  const approved = updateApproval(confirmed, { type: 'decide', outcome: 'approved', now: 100 })
  assert.equal(approved.records[0].scenario, 'high-impact')
  assert.equal(approved.records[0].outcome, 'approved')
  assert.equal(updateApproval(approved, { type: 'restart' }).draft?.acknowledged, undefined)
})

test('the timed scenario starts once and expires while a receipt is open', () => {
  const timed = updateApproval(initialApproval, { type: 'scenario', scenario: 'timed', now: 100 })
  const again = updateApproval(timed, { type: 'scenario', scenario: 'timed', now: 250 })
  assert.equal(again.draft?.deadline, 100 + reviewSeconds * 1000)
  const showingReceipts = updateApproval(again, { type: 'view', view: 'approved' })
  const expired = updateApproval(showingReceipts, { type: 'tick', now: 100 + reviewSeconds * 1000 })
  assert.equal(expired.view, 'approved')
  assert.equal(expired.records[0].scenario, 'timed')
  assert.equal(expired.records[0].outcome, 'expired')
})
