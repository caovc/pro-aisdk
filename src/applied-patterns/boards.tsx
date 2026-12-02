import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Artifact } from '../artifact-patterns/surface'
import { saveFile } from '../artifact-patterns/files'
import { brands } from './research'

type Mode = 'placement' | 'mood' | 'guidelines'
const configs = {
  placement: { title: 'Product placement study', label: 'Product label', value: 'Seedworks packets', presets: ['Desk', 'Outdoor bench', 'Display shelf'] },
  mood: { title: 'Brand mood board', label: 'Board theme', value: 'A welcoming neighborhood workshop', presets: ['Warm editorial', 'Soft planting', 'Clean print'] },
  guidelines: { title: 'Brand guideline imagery', label: 'Guideline cover', value: 'Field guide to Seedworks', presets: ['Palette', 'Typography', 'Campaign cover'] },
}

type Board = { title: string; style: string; brand: typeof brands[number] }

function paint(canvas: HTMLCanvasElement, model: Board, mode: Mode) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { width, height } = canvas
  const [ink, mid, light] = model.brand.colors
  ctx.fillStyle = light
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = ink
  ctx.font = '600 34px system-ui'
  ctx.fillText(model.title, 28, 54, width - 55)
  ctx.font = '16px system-ui'
  ctx.fillText(model.style, 28, 83)
  if (mode === 'placement') {
    ctx.fillStyle = mid
    ctx.fillRect(0, height * .50, width, height * .5)
    const tilt = model.style === 'Display shelf' ? 0 : model.style === 'Outdoor bench' ? .22 : -.14
    ctx.save()
    ctx.translate(width * .53, height * .6)
    ctx.rotate(tilt)
    ctx.shadowColor = '#29322a55'
    ctx.shadowBlur = 25
    ctx.shadowOffsetY = 15
    ctx.fillStyle = '#fbf5e6'
    ctx.fillRect(-100, -98, 200, 180)
    ctx.shadowColor = 'transparent'
    ctx.fillStyle = ink
    ctx.fillRect(-83, -71, 166, 111)
    ctx.fillStyle = light
    ctx.font = '600 23px system-ui'
    ctx.fillText(model.brand.name, -70, -16, 140)
    ctx.font = '13px system-ui'
    ctx.fillText('Workshop supplies', -70, 10)
    ctx.restore()
  } else if (mode === 'mood') {
    const cols = model.style === 'Soft planting' ? [mid, ink, light] : [ink, mid, light]
    cols.forEach((color, index) => {
      const x = 28 + index * 203
      ctx.fillStyle = color
      ctx.fillRect(x, 120, 186, 160)
      ctx.strokeStyle = index === 0 ? '#ffffff88' : ink + '60'
      for (let y = 130; y < 273; y += model.style === 'Clean print' ? 15 : 11) {
        ctx.beginPath()
        ctx.moveTo(x + 10, y)
        ctx.lineTo(x + 175, y + (index === 1 ? 6 : -3))
        ctx.stroke()
      }
      ctx.fillStyle = ink
      ctx.font = '15px monospace'
      ctx.fillText(color, x, 308)
    })
  } else {
    ctx.fillStyle = ink
    ctx.fillRect(28, 116, width - 56, 112)
    ctx.fillStyle = light
    ctx.font = model.style === 'Typography' ? '54px Georgia' : 'bold 42px system-ui'
    ctx.fillText(model.style === 'Typography' ? 'Aa · Set type with care' : model.brand.claim, 49, 184, width - 100)
    model.brand.colors.forEach((color, index) => {
      ctx.fillStyle = color
      ctx.fillRect(28 + index * 203, 255, 185, 47)
      ctx.strokeStyle = ink
      ctx.strokeRect(28 + index * 203, 255, 185, 47)
      ctx.fillStyle = ink
      ctx.font = '15px monospace'
      ctx.fillText(color, 28 + index * 203, 326)
    })
  }
}

export function BrandImage({ mode }: { mode: Mode }) {
  const config = configs[mode]
  const canvas = useRef<HTMLCanvasElement>(null)
  const [name, setName] = useState(config.value)
  const [selected, setSelected] = useState(brands[0])
  const [style, setStyle] = useState(config.presets[0])
  const [image, setImage] = useState<Board>()
  const [status, setStatus] = useState('')
  useEffect(() => { if (image && canvas.current) paint(canvas.current, image, mode) }, [image, mode])
  function render(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    setImage({ title: name.trim(), style, brand: selected })
    setStatus('Artwork rendered.')
  }
  return <Artifact title={config.title}><div className="fwt-split">
    <form className="fwt-form" onSubmit={render}>
      <label>{config.label}<Input value={name} maxLength={70} onChange={event => setName(event.target.value)} /></label>
      <label>Sample brand<select value={selected.name} onChange={event => setSelected(brands.find(item => item.name === event.target.value) ?? brands[0])}>
        {brands.map(item => <option key={item.name}>{item.name}</option>)}
      </select></label>
      <div className="fwt-actions" role="group" aria-label="Composition presets">{config.presets.map(preset =>
        <Button variant="ghost" type="button" key={preset} aria-pressed={preset === style} onClick={() => setStyle(preset)}>{preset}</Button>)}</div>
      <Button type="submit" className="fwt-primary" disabled={!name.trim()}>Render artwork</Button>
    </form>
    <section className="fwt-box" aria-label="Artwork preview">
      {image ? <canvas className="fwt-raster" ref={canvas} width={650} height={360} aria-label={image.title} />
        : <p>Render a composition using the selected palette and preset.</p>}
      <p role="status">{status}</p>
      {image ? <Button variant="outline" type="button" onClick={() => canvas.current?.toBlob(blob => { if (blob) saveFile('brand-' + mode + '.png', blob) })}>Download artwork PNG</Button> : null}
    </section>
  </div></Artifact>
}
