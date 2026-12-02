export type StageState = 'running' | 'done' | 'skipped' | 'stopped'
export interface StageEvent {
  node: string
  state: StageState
  detail?: string
}
export interface WorkflowNode { id: string; title: string; description: string }
interface Lane { title: string; nodes: WorkflowNode[] }
export type RunOptions = { input: string; language: 'es' | 'fr'; firstDraftAction: boolean; completeGlossary: boolean }
type Advance = (node: string, detail: string, delay?: number) => Promise<void>
type Skip = (node: string) => void

export interface Pattern {
  title: string
  description: string
  inputLabel: string
  input: string
  lanes: Lane[]
  loop?: { title: string; node: WorkflowNode }
  run: (options: RunOptions, advance: Advance, skip: Skip) => Promise<void>
}

const node = (id: string, title: string, description: string): WorkflowNode => ({ id, title, description })
const start = node('start', 'Accept input', 'Record the request for this run.')
const finish = node('finish', 'Handoff', 'Present the final result.')
const lane = (step: WorkflowNode): Lane => ({ title: step.title, nodes: [step] })

export const translationExamples = [
  {
    label: 'Labeled envelopes',
    source: 'Place labeled envelopes on the table by noon.',
    es: { draft: 'Coloca los sobres en la mesa.', revision: 'Coloca los sobres etiquetados en la mesa antes del mediodía.', terms: ['sobres', 'etiquetados', 'mediodía'] },
    fr: { draft: 'Posez les enveloppes sur la table.', revision: 'Posez les enveloppes étiquetées sur la table avant midi.', terms: ['enveloppes', 'étiquetées', 'midi'] },
  },
  {
    label: 'Seed packets',
    source: 'Leave two seed packets beside the garden gate.',
    es: { draft: 'Deja los paquetes junto a la puerta.', revision: 'Deja dos paquetes de semillas junto a la puerta del jardín.', terms: ['dos', 'semillas', 'jardín'] },
    fr: { draft: 'Laissez les sachets près du portail.', revision: 'Laissez deux sachets de graines près du portail du jardin.', terms: ['deux', 'graines', 'jardin'] },
  },
]

const evaluation: Pattern = {
  title: 'Evaluate and improve',
  description: 'Score a translation against a glossary and send it back for revision when terms are missing.',
  inputLabel: 'Source sentence',
  input: translationExamples[0].source,
  lanes: [
    lane(start), lane(node('draft', 'Draft translation', 'Use the local translation fixture.')),
    lane(node('evaluate', 'Evaluate terms', 'Compare the draft with the target glossary.')),
    lane(node('decide', 'Quality gate', 'Check whether every glossary term is present.')), lane(finish),
  ],
  loop: { title: 'Retry the quality gate after revision', node: node('revise', 'Improve translation', 'Fill the terms missing from the draft.') },
  async run({ input, language, completeGlossary }, advance, skip) {
    const example = translationExamples.find(item => item.source === input) ?? translationExamples[0]
    const { draft: partialDraft, revision, terms } = example[language]
    const draft = completeGlossary ? revision : partialDraft
    await advance('start', `${input} · ${language === 'es' ? 'Spanish' : 'French'}`)
    await advance('draft', draft)
    const missing = terms.filter(term => !draft.includes(term))
    await advance('evaluate', `${terms.length - missing.length} of ${terms.length} glossary terms present.`)
    await advance('decide', missing.length ? `Revise to include ${missing.join(', ')}.` : 'Glossary check passed.')
    if (missing.length) {
      await advance('revise', revision)
      const present = terms.filter(term => revision.includes(term))
      await advance('evaluate', `${present.length} of ${terms.length} glossary terms present after revision.`)
      await advance('decide', present.length === terms.length ? 'Glossary check passed.' : 'Glossary check remains incomplete.')
    } else {
      skip('revise')
    }
    await advance('finish', missing.length ? revision : draft)
  },
}

const orchestratorWorkers = [
  node('create', 'Prepare new material', 'Draft a new item from the request.'),
  node('update', 'Plan modifications', 'Describe the change to an existing item.'),
  node('remove', 'Review retirement', 'Check what should be archived.'),
]

function operation(line: string) {
  if (/^(create|add|write)\b/i.test(line)) return 'create'
  if (/^(update|modify|edit)\b/i.test(line)) return 'update'
  if (/^(remove|retire|delete|archive)\b/i.test(line)) return 'remove'
}

const orchestration: Pattern = {
  title: 'Plan and delegate',
  description: 'A coordinator divides work among the needed workers, then combines their proposals.',
  inputLabel: 'Work request',
  input: 'Create a check-in guide\nUpdate the shift roster\nArchive the old signup note',
  lanes: [lane(start), lane(node('plan', 'Coordinator', 'Map requests to worker queues.')),
    { title: 'Workers run concurrently', nodes: orchestratorWorkers }, lane(finish)],
  async run({ input }, advance, skip) {
    await advance('start', input)
    const lines = input.split('\n').map(line => line.trim()).filter(Boolean)
    const recognized = lines.filter(line => operation(line))
    await advance('plan', recognized.length ? `${recognized.length} of ${lines.length} requests assigned.` : 'Start each request with Create, Update or Archive to assign a worker.')
    const jobs = orchestratorWorkers.map((worker, index) => {
      const assigned = lines.filter(line => operation(line) === worker.id)
      if (!assigned.length) {
        skip(worker.id)
        return null
      }
      return advance(worker.id, assigned.map(line => `Proposed: ${line}`).join('\n'), 470 + index * 150)
    })
    await Promise.all(jobs)
    const unassigned = lines.filter(line => !operation(line))
    const summary = recognized.length ? recognized.map(line => `• ${line}`).join('\n') : 'No worker proposals were produced.'
    await advance('finish', summary + (unassigned.length ? `\nNeeds clarification: ${unassigned.join('; ')}.` : ''))
  },
}

const reviewWorkers = [
  node('boundaries', 'Input boundaries', 'Check how incoming values are handled.'),
  node('efficiency', 'Efficiency', 'Look for repeated scans or sorts.'),
  node('maintenance', 'Maintainability', 'Review naming and documentation.'),
]

const parallel: Pattern = {
  title: 'Review in parallel',
  description: 'Three independent reviewers inspect the same snippet before a combined handoff.',
  inputLabel: 'Snippet to review',
  input: 'function count(entries) {\n  return entries.filter(item => item.active).sort().length\n}',
  lanes: [lane(start), { title: 'Concurrent review', nodes: reviewWorkers },
    lane(node('merge', 'Combine findings', 'Join the review notes in a stable order.')), lane(finish)],
  async run({ input }, advance) {
    await advance('start', `${input.split('\n').length} lines received for review.`)
    const findings = [
      /Array\.isArray|readonly \w+\[\]|:\s*\w+\[\]/.test(input) ? 'Array input is checked or declared.' : 'Document or check that the input is an array.',
      /\.filter\([^\n]+\.sort\(/.test(input) ? 'Avoid sorting the filtered values when only the count is used.' : 'No chained filter and sort matched the sample rule.',
      /\/\/|\/\*/.test(input) ? 'The snippet includes explanatory comments.' : 'Add a short note about the return value.',
    ]
    await Promise.all(reviewWorkers.map((item, index) => advance(item.id, findings[index], 450 + index * 140)))
    const summary = reviewWorkers.map((item, index) => `${item.title}: ${findings[index]}`).join('\n')
    await advance('merge', summary)
    await advance('finish', summary)
  },
}

const routingHandlers = [
  node('general', 'General questions', 'Answer event and collection questions.'),
  node('refund', 'Returns', 'Handle refund and cancellation questions.'),
  node('technical', 'Technical support', 'Offer help with access and upload issues.'),
]

const routing: Pattern = {
  title: 'Classify and route',
  description: 'Classify a request, run the selected handler and leave the other branches untouched.',
  inputLabel: 'Visitor question',
  input: 'Can I get a refund for a workshop ticket?',
  lanes: [lane(start), lane(node('classify', 'Classify question', 'Identify category and complexity.')),
    { title: 'One selected route', nodes: routingHandlers }, lane(finish)],
  async run({ input }, advance, skip) {
    await advance('start', input)
    const category = /refund|cancel|return|money back/i.test(input) ? 'refund'
      : /upload|sign.in|error|password|app|access/i.test(input) ? 'technical' : 'general'
    const handler = routingHandlers.find(item => item.id === category)!
    const detailed = input.split(/\s+/).length > 12
    await advance('classify', `${handler.title} · ${detailed ? 'Detailed response' : 'Short response'}`)
    routingHandlers.filter(item => item.id !== category).forEach(item => skip(item.id))
    const output = {
      general: 'The workshop desk can confirm timing and location before your visit.',
      refund: 'Ask the workshop desk to confirm eligibility and include your reservation reference.',
      technical: 'Restart the form and check that the selected file format is supported.',
    }[category] + (detailed ? ' Include when it happened and what you already tried.' : '')
    await advance(category, output)
    await advance('finish', output)
  },
}

const sequential: Pattern = {
  title: 'Draft, check, publish',
  description: 'Run steps in order and revise the draft only when it misses the quality gate.',
  inputLabel: 'Event brief',
  input: 'A neighborhood seed exchange at the library courtyard',
  lanes: [lane(start), lane(node('draft', 'Draft notice', 'Write the first notice from the brief.')),
    lane(node('check', 'Inspect notice', 'Check the content and call to action.')),
    lane(node('gate', 'Quality gate', 'Route to handoff or revision.')), lane(finish)],
  loop: { title: 'Inspect the revision before handing it off', node: node('rewrite', 'Revise the notice', 'Add an action and rerun the check.') },
  async run({ input, firstDraftAction }, advance, skip) {
    await advance('start', input)
    const action = 'Register at the workshop desk.'
    let draft = `Join us for ${input.replace(/[.!?]+$/, '')}.${firstDraftAction ? ' ' + action : ''}`
    await advance('draft', draft)
    const passes = (value: string) => value.endsWith(action)
    await advance('check', passes(draft) ? 'Event context and registration instruction are present.' : 'The notice is missing a registration instruction.')
    await advance('gate', passes(draft) ? 'Publish the draft.' : 'Revise before publishing.')
    if (!passes(draft)) {
      draft += ' ' + action
      await advance('rewrite', draft)
      await advance('check', 'The revised notice has event context and a registration instruction.')
      await advance('gate', 'Publish the revised draft.')
    } else {
      skip('rewrite')
    }
    await advance('finish', draft)
  },
}

export const patterns: Record<string, Pattern> = {
  'wdk-workflows-evaluator-workflow': evaluation,
  'wdk-workflows-orchestrator-worfklow': orchestration,
  'wdk-workflows-parallel-worfklow': parallel,
  'wdk-workflows-routing-worfklow': routing,
  'wdk-workflows-sequential-worfklow': sequential,
}
