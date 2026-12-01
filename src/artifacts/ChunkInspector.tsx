import { useState } from 'react'
import { Field, Workbench } from './ui'
import { chunkText } from './data'

const seed = 'At the edge of the orchard, a narrow bridge crosses the stream. The workshop opens every morning at eight. Volunteers take turns recording the water level and planting herbs along the path.'

export function ChunkInspector() {
  const [text, setText] = useState(seed)
  const [width, setWidth] = useState(72)
  return <Workbench><Field title="Source text" value={text} onChange={setText}/>
    <label>Maximum characters per chunk · {width}<input type="range" min="32" max="180" value={width} onChange={e=>setWidth(Number(e.target.value))}/></label>
    <div className="art-columns">{[false,true].map(aligned => {
      const chunks = chunkText(text, width, aligned)
      return <section key={String(aligned)}><strong>{aligned ? 'Word boundaries' : 'Fixed width'}</strong>
        <p>{chunks.length} chunks</p><ol>{chunks.map((chunk,i)=><li key={i}>{chunk}</li>)}</ol>
      </section>
    })}</div>
  </Workbench>
}
