import lake from './lake.webp'

export { lake }
export const lakeAlt = 'Autumn mountain lake at dawn, with a cedar boathouse at the right shoreline.'
export interface Point { x: number; y: number }
export interface Region extends Point { width: number; height: number }

export function clamp(value: number, min = 0, max = 100) {
  return Math.min(max, Math.max(min, value))
}

export function relativePoint(event: { clientX: number; clientY: number }, surface: Element): Point {
  const bounds = surface.getBoundingClientRect()
  return { x: clamp((event.clientX - bounds.left) / bounds.width * 100), y: clamp((event.clientY - bounds.top) / bounds.height * 100) }
}

export function centeredRegion(point: Point, size: number): Region {
  return { x: clamp(point.x - size / 2, 0, 100 - size), y: clamp(point.y - size / 2, 0, 100 - size), width: size, height: size }
}

export function draggedRegion(start: Point, end: Point): Region {
  const width = Math.max(2, Math.abs(start.x - end.x))
  const height = Math.max(2, Math.abs(start.y - end.y))
  return { x: clamp(Math.min(start.x, end.x), 0, 100 - width), y: clamp(Math.min(start.y, end.y), 0, 100 - height), width, height }
}

export const grades = [
  { id: 'original', name: 'As photographed', filter: 'none' },
  { id: 'gold', name: 'Warm sunrise', filter: 'sepia(.62) saturate(1.48) brightness(1.09)' },
  { id: 'cool', name: 'Glacier blue', filter: 'hue-rotate(28deg) saturate(.7) brightness(.87) contrast(1.18)' },
  { id: 'mono', name: 'Graphite', filter: 'grayscale(1) contrast(1.24)' },
  { id: 'soft', name: 'Mist', filter: 'contrast(.8) brightness(1.21) saturate(.72)' },
  { id: 'bright', name: 'Clear light', filter: 'brightness(1.35) saturate(1.18)' },
] as const

export type Grade = (typeof grades)[number]

export function gradeFromInstruction(instruction: string): Grade | undefined {
  if (/\b(grayscale|monochrome|black and white|graphite)\b/i.test(instruction)) return grades[3]
  if (/\b(cool|blue|cold|glacier)\b/i.test(instruction)) return grades[2]
  if (/\b(soft|mist|muted|matte)\b/i.test(instruction)) return grades[4]
  if (/\b(bright|brighter|lighten|clear)\b/i.test(instruction)) return grades[5]
  if (/\b(warm|warmer|gold|golden|sepia|sunrise)\b/i.test(instruction)) return grades[1]
}

export async function gradePhoto(source: string, grade: Grade, region?: Region) {
  const image = new Image()
  image.src = source
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas unavailable')
  if (region) {
    context.drawImage(image, 0, 0)
    context.beginPath()
    context.rect(canvas.width * region.x / 100, canvas.height * region.y / 100, canvas.width * region.width / 100, canvas.height * region.height / 100)
    context.clip()
  }
  context.filter = grade.filter
  context.drawImage(image, 0, 0)
  return canvas.toDataURL('image/png')
}

export function downloadPhoto(url: string, name: string) {
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
}
