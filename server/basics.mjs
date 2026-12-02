import { once } from 'node:events'
import { basicFailure,generateBasics } from '../src/free-blocks/previews/basic-generation.ts'

export async function sendBasics(body,models,res,signal) {
  const sendError=(status,message)=>{res.writeHead(status,{'Content-Type':'text/plain','Cache-Control':'no-store'});res.end(message)}
  if(!['generate-text','stream-text','generate-object','stream-object'].includes(body?.mode) ||
    !['default','openai','anthropic','google'].includes(body.profile) || typeof body.prompt!=='string'||!body.prompt.trim()||body.prompt.length>4000)
    return sendError(400,'Choose a supported mode and model profile, and enter a prompt of up to 4,000 characters.')
  const model=models[body.profile]
  if(!model)return sendError(503,'Configure the selected Gateway model on the server.')
  res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store','X-Accel-Buffering':'no'})
  res.flushHeaders()
  try {
    for await(const event of generateBasics(body.mode,model,body.prompt.trim(),signal)) {
      signal.throwIfAborted()
      if(!res.write(JSON.stringify(event)+'\n'))await once(res,'drain',{signal})
    }
  } catch(error) {
    if(!res.destroyed)res.write(JSON.stringify({type:'error',message:signal.aborted?'The generation deadline was reached. Retry the request.':basicFailure(error)})+'\n')
  }
  if(!res.destroyed)res.end()
}
