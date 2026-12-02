import {catalog} from '../../server/lifecycle-tools.mjs'

export type StreamFault='none'|'truncate'|'malformed'
export const localLifecycle='/api/chat/tool-lifecycle'
async function request(url:string,body:object,signal?:AbortSignal){
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',body:JSON.stringify(body),signal})
  if(!response.ok)throw new Error('Tool service returned HTTP '+response.status+'.')
  return response
}

export async function* receiveDeltas(url:string,label:string,size:number,fault:StreamFault,signal?:AbortSignal){
  const response=await request(url,{op:'stream',label,size,fault},signal)
  if(!response.body||!response.headers.get('content-type')?.startsWith('application/x-ndjson'))throw new Error('Start the local tool service to read its HTTP stream.')
  const reader=response.body.pipeThrough(new TextDecoderStream('utf-8',{fatal:true})).getReader()
  let buffer='',ended=false,length=0
  try{
    while(true){
      const {value,done}=await reader.read()
      if(done)break
      length+=value.length
      if(length>16000)throw new Error('Tool stream exceeds its size limit.')
      buffer+=value
      for(let p=buffer.indexOf('\n');p>=0;p=buffer.indexOf('\n')){
        const line=buffer.slice(0,p);buffer=buffer.slice(p+1)
        let frame
        try{frame=JSON.parse(line)}catch{throw new Error('Invalid JSON frame in the tool stream.')}
        if(ended)throw new Error('Unexpected frame after the end of the tool stream.')
        if(frame?.end===true)ended=true
        else if(typeof frame?.delta==='string')yield frame.delta
        else throw new Error('Unknown tool input frame.')
      }
    }
    if(!ended||buffer)throw new Error('Tool stream ended before the final frame.')
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
}

export async function registeredTools(url:string,signal?:AbortSignal){
  const data=await (await request(url,{op:'catalog'},signal)).json()
  if(!Array.isArray(data?.tools))throw new Error('The tool catalog is unavailable.')
  return data.tools.filter((item:{name:keyof typeof catalog;field:string})=>item && Object.hasOwn(catalog,item.name)&&catalog[item.name]===item.field).map((item:{name:keyof typeof catalog})=>item.name) as (keyof typeof catalog)[]
}
export async function executeRegistered(url:string,name:string,input:unknown,signal?:AbortSignal){
  const data=await (await request(url,{op:'execute',name,input},signal)).json()
  if(typeof data.output!=='string'&&typeof data.output!=='number')throw new Error('The registered tool returned an invalid result.')
  return data.output as string|number
}
