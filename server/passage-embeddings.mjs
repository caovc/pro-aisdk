import { createGateway, embedMany } from 'ai'

export function configuredEmbedding() {
  const id=process.env.RAG_EMBEDDING_MODEL, apiKey=process.env.AI_GATEWAY_API_KEY
  return id && apiKey ? {encoder:'gateway:'+id,model:createGateway({apiKey}).embeddingModel(id)} : null
}
export async function sendEmbeddings(body,service,res,signal) {
  const send=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value))}
  if (!service) return send(503,{error:'Configure an embedding model.'})
  if (service.encoder!==body?.encoder) return send(409,{error:'Configured vector space differs.'})
  if (!Array.isArray(body.values) || !body.values.length || body.values.length>4 ||
    !body.values.every(v=>typeof v==='string' && v.trim())) return send(400,{error:'Send one to four nonempty passages.'})
  try {
    const result=await embedMany({model:service.model,values:body.values,maxRetries:0,abortSignal:signal})
    if (!res.destroyed) send(200,{encoder:service.encoder,embeddings:result.embeddings})
  } catch { if (!res.destroyed) send(502,{error:'The embedding provider could not complete this batch.'}) }
}
