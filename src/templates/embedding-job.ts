import { locatedPassages, type Source } from './knowledge-model.ts'
import { encodeValues, gatewayEncoder, hashDimensions, localEncoder, validVector } from './passage-embeddings.ts'
import { maxIndexBytes, type Coordinate, type VectorArchive } from './portable-index.ts'

export const embeddingJobKey = 'fieldwork.rag.embedding-job.v1'
export type EmbeddingJob = {
  id:string; name:string; encoder:string; sources:Source[]; batchSize:number; dimensions:number; completed:Coordinate[][]
}
export function rowsFor(sources:Source[]) {
  return sources.flatMap((s,source)=>locatedPassages(s).map((p,passage)=>({...p,passage,source})))
}
export function newJob(name:string,sources:Source[],encoder:string,batchSize:number):EmbeddingJob {
  if (!name.trim() || !sources.length || !rowsFor(sources).length) throw new Error('Choose at least one source with text.')
  if (new Set(sources.map(s=>s.name)).size!==sources.length) throw new Error('Use unique source names.')
  if (encoder!==localEncoder && !gatewayEncoder(encoder)) throw new Error('Enter a Gateway provider/model identifier.')
  if (![1,2,4].includes(batchSize)) throw new Error('Select a supported batch size.')
  return {id:crypto.randomUUID(),name:name.trim(),encoder,sources,batchSize,dimensions:0,completed:[]}
}
export function savedJob():EmbeddingJob|null {
  const raw=localStorage.getItem(embeddingJobKey)
  if (!raw) return null
  const job:EmbeddingJob=JSON.parse(raw)
  if (!job || typeof job.id!=='string' || !Array.isArray(job.sources) || !Array.isArray(job.completed) || ![1,2,4].includes(job.batchSize))
    throw new Error('The saved embedding checkpoint cannot be read.')
  return job
}
export function checkpoint(next:EmbeddingJob, previous:EmbeddingJob|null) {
  const current=savedJob()
  if (current?.id !== previous?.id || current?.completed.length !== previous?.completed.length)
    throw new Error('Another tab updated the checkpoint. Reopen this builder to continue.')
  const text=JSON.stringify(next)
  if (new Blob([text]).size>maxIndexBytes) throw new Error('This checkpoint exceeds 4 MiB. Use a smaller corpus.')
  try { localStorage.setItem(embeddingJobKey,text) }
  catch { throw new Error('Could not save this batch to browser storage. Earlier completed batches are preserved.') }
}
export async function nextBatch(job:EmbeddingJob,signal:AbortSignal,encode=encodeValues):Promise<EmbeddingJob> {
  signal.throwIfAborted()
  const rows=rowsFor(job.sources)
  const start=job.completed.length
  const values=rows.slice(start,start+job.batchSize).map(p=>p.sentence)
  if (!values.length) return job
  if (gatewayEncoder(job.encoder)) {
    while (values.length>1 && new Blob([JSON.stringify({encoder:job.encoder,values})]).size>32768) values.pop()
    if (new Blob([JSON.stringify({encoder:job.encoder,values})]).size>32768) throw new Error('A passage exceeds the Gateway request limit. Split the source text before starting.')
  }
  const embeddings=await encode(job.encoder,values,signal)
  signal.throwIfAborted()
  const dimensions=job.dimensions || (job.encoder===localEncoder ? hashDimensions : embeddings[0]?.length)
  if (embeddings.length!==values.length || !embeddings.every(v=>validVector(v,dimensions)))
    throw new Error('The embedding dimensions changed. The last saved batch is intact.')
  const sparse=embeddings.map(v=>v.flatMap((n,i):Coordinate[]=>n===0?[]:[[i,n]]))
  return {...job,dimensions,completed:[...job.completed,...sparse]}
}
export function jobArchive(job:EmbeddingJob):VectorArchive {
  const rows=rowsFor(job.sources)
  if (!job.dimensions || rows.length!==job.completed.length) throw new Error('Finish embedding all passages before exporting.')
  return {format:'fieldwork-rag-index/2',encoder:job.encoder,metric:'cosine',chunking:'source-lines-and-sentences/1',
    dimensions:job.dimensions,name:job.name,sources:job.sources,
    chunks:rows.map(({source,passage,location},i)=>({source,passage,location,coordinates:job.completed[i]}))}
}
