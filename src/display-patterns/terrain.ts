export interface MapPoint { x: number; y: number; coordinates?: [number, number] }
export interface Stop extends MapPoint { title: string; time: string; note: string; condition: string; minutes: number }
export interface Itinerary { title: string; description: string; geographic?: boolean; stops: Stop[]; waypoints: MapPoint[][] }
const width = 720
const height = 530

export const itineraries: Itinerary[] = [
  { title: 'Field station circuit', description: 'Collect equipment at the north gate, check the ridge and leave the briefing at the boathouse.',
    stops: [
      { title: 'North gate', time: '08:30', note: 'Pick up radios at the welcome table.', condition: 'Packed gravel', minutes: 10, x: 23, y: 69 },
      { title: 'Survey ridge', time: '09:15', note: 'Mark the switchback log and check sight lines.', condition: 'Steep dirt trail', minutes: 20, x: 51, y: 36 },
      { title: 'Boathouse', time: '10:45', note: 'Leave the briefing notes in the dry cabinet.', condition: 'Timber deck', minutes: 15, x: 77, y: 55 },
    ], waypoints: [[{ x: 28, y: 52 }, { x: 40, y: 54 }, { x: 44, y: 42 }], [{ x: 56, y: 40 }, { x: 63, y: 43 }, { x: 67, y: 53 }]] },
  { title: 'Lakeside check', description: 'Inspect the dock ramp, compare notes in the shelter and return the radios at the station.',
    stops: [
      { title: 'West dock', time: '09:00', note: 'Check the dock ramp before unloading.', condition: 'Wet timber', minutes: 15, x: 25, y: 40 },
      { title: 'Pine shelter', time: '10:00', note: 'Pause under cover and compare route notes.', condition: 'Forest boardwalk', minutes: 20, x: 56, y: 61 },
      { title: 'Return gate', time: '11:15', note: 'Sign out at the station and return radios.', condition: 'Packed gravel', minutes: 10, x: 77, y: 22 },
    ], waypoints: [[{ x: 32, y: 41 }, { x: 38, y: 48 }, { x: 47, y: 56 }], [{ x: 64, y: 50 }, { x: 59, y: 38 }, { x: 67, y: 31 }]] },
]

export function toCoordinates(point: MapPoint): [number, number] {
  if (point.coordinates) return point.coordinates
  return [Number((-121.24 + point.x * .00034).toFixed(6)), Number((47.42 - point.y * .00017).toFixed(6))]
}

export function lengthOf(points: readonly MapPoint[]) {
  let total = 0
  for (let index = 1; index < points.length; index++) {
    const [lonA, latA] = toCoordinates(points[index - 1])
    const [lonB, latB] = toCoordinates(points[index])
    const radians = Math.PI / 180
    const a = Math.sin((latB - latA) * radians / 2) ** 2 + Math.cos(latA * radians) * Math.cos(latB * radians) * Math.sin((lonB - lonA) * radians / 2) ** 2
    total += 12742 * Math.asin(Math.min(1, Math.sqrt(a)))
  }
  return total
}

export function routeLegs(itinerary: Itinerary) {
  return itinerary.stops.slice(1).map((stop, index) => {
    const before = itinerary.stops[index]
    const path = [before, ...itinerary.waypoints[index], stop]
    return { from: before.title, to: stop.title, path, distance: lengthOf(path) }
  })
}

function trace(context: CanvasRenderingContext2D, path: readonly MapPoint[], close = false) {
  context.beginPath()
  for (const [index, point] of path.entries()) {
    const x = point.x * width / 100
    const y = point.y * height / 100
    if (index === 0) context.moveTo(x, y)
    else context.lineTo(x, y)
  }
  if (close) context.closePath()
}

function polygon(context: CanvasRenderingContext2D, points: readonly MapPoint[], color: string) {
  trace(context, points, true)
  context.fillStyle = color
  context.fill()
}

const lake = [
  { x: 0, y: 0 }, { x: 67, y: 0 }, { x: 58, y: 10 }, { x: 41, y: 12 }, { x: 31, y: 25 }, { x: 20, y: 30 },
  { x: 14, y: 42 }, { x: 10, y: 59 }, { x: 0, y: 62 },
]
const roads = [
  [{ x: 4, y: 88 }, { x: 14, y: 82 }, { x: 23, y: 69 }, { x: 30, y: 65 }, { x: 44, y: 78 }, { x: 50, y: 92 }, { x: 58, y: 100 }],
  [{ x: 70, y: 0 }, { x: 74, y: 14 }, { x: 77, y: 22 }, { x: 83, y: 40 }, { x: 78, y: 67 }, { x: 86, y: 80 }, { x: 97, y: 86 }],
  [{ x: 13, y: 64 }, { x: 21, y: 43 }, { x: 29, y: 31 }, { x: 45, y: 19 }, { x: 61, y: 21 }, { x: 77, y: 22 }],
]

function paintTerrain(context: CanvasRenderingContext2D) {
  context.fillStyle = '#eef0e4'
  context.fillRect(0, 0, width, height)
  polygon(context, [{ x: 18, y: 52 }, { x: 36, y: 19 }, { x: 56, y: 21 }, { x: 61, y: 45 }, { x: 44, y: 72 }, { x: 23, y: 73 }], '#d7e4cc')
  polygon(context, [{ x: 62, y: 10 }, { x: 84, y: 9 }, { x: 100, y: 22 }, { x: 100, y: 72 }, { x: 91, y: 76 }, { x: 75, y: 53 }], '#dfe9d5')
  context.save()
  context.strokeStyle = '#b7c5a8'
  context.lineWidth = .9
  for (let ring = 0; ring < 12; ring++) {
    const points = Array.from({ length: 57 }, (_, index) => {
      const angle = index * Math.PI * 2 / 56
      const rough = Math.sin(angle * 3 + ring * .25) * 2.2
      return { x: 61 + (15 + ring * 3.76 + rough) * Math.cos(angle), y: 44 + (10 + ring * 3.4 + rough) * Math.sin(angle) }
    })
    trace(context, points)
    context.stroke()
  }
  context.restore()
  polygon(context, lake, '#bedce1')
  context.lineWidth = 1.1
  context.strokeStyle = '#8ebcc3'
  trace(context, lake, true)
  context.stroke()
  for (const street of roads) {
    trace(context, street)
    context.lineWidth = 6
    context.strokeStyle = '#d0c7ad'
    context.stroke()
    context.lineWidth = 3
    context.strokeStyle = '#fefcf4'
    context.stroke()
  }
  context.font = '13px system-ui'
  context.fillStyle = '#3f5e51'
  context.fillText('PINE WOODS', width * .33, height * .3)
  context.fillText('SURVEY RIDGE', width * .68, height * .45)
  context.fillStyle = '#315868'
  context.fillText('NORTH LAKE', width * .1, height * .16)
  context.fillStyle = '#3f5746'
  context.fillText('FIELD STATION', width * .15, height * .87)
}

export function paintMap(canvas: HTMLCanvasElement, legs: ReturnType<typeof routeLegs>, current: number, geographic = false) {
  const context = canvas.getContext('2d')
  if (!context) return
  if (geographic) {
    context.fillStyle = '#f2f5f5'; context.fillRect(0, 0, width, height)
    context.strokeStyle = '#d6e1e2'; context.lineWidth = 1
    for (let x = 0; x < width; x += 48) { context.beginPath(); context.moveTo(x, 0); context.lineTo(x, height); context.stroke() }
    for (let y = 0; y < height; y += 48) { context.beginPath(); context.moveTo(0, y); context.lineTo(width, y); context.stroke() }
  } else paintTerrain(context)
  context.lineJoin = 'round'
  context.lineCap = 'round'
  for (const [index, leg] of legs.entries()) {
    trace(context, leg.path)
    context.lineWidth = 7
    context.strokeStyle = 'white'
    context.stroke()
    context.lineWidth = index === current - 1 ? 4.8 : 3.6
    context.strokeStyle = index === current - 1 ? '#1b626a' : '#547892'
    context.stroke()
  }
  if (geographic) return
  context.fillStyle = '#f9fbf7'
  context.fillRect(width - 102, height - 44, 87, 30)
  context.strokeStyle = '#476254'
  context.lineWidth = 2
  context.beginPath()
  context.moveTo(width - 91, height - 26)
  context.lineTo(width - 31, height - 26)
  context.stroke()
  context.fillStyle = '#28493e'
  context.font = '10px system-ui'
  context.fillText('≈ 200 m', width - 90, height - 29)
}
