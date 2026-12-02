import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import type { FormEvent } from 'react'
import { useState } from 'react'
import { saveFile } from './files'

export type Vertex = [number, number]
export type Area = { name: string; vertices: Vertex[] }
export const areaSeed: Area[] = [
  { name: 'Garden exchange', vertices: [[13, 27], [47, 27], [47, 70], [13, 70]] },
  { name: 'Workshop yard', vertices: [[56, 27], [90, 27], [90, 70], [56, 70]] },
]
const storeKey = 'fieldwork.artifact.courtyard-areas.v1'

function orientation(a: Vertex, b: Vertex, c: Vertex) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
}
function onSegment(a: Vertex, b: Vertex, p: Vertex) {
  return Math.abs(orientation(a, b, p)) < 1e-7 &&
    p[0] >= Math.min(a[0], b[0]) && p[0] <= Math.max(a[0], b[0]) &&
    p[1] >= Math.min(a[1], b[1]) && p[1] <= Math.max(a[1], b[1])
}
function cross(a: Vertex, b: Vertex, c: Vertex, d: Vertex) {
  return (orientation(a, b, c) * orientation(a, b, d) < 0 && orientation(c, d, a) * orientation(c, d, b) < 0) ||
    onSegment(a, b, c) || onSegment(a, b, d) || onSegment(c, d, a) || onSegment(c, d, b)
}
export function areaError(area: Area) {
  if (!area.name.trim() || area.name.trim().length > 60) return 'Give the area a name of 1 to 60 characters.'
  const points = area.vertices
  if (points.length < 3 || points.length > 48) return 'Use 3 to 48 vertices per area.'
  if (points.some(p => !Array.isArray(p) || p.length !== 2 || p.some(n => !Number.isFinite(n) || n < 0 || n > 100))) return 'Coordinates must be from 0 to 100.'
  let twiceArea = 0
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length]
    if (a[0] === b[0] && a[1] === b[1]) return 'Separate overlapping vertices.'
    twiceArea += a[0] * b[1] - b[0] * a[1]
    for (let j = i + 2; j < points.length; j++) {
      if (i === 0 && j === points.length - 1) continue
      if (cross(a, b, points[j], points[(j + 1) % points.length])) return 'Move vertices so the boundary does not cross itself.'
    }
  }
  return Math.abs(twiceArea) < .01 ? 'The boundary must enclose an area.' : ''
}
function parseAreas(input: string): Area[] {
  const parsed = JSON.parse(input)
  if (!Array.isArray(parsed) || parsed.length > 16) throw new Error('Use an array of up to 16 named access areas.')
  return parsed.map(item => {
    if (!item || typeof item.name !== 'string' || !Array.isArray(item.vertices)) throw new Error('Every area needs a name and a vertices array.')
    const error = areaError(item)
    if (error) throw new Error(error)
    return { name: item.name.trim(), vertices: item.vertices }
  })
}
export function readAreas() {
  try { return parseAreas(localStorage.getItem(storeKey) ?? JSON.stringify(areaSeed)) }
  catch { return areaSeed }
}
export function persistAreas(areas: Area[]) {
  try { localStorage.setItem(storeKey, JSON.stringify(areas)) } catch { /* Private browsing can disable storage. */ }
}

type EditorProps = {
  areas: Area[]; active: number; select: (index: number) => void
  vertex: number; selectVertex: (index: number) => void; update: (next: Area[]) => void
  save: () => void; cancel: () => void
}
export function AreaEditor({ areas, active, select, vertex, selectVertex, update, save, cancel }: EditorProps) {
  const [source, setSource] = useState('')
  const [importError, setImportError] = useState('')
  const area = areas[active]
  const selected = area?.vertices[vertex]
  const error = areas.map(areaError).find(Boolean)
  function replace(item: Area) { update(areas.map((current, i) => i === active ? item : current)) }
  function changeCoordinate(axis: number, value: number) {
    if (!selected || !Number.isFinite(value)) return
    const vertices = [...area.vertices]
    vertices[vertex] = axis === 0 ? [value, selected[1]] : [selected[0], value]
    replace({ ...area, vertices })
  }
  function insert() {
    if (!selected) return
    const next = area.vertices[(vertex + 1) % area.vertices.length]
    const middle: Vertex = [Number(((selected[0] + next[0]) / 2).toFixed(2)), Number(((selected[1] + next[1]) / 2).toFixed(2))]
    const vertices = [...area.vertices]
    vertices.splice(vertex + 1, 0, middle)
    replace({ ...area, vertices }); selectVertex(vertex + 1)
  }
  function importAreas(event: FormEvent) {
    event.preventDefault()
    try { update(parseAreas(source)); select(0); selectVertex(0); setImportError('') }
    catch (failure) { setImportError(failure instanceof SyntaxError ? 'Enter valid area JSON.' : (failure as Error).message) }
  }
  return <div className="fwt-box fwt-area-editor" role="group" aria-label="Access area editor">
    <div className="fwt-actions">
      {area ? <label>Access area<select value={active} onChange={e => { select(Number(e.target.value)); selectVertex(0) }}>
        {areas.map((item, i) => <option key={i} value={i}>{item.name || 'Untitled area'}</option>)}</select></label> : null}
      <Button variant="outline" size="sm" type="button" disabled={areas.length >= 16} onClick={() => { update([...areas, { name: 'New access area', vertices: [[38, 35], [62, 35], [50, 60]] }]); select(areas.length); selectVertex(0) }}>Add area</Button>
      <Button variant="outline" size="sm" type="button" disabled={!area} onClick={() => { update(areas.filter((_, i) => i !== active)); select(Math.max(0, active - 1)); selectVertex(0) }}>Remove area</Button>
    </div>
    {area && selected ? <>
      <label>Area name<Input value={area.name} maxLength={60} onChange={e => replace({ ...area, name: e.target.value })} /></label>
      <p>Drag a handle on the map or adjust its coordinates below.</p>
      <div className="fwt-area-coordinates">
        <label>Vertex<select value={vertex} onChange={e => selectVertex(Number(e.target.value))}>{area.vertices.map((_, i) => <option key={i} value={i}>{i + 1}</option>)}</select></label>
        {['X coordinate', 'Y coordinate'].map((label, axis) => <label key={label}>{label}<Input type="number" min={0} max={100} step="any" value={selected[axis]} onChange={e => changeCoordinate(axis, e.target.valueAsNumber)} /></label>)}
      </div>
      <div className="fwt-actions"><Button variant="outline" size="sm" type="button" disabled={area.vertices.length >= 48} onClick={insert}>Insert vertex</Button>
        <Button variant="outline" size="sm" type="button" disabled={area.vertices.length <= 3} onClick={() => { replace({ ...area, vertices: area.vertices.filter((_, i) => i !== vertex) }); selectVertex(Math.max(0, vertex - 1)) }}>Remove vertex</Button></div>
    </> : null}
    {error ? <p role="alert">{error}</p> : null}
    <details><summary>Area JSON</summary>
      <form className="fwt-form" onSubmit={importAreas}>
        <label>Import access areas<Textarea rows={4} value={source} maxLength={96000} spellCheck={false} onChange={e => setSource(e.target.value)} /></label>
        <div className="fwt-actions"><Button variant="outline" size="sm" type="submit">Load areas</Button>
          <Button variant="outline" size="sm" type="button" disabled={!!error} onClick={() => saveFile('courtyard-areas.json', JSON.stringify(areas, null, 2), 'application/json')}>Download areas</Button></div>
        {importError ? <p role="alert">{importError}</p> : null}
      </form>
    </details>
    <div className="fwt-actions"><Button className="fwt-primary" size="sm" type="button" disabled={!!error} onClick={save}>Save areas</Button><Button variant="outline" size="sm" type="button" onClick={cancel}>Cancel edits</Button></div>
  </div>
}
