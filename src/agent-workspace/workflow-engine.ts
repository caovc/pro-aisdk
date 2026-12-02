export type Action = 'reserve' | 'handoff' | 'hold' | 'error'
export type Branch = 'within' | 'over' | 'invalid'
export type Point = { x: number; y: number }
export type GraphSettings = {
  quantity: string
  stock: string
  requireProof: boolean
  signed: boolean
  within: Exclude<Action, 'error'>
  over: 'handoff' | 'hold'
  reviews: number
  positions: Record<string, Point>
}
export type RunEvent = { id: string; text: string }
export const actionNames: Record<Action, string> = {
  reserve: 'Reserve paper',
  handoff: 'Hand off to editor',
  hold: 'Hold the order',
  error: 'Record error',
}
export const defaults: GraphSettings = {
  quantity: '120',
  stock: '480',
  requireProof: false,
  signed: true,
  within: 'reserve',
  over: 'handoff',
  reviews: 0,
  positions: {},
}
export function planEdition(graph: GraphSettings) {
  const quantity = Number(graph.quantity),
    stock = Number(graph.stock)
  const valid =
    /^\d+$/.test(graph.quantity) &&
    /^\d+$/.test(graph.stock) &&
    Number.isSafeInteger(quantity) &&
    Number.isSafeInteger(stock) &&
    quantity > 0
  const short = valid && quantity > stock,
    unsigned = graph.requireProof && !graph.signed
  const branch: Branch = !valid ? 'invalid' : short || unsigned ? 'over' : 'within'
  const action = branch === 'invalid' ? 'error' : graph[branch]
  const outcome: 'Approved' | 'Escalated' | 'Failed' =
    action === 'reserve' ? 'Approved' : action === 'error' ? 'Failed' : 'Escalated'
  const balance = valid ? (action === 'reserve' ? stock - quantity : stock) : null
  const condition = !valid
    ? 'A positive quantity and valid stock level are required.'
    : short
      ? quantity + ' requested exceeds ' + stock + ' available.'
      : unsigned
        ? 'Stock is available, but the required proof has no signature.'
        : quantity +
          ' requested fits ' +
          stock +
          ' available' +
          (graph.requireProof ? ' and the proof is signed.' : '.')
  const messages: Record<Action, string> = {
    reserve: 'Reserved ' + quantity + ' sheets. Remaining stock: ' + balance + '.',
    hold: 'Order placed on hold. No sheets reserved. Remaining stock: ' + balance + '.',
    handoff:
      'Assigned FW-118 to the editorial queue. No sheets reserved. Remaining stock: ' + balance + '.',
    error: 'Validation error recorded for FW-118. The ledger was not updated.',
  }
  const events: RunEvent[] = [
    { id: 'input', text: 'Received FW-118 · requested ' + (graph.quantity || 'missing') + ' sheets.' },
    { id: 'decision', text: condition },
    { id: branch, text: messages[action] },
  ]
  for (let i = 0; i < graph.reviews; i++)
    events.push({
      id: 'review-' + i,
      text: 'Review ' + (i + 1) + ' acknowledged the ' + outcome.toLowerCase() + ' decision for FW-118.',
    })
  return { outcome, branch, action, balance, events }
}
export function loadEdition(key: string): GraphSettings {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '{}')
    const positions: Record<string, Point> = {}
    for (const [id, p] of Object.entries(v.positions || {})) {
      const point = p as Point
      if (
        /^(input|decision|within|over|invalid|receipt|review-[0-7])$/.test(id) &&
        point &&
        Number.isFinite(point.x) &&
        Number.isFinite(point.y)
      )
        positions[id] = {
          x: Math.max(-75, Math.min(75, point.x)),
          y: Math.max(-45, Math.min(45, point.y)),
        }
    }
    return {
      quantity: typeof v.quantity === 'string' ? v.quantity.slice(0, 8) : defaults.quantity,
      stock: typeof v.stock === 'string' ? v.stock.slice(0, 8) : defaults.stock,
      requireProof: v.requireProof === true,
      signed: v.signed !== false,
      within: ['reserve', 'handoff', 'hold'].includes(v.within) ? v.within : 'reserve',
      over: v.over === 'hold' ? 'hold' : 'handoff',
      reviews: Number.isInteger(v.reviews) ? Math.max(0, Math.min(8, v.reviews)) : 0,
      positions,
    }
  } catch {
    return defaults
  }
}
