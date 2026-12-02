export const draftLimit = 4000

export interface TextRange {
  start: number
  end: number
}

export interface TextEdit extends TextRange {
  source: string
  replacement: string
}

export function replaceRange(text: string, range: TextRange, replacement: string) {
  return text.slice(0, range.start) + replacement + text.slice(range.end)
}

export function applyEdit(text: string, edit: TextEdit) {
  if (!Number.isInteger(edit.start) || !Number.isInteger(edit.end)) return null
  if (edit.start < 0 || edit.start > edit.end || edit.end > text.length) return null
  if (text.slice(edit.start, edit.end) !== edit.source) return null
  const next = replaceRange(text, edit, edit.replacement)
  return next.length <= draftLimit ? next : null
}

export type DiffPart = { kind: 'same' | 'added' | 'removed'; text: string }

export interface ProseChange {
  firstPart: number
  lastPart: number
  before: TextRange
  after: TextRange
}

export function reviewChanges(parts: readonly DiffPart[]): ProseChange[] {
  const changes: ProseChange[] = []
  let before = 0
  let after = 0
  for (const [index, part] of parts.entries()) {
    const beforeStart = before
    const afterStart = after
    if (part.kind !== 'added') before += part.text.length
    if (part.kind !== 'removed') after += part.text.length
    if (part.kind === 'same') continue

    const previous = changes.at(-1)
    if (previous?.lastPart === index - 1) {
      previous.lastPart = index
      previous.before.end = before
      previous.after.end = after
    } else {
      changes.push({ firstPart: index, lastPart: index, before: { start: beforeStart, end: before }, after: { start: afterStart, end: after } })
    }
  }
  return changes
}

function appendPart(parts: DiffPart[], kind: DiffPart['kind'], text: string) {
  if (!text) return
  const previous = parts.at(-1)
  if (previous?.kind === kind) previous.text += text
  else parts.push({ kind, text })
}

function tokens(text: string) {
  return text.match(/[\p{L}\p{M}\p{N}]+|\s+|[^\s\p{L}\p{M}\p{N}]/gu) ?? []
}

export function diffProse(before: string, after: string): DiffPart[] {
  if (before === after) return before ? [{ kind: 'same', text: before }] : []
  const left = tokens(before)
  const right = tokens(after)
  let prefix = 0
  while (prefix < Math.min(left.length, right.length) && left[prefix] === right[prefix]) prefix++
  let suffix = 0
  while (suffix < Math.min(left.length, right.length) - prefix &&
    left[left.length - suffix - 1] === right[right.length - suffix - 1]) suffix++
  const leftMiddle = left.slice(prefix, left.length - suffix)
  const rightMiddle = right.slice(prefix, right.length - suffix)
  const parts: DiffPart[] = []
  appendPart(parts, 'same', left.slice(0, prefix).join(''))

  const rows = leftMiddle.length + 1
  const columns = rightMiddle.length + 1
  if (rows * columns > 250000) {
    appendPart(parts, 'removed', leftMiddle.join(''))
    appendPart(parts, 'added', rightMiddle.join(''))
  } else {
    const matches = new Uint16Array(rows * columns)
    for (let row = rows - 2; row >= 0; row--) {
      for (let column = columns - 2; column >= 0; column--) {
        const at = row * columns + column
        matches[at] = leftMiddle[row] === rightMiddle[column] ? 1 + matches[at + columns + 1] :
          Math.max(matches[at + columns], matches[at + 1])
      }
    }
    let row = 0
    let column = 0
    while (row < rows - 1 || column < columns - 1) {
      const at = row * columns + column
      if (row < rows - 1 && column < columns - 1 && leftMiddle[row] === rightMiddle[column]) {
        appendPart(parts, 'same', leftMiddle[row++])
        column++
      } else if (row < rows - 1 && (column === columns - 1 || matches[at + columns] >= matches[at + 1])) {
        appendPart(parts, 'removed', leftMiddle[row++])
      } else {
        appendPart(parts, 'added', rightMiddle[column++])
      }
    }
  }
  appendPart(parts, 'same', left.slice(left.length - suffix).join(''))
  return parts
}

export type Rewrite = 'Tighten' | 'Sentence case' | 'Bullets' | 'Friendlier' | 'More formal'

export const rewrites: Rewrite[] = ['Tighten', 'Sentence case', 'Bullets']

export function rewriteText(text: string, action: Rewrite) {
  const content = text.trim()
  if (!content) return text
  let revised: string
  switch (action) {
    case 'Tighten':
      revised = content.replace(/\b(?:in order to|at this point in time|due to the fact that)\b/gi, phrase => {
        const alternatives: Record<string, string> = { 'in order to': 'to', 'at this point in time': 'now', 'due to the fact that': 'because' }
        const replacement = alternatives[phrase.toLowerCase()]
        return /^[A-Z]/.test(phrase) ? replacement[0].toUpperCase() + replacement.slice(1) : replacement
      }).replace(/[ \t]+/g, ' ')
      break
    case 'Friendlier':
      revised = content.replace(/\bmust\b/gi, 'can').replace(/\bimmediately\b/gi, 'when possible')
      if (/^(check|bring|send|confirm|meet|review|choose|wait)\b/i.test(revised)) revised = 'Please ' + revised[0].toLowerCase() + revised.slice(1)
      break
    case 'More formal':
      revised = content.replace(/\bwe'll\b/gi, 'we will').replace(/\bcan't\b/gi, 'cannot').replace(/\bneed to\b/gi, 'must')
        .replace(/\bcheck out\b/gi, 'review').replace(/\bthanks\b/gi, 'Thank you')
      if (revised !== content && /^[A-Z]/.test(content)) revised = revised[0].toUpperCase() + revised.slice(1)
      break
    case 'Sentence case':
      revised = content.toLowerCase().replace(/(^|[.!?]\s+|\n+)(\p{L})/gu, (_, boundary: string, letter: string) => boundary + letter.toUpperCase())
      break
    case 'Bullets':
      revised = content.split(/(?<=[.!?])\s+|\n+/).map(line => '- ' + line.trim()).join('\n')
      break
  }
  return text.replace(content, () => revised)
}

export function interpretInstruction(instruction: string, selection: string) {
  const literal = /^\s*insert:[ \t]?/i.exec(instruction)
  if (literal) {
    const text = instruction.slice(literal[0].length)
    return text.trim() ? { replacement: text } : { error: 'Enter text after “Insert:”.' }
  }
  const literalChange = /^(append|prepend|remove):\s*(.+)$/is.exec(instruction.trim())
  if (literalChange && selection.trim()) {
    const [, verb, literal] = literalChange
    const replacement = verb.toLowerCase() === 'append' ? selection + literal : verb.toLowerCase() === 'prepend' ? literal + selection : selection.replaceAll(literal, '')
    return { replacement }
  }
  const substitute = /^replace\s+["“]([^"”]+)["”]\s+with\s+["“]([^"”]*)["”]$/i.exec(instruction.trim())
  if (substitute && selection.trim()) return { replacement: selection.replaceAll(substitute[1], () => substitute[2]) }
  const action = [...rewrites, 'Friendlier' as const, 'More formal' as const].find(candidate => candidate.toLowerCase() === instruction.trim().toLowerCase())
  if (!action) return { error: 'Enter “Tighten”, “Sentence case”, “Bullets” or an “Insert:” instruction.' }
  if (!selection.trim()) return { error: 'Select text to apply this rewrite.' }
  return { replacement: rewriteText(selection, action) }
}

export function completionFor(text: string) {
  const cues = [
    ['we will ', 'confirm the route before the first team departs.'],
    ['next step: ', 'Send the updated map and confirm the handoff.'],
    ['next steps: ', 'Send the updated map and confirm the handoff.'],
    ['because ', 'the forecast calls for strong winds later in the day.'],
  ] as const
  const lower = text.toLowerCase()
  for (const [cue, continuation] of cues) {
    const start = lower.lastIndexOf(cue)
    if (start < 0) continue
    const typed = text.slice(start + cue.length)
    if (!continuation.startsWith(typed)) continue
    const rest = continuation.slice(typed.length)
    return text.length + rest.length <= draftLimit ? rest : ''
  }
  return ''
}

// At a paragraph boundary an accepted continuation is inserted before the next
// paragraph. Within a word, leave the rest of the text and caret untouched.
export function completionAt(draft: string, caret: number) {
  if (caret < 1 || caret > draft.length || (caret < draft.length && !/[\r\n]/.test(draft[caret]))) return ''
  const prefix = draft.slice(0, caret)
  const tail = prefix.match(/(?:^|[.!?]\s+|\n)([^.!?\n]+)$/)?.[1]?.trimStart() ?? ''
  if (tail.length >= 5) {
    const earlier = prefix.slice(0, prefix.length - tail.length)
    const matches = earlier.match(/[^.!?\n]+[.!?]?/g) ?? []
    const sentence = matches.map(s => s.trim()).reverse().find(s => s.length > tail.length && s.toLowerCase().startsWith(tail.toLowerCase()))
    if (sentence) {
      const rest = sentence.slice(tail.length)
      if (draft.length + rest.length <= draftLimit) return rest
    }
  }
  const fallback = completionFor(prefix)
  return draft.length + fallback.length <= draftLimit ? fallback : ''
}

export interface WritingPreferences {
  enabled: boolean
  tone: 'Neutral' | 'Direct' | 'Warm'
  format: 'Paragraph' | 'Checklist'
  audience: string
  guidance: string
}

export const defaultPreferences: WritingPreferences = { enabled: true, tone: 'Neutral', format: 'Paragraph', audience: 'Trail volunteers', guidance: '' }

export function readPreferences(raw: string | null): WritingPreferences {
  try {
    const input = JSON.parse(raw ?? 'null')
    if (!input || typeof input !== 'object') return defaultPreferences
    return {
      enabled: input.enabled !== false,
      tone: input.tone === 'Direct' || input.tone === 'Warm' ? input.tone : 'Neutral',
      format: input.format === 'Checklist' ? 'Checklist' : 'Paragraph',
      audience: typeof input.audience === 'string' ? input.audience.slice(0, 80) : '',
      guidance: typeof input.guidance === 'string' ? input.guidance.slice(0, 800) : '',
    }
  } catch {
    return defaultPreferences
  }
}

export function compileInstructions(preferences: WritingPreferences) {
  if (!preferences.enabled) return ''
  return [
    `Use a ${preferences.tone.toLowerCase()} tone.`,
    `Respond with a ${preferences.format.toLowerCase()}.`,
    preferences.audience.trim() ? `Write for ${preferences.audience.trim()}.` : '',
    preferences.guidance.trim(),
  ].filter(Boolean).join('\n')
}

export function sampleReply(preferences: WritingPreferences) {
  const opening = {
    Neutral: 'The east trail remains closed after the storm.',
    Direct: 'Keep the east trail closed.',
    Warm: 'Thanks for helping us keep the trail safe. The east trail is still closed.',
  }[preferences.tone]
  const nextStep = 'Check the south footbridge before the noon briefing.'
  return preferences.format === 'Checklist' ? `• ${opening}\n• ${nextStep}` : `${opening} ${nextStep}`
}

export function validPreferences(value: unknown): value is WritingPreferences {
  if (!value || typeof value !== 'object') return false
  const row = value as Partial<WritingPreferences>
  return typeof row.enabled === 'boolean' && ['Neutral', 'Direct', 'Warm'].includes(String(row.tone)) &&
    ['Paragraph', 'Checklist'].includes(String(row.format)) && typeof row.audience === 'string' && row.audience.length <= 80 &&
    typeof row.guidance === 'string' && row.guidance.length <= 800
}
