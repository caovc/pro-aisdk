export interface Branch {
  id: number
  label: string
  body: string
  parentId?: number
}

export interface Turn {
  prompt: string
  replyTo?: { turn: number; branch: number }
  branches: Branch[]
  selected: number
}

export interface Conversation { turns: Turn[]; current: number }

export function isConversation(value: unknown): value is Conversation {
  const data = value as Conversation | null
  if (!data || !Array.isArray(data.turns) || !Number.isInteger(data.current) ||
    data.current < 0 || data.current >= data.turns.length) return false
  return data.turns.every((turn, index) => {
    if (!turn || typeof turn.prompt !== 'string' || !Array.isArray(turn.branches) || !turn.branches.length) return false
    if (turn.replyTo && (!Number.isInteger(turn.replyTo.turn) || turn.replyTo.turn < 0 || turn.replyTo.turn >= index ||
      !data.turns[turn.replyTo.turn].branches.some(branch => branch.id === turn.replyTo?.branch))) return false
    return turn.branches.every((branch, i) => branch && branch.id === i + 1 &&
      typeof branch.label === 'string' && typeof branch.body === 'string' &&
      (branch.parentId === undefined || Number.isInteger(branch.parentId) && branch.parentId > 0 && branch.parentId < branch.id)) &&
      turn.branches.some(branch => branch.id === turn.selected)
  })
}
