import { useRef, useState, type FormEvent } from 'react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { Artifact } from './surface'
import { AssistantDraft } from './assistant-draft'
import { saveFile, wordDocument } from './files'
import { wordBlocks, wordRuns, type WordImage } from './word-layout'

const starters = ['Plan a community seed exchange', 'Summarize a field visit', 'Prepare a volunteer handoff']
function draftBrief(brief: string) {
  return {title:brief.split('\n')[0].slice(0,85),body:[
    '# Overview',brief,'','# Working plan',
    '| Stage | Deliverable |','| --- | --- |','| Preparation | Confirm scope and participants |','| Review | Record the outcome and next action |',
    '','**Next step**','- Assign a reviewer and confirm the date.',
  ].join('\n')}
}
type Illustration = WordImage & { src: string }
type Draft = {title:string;body:string;image?:Illustration}
const rich = (text:string) => wordRuns(text).map((run,i) => run.bold ? <strong key={i}>{run.text}</strong> : run.text)

async function readIllustration(file: File): Promise<Illustration> {
  if (!['image/png','image/jpeg'].includes(file.type) || file.size > 8_000_000) throw new Error('Choose a PNG or JPEG up to 8 MB.')
  const image = await createImageBitmap(file)
  try {
    const scale = Math.min(1, 1600 / Math.max(image.width,image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1,Math.round(image.width * scale))
    canvas.height = Math.max(1,Math.round(image.height * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Image preview is unavailable.')
    ctx.drawImage(image,0,0,canvas.width,canvas.height)
    const blob = await new Promise<Blob>((resolve,reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Could not encode the illustration.')),'image/png'))
    return {bytes:new Uint8Array(await blob.arrayBuffer()),width:canvas.width,height:canvas.height,caption:file.name,src:canvas.toDataURL('image/png')}
  } finally {image.close()}
}

export function WordArtifact() {
  const [brief,setBrief] = useState('')
  const [draft,setDraft] = useState<Draft>(() => draftBrief(starters[0]))
  const [preview,setPreview] = useState<Draft>()
  const [showEditor,setShowEditor] = useState(false)
  const [error,setError] = useState('')
  const [loading,setLoading] = useState(false)
  const version = useRef(0)
  async function attach(file?:File) {
    const current = ++version.current
    setError('')
    if (!file) {setLoading(false);setDraft(old => ({...old,image:undefined}));return}
    setLoading(true)
    try { const image = await readIllustration(file); if (version.current === current) setDraft(old => ({...old,image})) }
    catch (failure) { if (version.current === current) setError(failure instanceof Error ? failure.message : 'Could not read the image.') }
    finally { if (version.current === current) setLoading(false) }
  }
  function generate(e:FormEvent) {
    e.preventDefault()
    if (!brief.trim()) return
    const next = {...draftBrief(brief.trim()),image:draft.image}
    setDraft(next);setPreview(next)
  }
  return <Artifact title="Word document builder" workspace><div className="fwt-word-workspace">
    <section className="fwt-word-request" aria-label="Document request"><div className="fwt-word-intro"><strong>Prepare a Word document</strong><p>Start with a short brief or edit your own draft.</p></div>
      <div className="fwt-word-starters">{starters.map(text => <Button key={text} size="sm" variant="outline" onClick={() => setBrief(text)}>{text}</Button>)}</div>
      <form className="fwt-word-compose" onSubmit={generate}><Input aria-label="Document brief" placeholder="Describe your document…" value={brief} maxLength={2500} onChange={e => setBrief(e.target.value)}/><Button size="sm" type="submit" disabled={!brief.trim()}>Generate</Button></form>
      <details open={showEditor} onToggle={e => setShowEditor(e.currentTarget.open)}><summary>Edit document draft</summary><form className="fwt-form" onSubmit={e=>{e.preventDefault();if (draft.title.trim() && draft.body.trim()) setPreview({...draft,title:draft.title.trim(),body:draft.body.trim()})}}>
        <label>Document title<Input maxLength={85} value={draft.title} onChange={e => setDraft({...draft,title:e.target.value})}/></label>
        <label>Draft notes<Textarea aria-label="Draft notes" rows={7} maxLength={30000} value={draft.body} onChange={e => setDraft({...draft,body:e.target.value})}/></label>
        <small>Use # for headings, **bold** for emphasis, a Markdown table, or ---page--- on its own line for a page break.</small>
        <label>Illustration<Input type="file" accept="image/png,image/jpeg" onChange={e => {const file = e.target.files?.[0]; e.target.value = ''; void attach(file)}}/></label>
        {draft.image && <><label>Image caption<Input maxLength={160} value={draft.image.caption} onChange={e=>setDraft({...draft,image:{...draft.image!,caption:e.target.value}})}/></label><Button size="sm" variant="ghost" onClick={()=>void attach()}>Remove illustration</Button></>}
        {error && <p role="alert">{error}</p>}
        <Button size="sm" type="submit" disabled={loading || !draft.title.trim() || !draft.body.trim()}>Build document</Button>
      </form></details>
      <AssistantDraft instruction="Draft a Word document body for the user's brief. You may use Markdown headings, emphasis, bullets and tables." apply={body=>{setDraft({...draft,body:body.slice(0,30000)});setShowEditor(true)}}/>
    </section>
    <section className="fwt-word-paper" aria-label="Word preview"><header><strong>Word document</strong><Button size="sm" variant="outline" disabled={!preview} onClick={()=>preview && saveFile('briefing.docx',wordDocument(preview.title,preview.body,preview.image))}>Download DOCX</Button></header>
      {preview ? <article><h4>{preview.title}</h4>{wordBlocks(preview.body).map((block,i) => {
        if (block.kind==='page') return <hr key={i} aria-label="Page break"/>
        if (block.kind==='table') return <div className="fwt-word-table" key={i}><table><tbody>{block.rows.map((cells,j)=><tr key={j}>{cells.map((cell,k)=>j ? <td key={k}>{rich(cell)}</td> : <th key={k} scope="col">{rich(cell)}</th>)}</tr>)}</tbody></table></div>
        if (block.kind==='heading') return <h5 key={i}>{rich(block.text)}</h5>
        return block.text && <p key={i}>{block.kind==='bullet' && '• '}{rich(block.text)}</p>
      })}{preview.image && <figure><img src={preview.image.src} alt={preview.image.caption}/><figcaption>{preview.image.caption}</figcaption></figure>}</article>
      : <div className="fwt-word-empty">Your document preview will appear here.</div>}
    </section>
  </div></Artifact>
}
