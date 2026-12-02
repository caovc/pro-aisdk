import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useId, useRef, useState } from 'react'
import { synthesizeLandscape } from '../free-blocks/previews/images'
import { downloadPhoto, gradeFromInstruction, gradePhoto, lake, lakeAlt } from '../image-interactions/photo'
import { Controls, ImageDesk, Status } from '../image-interactions/surface'
import { mergePhotos, readImage, type MergeMode } from './tools'
import './media.css'

const sceneIdeas = ['An amber desert at sunset', 'A teal beach at dawn', 'A moonlit pine forest', 'A soft spring mountain scene']

function PromptForm({ label, value, onChange, action, disabled, onRun }: { label: string; value: string; onChange: (value: string) => void;
  action: string; disabled?: boolean; onRun: () => void }) {
  const id = useId()
  return <form className="fwi-form" onSubmit={event => { event.preventDefault(); if (!disabled && value.trim()) onRun() }}>
    <label htmlFor={id}>{label}</label><div className="fwi-controls">
      <Input id={id} value={value} maxLength={240} onChange={event => onChange(event.currentTarget.value)} />
      <Button className="fwi-primary" type="submit" disabled={disabled || !value.trim()}>{action}</Button>
    </div>
  </form>
}

export function GenerateScene({ workbench = 'preset' }: { workbench?: 'preset' | 'prompt' }) {
  const guided = workbench === 'preset'
  const [prompt, setPrompt] = useState(guided ? sceneIdeas[1] : sceneIdeas[0])
  const [image, setImage] = useState<{ source: string; prompt: string }>()
  const [status, setStatus] = useState('')
  function generate() {
    try {
      setImage({ source: synthesizeLandscape(prompt.trim(), guided ? 'natural' : 'graphic'), prompt: prompt.trim() })
      setStatus('Local illustration ready.')
    } catch { setStatus('The illustration could not be rendered.') }
  }
  return <ImageDesk className={'fwm-media ' + (guided ? 'fwm-scenes' : 'fwm-prompt-studio')} title={guided ? 'Landscape sampler' : 'Image prompt studio'}>
    {!guided && <p className="fwm-instruction">Choose an example or write a landscape prompt. The browser draws a procedural illustration.</p>}
    {guided || image ? <figure className="fwm-figure">
      <img src={image?.source ?? lake} alt={image ? `Local illustration for ${image.prompt}` : lakeAlt} width={image ? 1024 : 1536} height="1024" />
      {image && <figcaption>{image.prompt}<Button variant="outline" type="button" onClick={() => downloadPhoto(image.source, 'fieldwork-landscape.png')}>Download illustration</Button></figcaption>}
    </figure> : null}
    <Controls label="Prompt ideas">{sceneIdeas.map(idea => <Button variant="ghost" type="button" key={idea} aria-pressed={prompt === idea}
      onClick={() => setPrompt(idea)}>{idea}</Button>)}</Controls>
    <PromptForm label="Image prompt" value={prompt} onChange={setPrompt} action="Create illustration" onRun={generate} />
    {guided && <p className="fwm-instruction">Presets and your own prompts generate local landscape variations.</p>}
    <Status>{status}</Status>
  </ImageDesk>
}

export function EditScene() {
  const [original, setOriginal] = useState(lake)
  const [current, setCurrent] = useState(lake)
  const [instruction, setInstruction] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  async function edit() {
    const grade = gradeFromInstruction(instruction)
    if (!grade) { setStatus('Use warm, cool, brighter, misty or grayscale.'); return }
    setBusy(true)
    try { setCurrent(await gradePhoto(current, grade)); setStatus(`${grade.name} applied to the current image.`) }
    catch { setStatus('The image could not be edited.') }
    finally { setBusy(false) }
  }
  return <ImageDesk className="fwm-media fwm-edit" title="Image treatment desk">
    <div className="fwm-two-up">{[{ name: 'Original', source: original }, { name: 'Current', source: current }].map(image =>
      <figure key={image.name} className="fwm-figure"><figcaption>{image.name}</figcaption><img src={image.source}
        alt={`${image.name} photo`} width="1536" height="1024" /></figure>)}</div>
    <Controls label="Image treatment ideas">{['Warm sunrise', 'Cool light', 'Clear and brighter', 'Soft mist', 'Grayscale'].map(idea =>
      <Button variant="ghost" key={idea} type="button" aria-pressed={idea === instruction} onClick={() => setInstruction(idea)}>{idea}</Button>)}</Controls>
    <PromptForm label="Describe a local edit" value={instruction} onChange={setInstruction} action="Apply treatment" disabled={busy} onRun={() => { void edit() }} />
    <Controls label="Image controls">
      <label className="fwm-file">Replace original<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={async event => {
        const file = event.currentTarget.files?.[0]
        event.currentTarget.value = ''
        if (!file) return
        setBusy(true)
        try { const source = await readImage(file); setOriginal(source); setCurrent(source); setStatus('Local original loaded.') }
        catch (error) { setStatus((error as Error).message) }
        finally { setBusy(false) }
      }} /></label>
      <Button variant="outline" type="button" disabled={busy || current === original} onClick={() => { setCurrent(original); setStatus('Restored the original.') }}>Revert</Button>
      <Button variant="outline" type="button" disabled={busy || current === original} onClick={() => downloadPhoto(current, 'fieldwork-treatment.png')}>Download current</Button>
    </Controls>
    <Status>{status}</Status>
  </ImageDesk>
}

type ImagePair = [string?, string?]
const mergeModes: MergeMode[] = ['Side by side', 'Blend', 'Inset']

export function MergeScenes() {
  const [sources, setSources] = useState<ImagePair>([])
  const [mode, setMode] = useState<MergeMode>('Side by side')
  const [result, setResult] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)
  const sequence = useRef([0, 0])
  function setSource(index: number, source?: string) {
    setSources(previous => index === 0 ? [source, previous[1]] : [previous[0], source]); setResult('')
  }
  async function merge() {
    if (!sources[0] || !sources[1]) return
    setLoading(true)
    try { setResult(await mergePhotos([sources[0], sources[1]], mode)); setStatus(`${mode} composition ready.`) }
    catch { setStatus('The two images could not be composed.') }
    finally { setLoading(false) }
  }
  return <ImageDesk className="fwm-media fwm-merge" title="Merge two images">
    <div className="fwm-two-up">{[0, 1].map(index => <section key={index} aria-label={`Image ${index + 1}`} className="fwm-slot">
      <h4>Image {index + 1}</h4>
      {sources[index] ? <img src={sources[index]} alt={`Source image ${index + 1}`} width="1024" height="1024" /> : <p>Upload or generate a source.</p>}
      <Controls label={`Image ${index + 1} actions`}>
        <label className="fwm-file">Upload image {index + 1}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={loading}
          onChange={async event => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (!file) return
            setLoading(true)
            try { setSource(index, await readImage(file)); setStatus(`Image ${index + 1} loaded.`) }
            catch (error) { setStatus((error as Error).message) }
            finally { setLoading(false) }
          }} /></label>
        <Button variant="outline" type="button" disabled={loading} onClick={() => {
          try { setSource(index, synthesizeLandscape(sceneIdeas[(index + sequence.current[index] * 2) % sceneIdeas.length], index ? 'natural' : 'graphic')); sequence.current[index]++; setStatus(`Image ${index + 1} generated locally.`) }
          catch { setStatus('The source could not be rendered.') }
        }}>Generate image {index + 1}</Button>
        {sources[index] && <Button variant="outline" type="button" disabled={loading} onClick={() => setSource(index)}>Clear image {index + 1}</Button>}
      </Controls>
    </section>)}</div>
    {sources[0] && sources[1] && <Controls label="Merge controls">
      {mergeModes.map(item => <Button variant="ghost" key={item} type="button" disabled={loading} aria-pressed={mode === item}
        onClick={() => { setMode(item); setResult('') }}>{item}</Button>)}
      <Button variant="outline" type="button" disabled={loading} onClick={() => { setSources([sources[1], sources[0]]); setResult('') }}>Swap images</Button>
      <Button variant="outline" type="button" className="fwi-primary" disabled={loading} onClick={() => { void merge() }}>Merge images</Button>
    </Controls>}
    {result && <figure className="fwm-figure"><img src={result} alt={`${mode} composition of the two sources`} width="1200" height="800" />
      <figcaption>{mode} · 1200 × 800 PNG<Button variant="outline" type="button" onClick={() => downloadPhoto(result, 'fieldwork-merge.png')}>Download merge</Button></figcaption></figure>}
    <Status>{status}</Status>
  </ImageDesk>
}
