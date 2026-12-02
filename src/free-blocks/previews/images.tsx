import { Textarea } from '../../ui/textarea'
import { Button } from '../../ui/button'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { MediaProvider } from './media-service'
import './images.css'

const size = 1024
const limit = 4000
const frames = {
  Square: { width: 1024, height: 1024 },
  Landscape: { width: 1200, height: 900 },
  Portrait: { width: 900, height: 1200 },
} as const
type Frame = keyof typeof frames

const palettes = {
  alpine: ['#eee2c7', '#f7b290', '#f9e7bc', '#8a89a8', '#536e81', '#2e4b61', '#1b3d4a'],
  ink: ['#142b3d', '#786480', '#fad998', '#7d6780', '#504f71', '#314a61', '#142d3c'],
  spring: ['#d9e7df', '#f5cfb0', '#fff4ce', '#a2b5a2', '#6d9986', '#467662', '#2d584e'],
  ember: ['#4a314b', '#ffb377', '#ffe29d', '#a65f6b', '#8f4859', '#583849', '#362a42'],
  tide: ['#a6d2ce', '#eddcc3', '#fff3bf', '#8eabb1', '#5f9198', '#36717e', '#174d61'],
  plum: ['#321d5a', '#dc86a3', '#ffde85', '#a06596', '#695d8e', '#473a79', '#231853'],
} as const

type PaletteName = keyof typeof palettes

type Variant = { title: string; prompt: string; description: string; layout: 'split' | 'compact'; palette: PaletteName; id: string }

const variants: Record<string, Variant> = {
  'basics-generate-image-openai': {
    id: 'scene-study', layout: 'split', palette: 'alpine', title: 'Scene study',
    description: 'Describe a landscape to create a layered illustration.', prompt: 'An alpine lake at sunrise',
  },
  'basics-generate-image-fal': {
    id: 'color-print', layout: 'split', palette: 'plum', title: 'Color print',
    description: 'Turn a scene or color into a print with bold silhouettes.', prompt: 'A violet desert with a low sun',
  },
  'basics-generate-image-grok': {
    id: 'night-sketch', layout: 'compact', palette: 'ink', title: 'Night sketch',
    description: 'Compose a quiet night scene with light and shadow.', prompt: 'Moonlit mountains above a forest',
  },
  'basics-generate-image-google': {
    id: 'color-wash', layout: 'compact', palette: 'spring', title: 'Color wash',
    description: 'Create a soft landscape illustration from a short description.', prompt: 'An early morning coast with gentle waves',
  },
}

function randomFrom(text: string) {
  let state = 2166136261
  for (const letter of text) state = Math.imul(state ^ (letter.codePointAt(0) ?? 0), 16777619) >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function choosePalette(prompt: string, fallback: PaletteName) {
  if (/\b(violet|purple|plum|lavender)\b/i.test(prompt)) return palettes.plum
  if (/\b(night|midnight|moon|moonlit|stars)\b/i.test(prompt)) return palettes.ink
  if (/\b(sunset|red|orange|amber|fire)\b/i.test(prompt)) return palettes.ember
  if (/\b(teal|blue|turquoise)\b/i.test(prompt)) return palettes.tide
  if (/\b(green|spring|sage)\b/i.test(prompt)) return palettes.spring
  return palettes[fallback]
}

function chooseScene(prompt: string) {
  if (/\b(sea|ocean|coast|beach|shore|waves|lake|water)\b/i.test(prompt)) return 'water'
  if (/\b(forest|woods|trees|woodland|pine)\b/i.test(prompt)) return 'forest'
  if (/\b(desert|dunes|sand|mesa|canyon)\b/i.test(prompt)) return 'desert'
  return 'mountains'
}

function silhouette(context: CanvasRenderingContext2D, color: string, level: number, relief: number, round: boolean, random: () => number) {
  const points = Array.from({ length: 13 }, (_, index) => ({ x: index * size / 12, y: level - random() * relief }))
  context.fillStyle = color
  context.beginPath()
  context.moveTo(points[0].x, points[0].y)
  for (let index = 1; index < points.length; index++) {
    const point = points[index]
    const previous = points[index - 1]
    if (round) context.bezierCurveTo((point.x + previous.x) / 2, previous.y, (point.x + previous.x) / 2, point.y, point.x, point.y)
    else context.lineTo(point.x, point.y)
  }
  context.lineTo(size, size)
  context.lineTo(0, size)
  context.closePath()
  context.fill()
}

function renderImage(prompt: string, variant: Variant, frame: Frame) {
  const canvas = document.createElement('canvas')
  const { width, height } = frames[frame]
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Could not start a canvas renderer.')
  const scale = Math.max(width, height) / size
  context.setTransform(scale, 0, 0, scale, (width - size * scale) / 2, (height - size * scale) / 2)
  const random = randomFrom(variant.id + ' ' + prompt)
  const [high, low, light, distant, middle, near, ground] = choosePalette(prompt, variant.palette)
  const scene = chooseScene(prompt)
  const gradient = context.createLinearGradient(0, 0, 0, size * .76)
  gradient.addColorStop(0, high)
  gradient.addColorStop(1, low)
  context.fillStyle = gradient
  context.fillRect(0, 0, size, size)

  const orb = { x: 240 + random() * 544, y: 196 + random() * 120, radius: 65 + random() * 60 }
  const halo = context.createRadialGradient(orb.x, orb.y, orb.radius * .7, orb.x, orb.y, orb.radius * 2.3)
  halo.addColorStop(0, light + '75')
  halo.addColorStop(1, light + '00')
  context.fillStyle = halo
  context.fillRect(0, 0, size, size)
  context.beginPath()
  context.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2)
  context.fillStyle = light
  context.fill()

  const night = high === palettes.ink[0] || high === palettes.plum[0]
  context.fillStyle = light + (night ? 'a8' : '36')
  for (let index = 0; index < (night ? 66 : 19); index++) {
    const x = random() * size
    const y = 35 + random() * 400
    const radius = 1.1 + random() * (night ? 2.3 : 1.8)
    if (Math.hypot(x - orb.x, y - orb.y) < orb.radius + 18) continue
    context.beginPath()
    context.arc(x, y, radius, 0, Math.PI * 2)
    context.fill()
  }

  const rounded = scene === 'desert' || variant.id === 'color-wash'
  silhouette(context, distant, 631, rounded ? 170 : 236, rounded, random)
  silhouette(context, middle, 703, rounded ? 138 : 178, rounded, random)
  silhouette(context, near, 803, rounded ? 126 : 145, rounded, random)

  if (scene === 'water') {
    const water = context.createLinearGradient(0, 675, 0, size)
    water.addColorStop(0, middle)
    water.addColorStop(1, ground)
    context.fillStyle = water
    context.fillRect(0, 702, size, size - 702)
    context.lineWidth = 1.6
    context.lineCap = 'round'
    for (let index = 0; index < 105; index++) {
      const y = 707 + random() * 314
      const spread = 92 + (y - 700) * 1.2
      const x = index < 51 ? orb.x - spread * .5 + random() * spread : random() * size
      const length = 6 + random() * (25 + (y - 700) * .44)
      context.strokeStyle = index < 51 ? light + '7c' : distant + '58'
      context.beginPath()
      context.moveTo(x, y)
      context.lineTo(x + length, y)
      context.stroke()
    }
  } else {
    silhouette(context, ground, 923, rounded ? 88 : 126, true, random)
  }

  if (scene === 'forest') {
    for (let index = 0; index < 78; index++) {
      const x = random() * size
      const y = 790 + random() * 260
      const height = (25 + random() * 100) * ((y - 650) / 270)
      const width = height * .31
      context.fillStyle = y > 930 ? ground : near
      context.beginPath()
      context.moveTo(x, y - height)
      context.lineTo(x + width, y)
      context.lineTo(x - width, y)
      context.closePath()
      context.fill()
    }
  }

  context.fillStyle = '#fff5d92b'
  for (let index = 0; index < 1800; index++) context.fillRect(random() * size, random() * size, .6 + random() * 1.7, .7 + random() * 1.75)
  return canvas.toDataURL('image/png')
}

export function synthesizeLandscape(prompt: string, style: 'natural' | 'graphic' = 'natural') {
  return renderImage(prompt, variants[style === 'natural' ? 'basics-generate-image-google' : 'basics-generate-image-fal'], 'Square')
}

export default function ImagePreview({ slug }: { slug: string }) {
  return Object.hasOwn(variants, slug) ? <ImageWorkbench key={slug} slug={slug} variant={variants[slug]} /> : null
}

function ImageWorkbench({ slug, variant }: { slug: string; variant: Variant }) {
  const [prompt, setPrompt] = useState(variant.prompt)
  const [frame, setFrame] = useState<Frame>('Square')
  const [result, setResult] = useState<{ source: string; prompt: string; frame: Frame }>()
  const [status, setStatus] = useState('')
  const [pending, setPending] = useState(false)
  const request = useRef(0)
  const description = useId()
  const field = useId()
  useEffect(() => () => cancelAnimationFrame(request.current), [])

  function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const draft = prompt.trim()
    if (!draft || request.current) return
    setPending(true)
    setStatus('Creating local image…')
    request.current = requestAnimationFrame(() => {
      request.current = 0
      try {
        setResult({ source: renderImage(draft, variant, frame), prompt: draft, frame })
        setStatus('Image ready.')
      } catch {
        setStatus('The image could not be rendered. Try again.')
      } finally {
        setPending(false)
      }
    })
  }

  return <section aria-label={variant.title} className="fw-image-workbench" data-layout={variant.layout} data-style={variant.id}>
    <header className="fw-image-heading">
      <div className="fw-image-symbols" aria-hidden="true"><span>✧</span><span className="fw-image-mark" /><span>◉</span></div>
      <div><h3>{variant.title}</h3><p>{variant.description}</p></div>
    </header>
    <form className="fw-image-form" onSubmit={generate}>
      <label htmlFor={field}>Image prompt</label>
      <Textarea id={field} rows={3} maxLength={limit} value={prompt} aria-describedby={description}
        onChange={event => setPrompt(event.currentTarget.value)} placeholder="Describe a landscape, color, or time of day" />
      <div className="fw-image-controls">
        <label className="fw-image-frame" htmlFor={field + '-framing'}>Framing
          <select id={field + '-framing'} aria-label="Framing" value={frame}
            onChange={event => setFrame(event.currentTarget.value as Frame)}>
            {Object.keys(frames).map(option => <option key={option}>{option}</option>)}
          </select>
        </label>
        <span className="fw-image-count" aria-label={`${prompt.length} of ${limit} characters`}>{prompt.length.toLocaleString('en-US')} / {limit.toLocaleString('en-US')}</span>
        <Button type="submit" aria-label={pending ? 'Creating image' : 'Generate image'} disabled={!prompt.trim() || pending}><span aria-hidden="true">{pending ? '…' : '↑'}</span></Button></div>
    </form>
    <p id={description} className="fw-image-note">Procedural image rendered in your browser from landscape and color keywords.</p>
    <p role="status" className="fw-image-status">{status}</p>
    {result && <figure className="fw-image-result">
      <img src={result.source} alt={`Procedural illustration for “${result.prompt}”`} width={frames[result.frame].width} height={frames[result.frame].height} />
      <figcaption><span>{frames[result.frame].width} × {frames[result.frame].height} PNG</span>
        <a href={result.source} download={`fieldwork-${variant.id}.png`}>Download image</a></figcaption>
    </figure>}
    <MediaProvider slug={slug} initialText={variant.prompt}/>
  </section>
}
