export type Mode = 'brand' | 'research'
type Field = {
  key: string
  label: string
  criterion: string
  kind?: 'long' | 'select' | 'list'
  choices?: string[]
  minimum?: number
  placeholder?: string
}
type Stage = { title: string; instruction: string; fields: Field[] }

export const stages: Record<Mode, Stage[]> = {
  brand: [
    { title: 'Brand identity', instruction: 'Introduce the organization, then define the values and voice behind it.', fields: [
      { key: 'name', label: 'Organization name', criterion: 'Organization named', placeholder: 'e.g. Fern Street Studio' },
      { key: 'industry', label: 'Industry', criterion: 'Industry selected', kind: 'select', choices: ['Retail and products', 'Digital services', 'Community organization', 'Other'] },
      { key: 'mission', label: 'Elevator pitch', criterion: 'Mission described', kind: 'long', placeholder: 'What do you help people do?' },
      { key: 'values', label: 'Core values', criterion: 'Three distinct values named', kind: 'list', minimum: 3, placeholder: 'One value per line, or separate with commas' },
      { key: 'voice', label: 'Brand personality', criterion: 'Personality described', placeholder: 'How should the organization sound?' },
    ] },
    { title: 'Target audience', instruction: 'Identify who needs the offer and when they would seek it out.', fields: [
      { key: 'audience', label: 'Primary audience', criterion: 'Audience identified' },
      { key: 'need', label: 'Audience need', criterion: 'Need described', kind: 'long' },
    ] },
    { title: 'Competitive landscape', instruction: 'Compare a real alternative and identify a difference you can substantiate.', fields: [
      { key: 'alternative', label: 'Current alternative', criterion: 'Alternative named' },
      { key: 'difference', label: 'Distinctive benefit', criterion: 'Difference described', kind: 'long' },
      { key: 'proof', label: 'Supporting evidence', criterion: 'Evidence recorded', kind: 'long' },
    ] },
    { title: 'Strategy synthesis', instruction: 'Turn these decisions into one message and a next action.', fields: [
      { key: 'message', label: 'Preferred message', criterion: 'Message chosen', kind: 'long' },
      { key: 'action', label: 'Main action', criterion: 'Next action defined' },
    ] },
  ],
  research: [
    { title: 'Research context', instruction: 'Describe the product and the decision this study will inform.', fields: [
      { key: 'name', label: 'Project name', criterion: 'Project named', placeholder: 'e.g. Volunteer check-in' },
      { key: 'product', label: 'Product or feature', criterion: 'Product explained', kind: 'long' },
      { key: 'method', label: 'Research type', criterion: 'Research type selected', kind: 'select', choices: ['Discovery interview', 'Usability study', 'Concept evaluation'] },
      { key: 'decision', label: 'Decision context', criterion: 'Decision described', kind: 'long' },
    ] },
    { title: 'Research questions', instruction: 'Define who to learn from and the questions this study must resolve.', fields: [
      { key: 'audience', label: 'Participants', criterion: 'Participant group identified' },
      { key: 'questions', label: 'Research questions', criterion: 'Two research questions defined', kind: 'list', minimum: 2, placeholder: 'One research question per line' },
    ] },
    { title: 'Interview guide', instruction: 'Arrange open questions or tasks in the order you will use them.', fields: [
      { key: 'guide', label: 'Moderator prompts', criterion: 'Three interview prompts ready', kind: 'list', minimum: 3, placeholder: 'One prompt per line' },
      { key: 'record', label: 'Evidence to record', criterion: 'Evidence specified', kind: 'long' },
    ] },
    { title: 'Research plan synthesis', instruction: 'Choose a recruitment channel and how the findings will inform the decision.', fields: [
      { key: 'recruit', label: 'Recruitment channel', criterion: 'Recruitment route set' },
      { key: 'analysis', label: 'Analysis and handoff', criterion: 'Analysis approach set', kind: 'long' },
    ] },
  ],
}

export type Draft = { active: number; completed: number; followup: boolean; answers: Record<string, string> }
export const emptyDraft: Draft = { active: 0, completed: 0, followup: false, answers: {} }
export function listItems(field: Field, value = '') {
  const parts = value.split(field.key === 'values' ? /[,\n]/ : /\n/)
  const seen = new Set<string>()
  return parts.map(part => part.trim()).filter(part => {
    const normalized = part.toLocaleLowerCase()
    if (!part || seen.has(normalized)) return false
    seen.add(normalized)
    return true
  })
}
export function satisfied(field: Field, answers: Draft['answers']) {
  const value = (answers[field.key] || '').trim()
  if (field.choices) return field.choices.includes(value)
  if (field.minimum) return listItems(field, value).length >= field.minimum
  return !!value
}
export function editAnswer(mode: Mode, draft: Draft, key: string, value: string): Draft {
  if (!stages[mode][draft.active]?.fields.some(field => field.key === key) || draft.answers[key] === value) return draft
  return { ...draft, completed: Math.min(draft.completed, draft.active), answers: { ...draft.answers, [key]: value } }
}
export function nextStage(mode: Mode, draft: Draft): Draft {
  const stage = stages[mode][draft.active]
  if (!stage || draft.active > draft.completed) return draft
  if (mode === 'brand' && draft.active === 0 && !draft.followup) {
    return stage.fields.slice(0, 3).every(field => satisfied(field, draft.answers)) ? { ...draft, followup: true } : draft
  }
  if (!stage.fields.every(field => satisfied(field, draft.answers))) return draft
  return { ...draft, active: draft.active + 1, completed: Math.max(draft.completed, draft.active + 1) }
}

export function moderatorPrompts(answers: Draft['answers']) {
  const { method, product, audience, questions } = answers
  const middle = method === 'Usability study' ? 'Show me how you would complete a typical task using ' + product + '. What did you expect at that point?'
    : method === 'Concept evaluation' ? 'When would you consider using ' + product + '? What would give you pause?'
      : 'Walk me through the last time you needed ' + product + '. What did you try first?'
  return [
    'Thinking about your experience as part of ' + audience + ', describe a recent example of the work you do.',
    middle,
    ...listItems(stages.research[1].fields[1], questions).map(question => 'Explore “' + question + '” with a concrete example. What happened next?'),
  ].join('\n')
}
export function planDocument(mode: Mode, draft: Draft) {
  const answers = draft.answers
  const heading = mode === 'brand' ? 'Brand strategy' : 'User research plan'
  const sections = stages[mode].map(stage => {
    const notes = stage.fields.map(field => {
      if (field.kind === 'list') return '### ' + field.label + '\n\n' + listItems(field, answers[field.key]).map(item => '- ' + item).join('\n')
      return '**' + field.label + '** · ' + (answers[field.key] || '').trim()
    })
    return '## ' + stage.title + '\n\n' + notes.join('\n\n')
  })
  return '# ' + heading + ' · ' + answers.name.trim() + '\n\n' + sections.join('\n\n') + '\n'
}
