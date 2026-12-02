export interface GraphPoint { x: number; y: number }
export type Relation = readonly [string, string]

export function layoutGraph(ids: readonly string[], edges: readonly Relation[]) {
  const points = ids.map((id, index) => {
    const angle = index * Math.PI * 2 / ids.length
    return { id, x: 50 + 36 * Math.cos(angle), y: 50 + 36 * Math.sin(angle) }
  })
  const byId = new Map(points.map(point => [point.id, point]))
  for (let step = 0; step < 75; step++) {
    const cooling = 1 - step / 95
    for (let index = 0; index < points.length; index++) {
      for (const next of points.slice(index + 1)) {
        const point = points[index]
        const dx = next.x - point.x
        const dy = next.y - point.y
        const space = Math.max(1, Math.hypot(dx, dy))
        if (space >= 25) continue
        const push = (25 - space) * .12 * cooling
        point.x -= dx / space * push
        point.y -= dy / space * push
        next.x += dx / space * push
        next.y += dy / space * push
      }
    }
    for (const [from, to] of edges) {
      const link = byId.get(from)
      const target = byId.get(to)
      if (!link || !target) continue
      const dx = target.x - link.x
      const dy = target.y - link.y
      const space = Math.max(1, Math.hypot(dx, dy))
      const pull = (space - 26) * .025 * cooling
      link.x += dx / space * pull
      link.y += dy / space * pull
      target.x -= dx / space * pull
      target.y -= dy / space * pull
    }
    for (const point of points) {
      point.x = Math.max(9, Math.min(91, point.x + (50 - point.x) * .011))
      point.y = Math.max(9, Math.min(91, point.y + (50 - point.y) * .011))
    }
  }
  return byId
}

const directions: Record<string, GraphPoint> = {
  ArrowRight: { x: 1, y: 0 }, ArrowLeft: { x: -1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
}

export function directionalNode(from: string, key: string, visible: readonly string[], points: ReadonlyMap<string, GraphPoint>) {
  if (key === 'Home') return visible[0]
  if (key === 'End') return visible.at(-1)
  const direction = directions[key]
  const origin = points.get(from)
  if (!direction || !origin) return
  let best: string | undefined
  let bestScore = Number.POSITIVE_INFINITY
  for (const id of visible) {
    const point = points.get(id)
    if (!point || id === from) continue
    const dx = point.x - origin.x
    const dy = point.y - origin.y
    const projection = dx * direction.x + dy * direction.y
    if (projection <= 0) continue
    const cross = Math.abs(dx * direction.y - dy * direction.x)
    const score = projection + cross * 2.4
    if (score < bestScore) { best = id; bestScore = score }
  }
  return best
}
