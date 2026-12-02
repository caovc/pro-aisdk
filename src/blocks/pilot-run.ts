export const pilotNotes = [
  'Training | Field lead | Practice recording at orientation.',
  'Equipment | Equipment team | Pack a spare battery before the visit.',
  'Equipment | Equipment team | Check the recorder before sign-off.',
].join('\n')

export interface PilotNote { group: string; owner: string; task: string }

export function readPilotNotes(input: string) {
  const notes: PilotNote[] = []
  const errors: number[] = []
  input.split('\n').forEach((line, index) => {
    if (!line.trim()) return
    const fields = line.split('|').map(field => field.trim())
    if (fields.length !== 3 || !fields[0] || !fields[2]) errors.push(index + 1)
    else notes.push({ group: fields[0], owner: fields[1], task: fields[2] })
  })
  return { notes, errors }
}

export interface PilotRun {
  phase: 'running' | 'complete' | 'cancelled'
  position: number
  notes: PilotNote[]
  reviewer: string
}

export const isPilotRun = (value: unknown): value is PilotRun | null => {
  if (value === null) return true
  if (typeof value !== 'object') return false
  const run = value as Partial<PilotRun>
  return ['running', 'complete', 'cancelled'].includes(run.phase ?? '') && typeof run.reviewer === 'string' && !!run.reviewer.trim()
    && Array.isArray(run.notes) && run.notes.length > 0 && run.notes.every(n =>
      n && typeof n.group === 'string' && typeof n.owner === 'string' && typeof n.task === 'string')
    && Number.isInteger(run.position) && run.position! >= 0 && run.position! <= (run.notes.some(n => !n.owner) ? 4 : 3)
}

export function evaluatePilot(run: PilotRun) {
  const members = new Map<string, number>()
  for (const note of run.notes) members.set(note.group, (members.get(note.group) ?? 0) + 1)
  const unassigned = run.notes.filter(note => !note.owner)
  const notes = run.notes.map(note => ({ ...note, owner: note.owner || run.reviewer }))
  return {
    revise: unassigned.length > 0,
    notes,
    outputs: {
      start: run.notes.map(n => n.group).join(' · '),
      collect: run.notes.map(n => n.task).join(' '),
      group: [...members].map(([group, count]) => group + ' (' + count + ')').join(' · '),
      quality: unassigned.length ? unassigned.length + ' missing assignments found.' : 'All assignments have an owner.',
      revision: unassigned.length + (unassigned.length === 1 ? ' assignment routed to ' : ' assignments routed to ') + run.reviewer + '.',
      finish: notes.length + ' follow-ups ready for handoff.',
    },
  }
}
