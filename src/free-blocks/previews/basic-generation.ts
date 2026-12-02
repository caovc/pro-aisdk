import { APICallError, generateText, jsonSchema, NoObjectGeneratedError, Output, streamText, type LanguageModel } from 'ai'

export interface Recipe {name:string;ingredients:string[];instructions:string}
export interface Menu {cocktails:Recipe[]}
export type Mode='generate-text'|'stream-text'|'generate-object'|'stream-object'
export type ModelProfile='default'|'openai'|'anthropic'|'google'
export type Frame={type:'delta';text:string}|{type:'partial';rows:Partial<Recipe>[]}|
  {type:'menu';menu:Menu}|{type:'text';text:string}|{type:'error';message:string}

const object=(value:unknown):value is Record<string,unknown>=>Boolean(value)&&typeof value==='object'&&!Array.isArray(value)
export function isMenu(value:unknown):value is Menu {
  return object(value)&&Object.keys(value).length===1&&Array.isArray(value.cocktails)&&value.cocktails.every(row=>
    object(row)&&Object.keys(row).length===3&&typeof row.name==='string'&&Array.isArray(row.ingredients)&&
    row.ingredients.every(i=>typeof i==='string')&&typeof row.instructions==='string')
}
export const menuSchema=jsonSchema<Menu>({
  type:'object',properties:{cocktails:{type:'array',items:{type:'object',
    properties:{name:{type:'string'},ingredients:{type:'array',items:{type:'string'}},instructions:{type:'string'}},
    required:['name','ingredients','instructions'],additionalProperties:false}}},required:['cocktails'],additionalProperties:false,
},{validate(value){return isMenu(value)?{success:true,value}:{success:false,error:new Error('Each recipe needs a name, ingredients and instructions.')}}})
export function partialRecipes(value:unknown):Partial<Recipe>[] {
  if(!object(value)||!Array.isArray(value.cocktails))return []
  return value.cocktails.filter(object).map(row=>({
    ...(typeof row.name==='string'?{name:row.name}:{}),
    ...(Array.isArray(row.ingredients)?{ingredients:row.ingredients.filter((v):v is string=>typeof v==='string')}:{}),
    ...(typeof row.instructions==='string'?{instructions:row.instructions}:{}),
  }))
}
export function basicFailure(error:unknown) {
  if(NoObjectGeneratedError.isInstance(error))return 'The final menu failed schema validation. Revise the prompt and retry.'
  if(APICallError.isInstance(error)) {
    if(error.statusCode===401||error.statusCode===403)return 'The provider rejected the server credential. Check Gateway access and retry.'
    if(error.statusCode===429)return 'The provider rate limit was reached. Retry later.'
  }
  return 'Generation was interrupted. Retry the request or check the server model.'
}
export async function* generateBasics(mode:Mode,model:LanguageModel,prompt:string,signal:AbortSignal):AsyncGenerator<Frame> {
  const options={model,prompt,abortSignal:signal,maxRetries:0,maxOutputTokens:1800}
  if(mode==='generate-text') {
    const result=await generateText(options);signal.throwIfAborted()
    yield {type:'text',text:result.text}
  } else if(mode==='stream-text') {
    const result=streamText({...options,onError:()=>{}})
    let text=''
    for await(const part of result.fullStream) {
      signal.throwIfAborted()
      if(part.type==='error')throw part.error
      if(part.type==='abort')throw new Error('Interrupted stream')
      if(part.type==='text-delta'){text+=part.text;yield {type:'delta',text:part.text}}
    }
    if(await result.finishReason==='error')throw new Error('Provider stream failed')
    yield {type:'text',text}
  } else {
    const structured={...options,output:Output.object({schema:menuSchema}),system:'Return a menu of alcohol-free drinks matching the brief.'}
    if(mode==='generate-object') {
      const result=await generateText(structured);signal.throwIfAborted()
      yield {type:'menu',menu:result.output}
    } else {
      let streamError:unknown
      const result=streamText({...structured,onError:({error})=>{streamError=error}})
      for await(const part of result.partialOutputStream) {
        signal.throwIfAborted()
        yield {type:'partial',rows:partialRecipes(part)}
      }
      if(streamError)throw streamError
      const menu=await result.output;signal.throwIfAborted()
      yield {type:'menu',menu}
    }
  }
}

export async function* gatewayBasics(mode:Mode,profile:ModelProfile,prompt:string,signal:AbortSignal):AsyncGenerator<Frame> {
  const response=await fetch('/api/chat/basics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode,profile,prompt}),signal})
  if(!response.ok)throw new Error(response.status===503?'Configure the selected Gateway model and server credential, then retry.':'The local generation service rejected the request ('+response.status+').')
  if(!response.body||!response.headers.get('content-type')?.includes('application/x-ndjson'))throw new Error('Start the local API to use a Gateway model.')
  const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
  let pending='',complete=false
  try{
    for(;;){
      const part=await reader.read();if(part.done)break
      pending+=part.value
      for(let end=pending.indexOf('\n');end>=0;end=pending.indexOf('\n')){
        const line=pending.slice(0,end);pending=pending.slice(end+1)
        let event:unknown
        try{event=JSON.parse(line)}catch{throw new Error('The generation service sent an invalid frame. Retry the request.')}
        if(!object(event)||complete)throw new Error('The generation service sent an unexpected frame.')
        if(event.type==='error'&&typeof event.message==='string')throw new Error(event.message)
        if(event.type==='menu'&&mode.endsWith('object')&&isMenu(event.menu)){
          complete=true;yield {type:'menu',menu:event.menu}
        }else if(event.type==='text'&&mode.endsWith('text')&&typeof event.text==='string'){
          complete=true;yield {type:'text',text:event.text}
        }else if(event.type==='delta'&&mode==='stream-text'&&typeof event.text==='string'){
          yield {type:'delta',text:event.text}
        }else if(event.type==='partial'&&mode==='stream-object'&&Array.isArray(event.rows)){
          yield {type:'partial',rows:partialRecipes({cocktails:event.rows})}
        }else throw new Error('The generation service returned an invalid result. Retry the request.')
      }
    }
    if(pending.trim()||!complete)throw new Error('The response ended before the final result. Retry to start a new request.')
  } finally {await reader.cancel().catch(()=>{});reader.releaseLock()}
}
