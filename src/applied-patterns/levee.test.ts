import assert from 'node:assert/strict'
import test from 'node:test'
import { editAnswer, emptyDraft, moderatorPrompts, nextStage, planDocument, type Draft } from './levee.ts'

test('identity requires distinct values and a follow-up before opening the audience stage', () => {
  assert.equal(nextStage('brand', emptyDraft), emptyDraft)
  const intro = { ...emptyDraft, answers: { name: 'Fern street', industry: 'Digital services', mission: 'Help people grow seedlings.' } }
  const followup = nextStage('brand', intro)
  assert.equal(followup.active, 0)
  assert.equal(followup.followup, true)
  let filled = editAnswer('brand', followup, 'voice', 'Practical')
  filled = editAnswer('brand', filled, 'values', 'Care, care, Clarity')
  assert.equal(nextStage('brand', filled), filled)
  filled = editAnswer('brand', filled, 'values', 'Care, Patience, Clarity')
  assert.equal(nextStage('brand', filled).completed, 1)
  const changed = editAnswer('brand', { ...filled, completed: 4 }, 'mission', 'Teach local growers.')
  assert.equal(changed.completed, 0)
  assert.equal(changed.answers.voice, 'Practical')
})

test('an interview guide is editable, scoped to the study and preserved in the exported plan', () => {
  const answers = { name: 'Garden signup', product: 'the seed swap', audience: 'first-time gardeners',
    method: 'Usability study', decision: 'Change the signup steps', questions: 'Where do people pause?\nWhat reassures them?' }
  const prompts = moderatorPrompts(answers)
  assert.match(prompts, /Show me how.*seed swap/)
  assert.match(prompts, /first-time gardeners/)
  assert.match(prompts, /Where do people pause/)
  assert.match(moderatorPrompts({ ...answers, method: 'Discovery interview' }), /Walk me through/)
  const ready: Draft = { active: 2, completed: 2, followup: false, answers: { ...answers, guide: prompts + '\nWhat would you revisit?', record: 'Pauses and clarifying questions' } }
  const final = nextStage('research', ready)
  assert.equal(final.active, 3)
  assert.equal(nextStage('research', final), final)
  const plan = nextStage('research', { ...final, answers: { ...final.answers, recruit: 'Community center', analysis: 'Code observations by signup step' } })
  assert.equal(plan.completed, 4)
  assert.match(planDocument('research', plan), /Interview guide[\s\S]*What would you revisit\?[\s\S]*Community center/)
})
