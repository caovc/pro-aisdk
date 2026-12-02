import type { EmbeddingModel } from 'ai'
import type { PassageIndex, Passage } from './knowledge-model.ts'

export const localEncoder = 'fieldwork/token-hash-256-v1'
export const hashDimensions = 256
export const gatewayEncoder = (id: string) => /^gateway:[a-z0-9-]+\/[a-z0-9._:-]+$/i.test(id)
export const localService = () => typeof location !== 'undefined' && ['localhost','127.0.0.1','[::1]'].includes(location.hostname)

function hashWords(text: string) {
  const coordinates = Array<number>(hashDimensions).fill(0)
  for (const term of text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
    let hash = 2166136261
    for (const ch of term) hash = Math.imul(hash ^ ch.codePointAt(0)!, 16777619)
    coordinates[(hash >>> 0) % hashDimensions] += hash < 0 ? -1 : 1
  }
  return coordinates
}

export const offlineEmbeddingModel: EmbeddingModel = {
  specificationVersion:'v3', provider:'fieldwork', modelId:localEncoder, maxEmbeddingsPerCall:4, supportsParallelCalls:false,
  async doEmbed({values,abortSignal}) {
    abortSignal?.throwIfAborted()
    return { embeddings:values.map(hashWords), warnings:[] }
  },
}

export function validVector(value: unknown, dimensions?: number): value is number[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 4096 && (dimensions === undefined || value.length === dimensions)
    && value.every(n=>typeof n==='number' && Number.isFinite(n) && Math.abs(n)<=1e6)
}

export async function encodeValues(encoder:string, values:string[], signal:AbortSignal):Promise<number[][]> {
  if (encoder === localEncoder) {
    const {embedMany} = await import('ai')
    return (await embedMany({model:offlineEmbeddingModel,values,maxRetries:0,abortSignal:signal})).embeddings
  }
  if (!gatewayEncoder(encoder) || !localService()) throw new Error('Use the local Gateway configured for this index’s embedding model.')
  const response = await fetch('/api/chat/embeddings',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({encoder,values}),signal})
  if (!response.ok) throw new Error(response.status===409 ? 'The Gateway model differs from the index encoder.' :
    response.status===503 ? 'Configure RAG_EMBEDDING_MODEL and AI_GATEWAY_API_KEY on the local server.' :
    'The embedding service could not complete this batch.')
  const reply = await response.json()
  if (reply.encoder!==encoder || !Array.isArray(reply.embeddings) || reply.embeddings.length!==values.length ||
    !reply.embeddings.every((v:unknown)=>validVector(v))) throw new Error('The embedding service returned incompatible vectors.')
  return reply.embeddings
}

export function rankEncoded(index:PassageIndex, query:number[], filter:string):Passage[] {
  const norm=Math.sqrt(query.reduce((sum,n)=>sum+n*n,0))
  if (!norm) return []
  return index.vectors.filter(v=>!filter || v.source===filter).map(({sentence,source,location,index,vector,norm:rowNorm})=>{
    let dot=0
    for (const [axis,value] of vector) dot+=query[Number(axis)]*value
    return {sentence,source,location,index,matches:[],similarity:rowNorm?dot/(norm*rowNorm):0}
  }).filter(v=>v.similarity>0).sort((a,b)=>b.similarity-a.similarity).slice(0,3)
}
