import {setTimeout as delay} from 'node:timers/promises'
import {catalog,transformLabel} from './lifecycle-tools.mjs'

export async function sendLifecycle(body,res,signal){
  function json(status,data){
    res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
    res.end(JSON.stringify(data))
  }
  if(body?.op==='catalog')return json(200,{tools:Object.entries(catalog).map(([name,field])=>({name,field}))})
  if(body?.op==='execute'){
    try{return json(200,{output:transformLabel(body.name,body.input)})}
    catch(error){return json(400,{error:error.message})}
  }
  const {label,size,fault='none'}=body??{}
  if(body?.op!=='stream'||typeof label!=='string'||!label.trim()||label.length>100||!Number.isInteger(size)||size<1||size>64
    ||!['none','truncate','malformed'].includes(fault))return json(400,{error:'Choose a label, a chunk length from 1 to 64 and a supported stream mode.'})
  const input=JSON.stringify({label})
  const chars=Array.from(input)
  res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store','X-Accel-Buffering':'no'})
  res.flushHeaders()
  for(let i=0;i<chars.length;i+=size){
    await delay(85,undefined,{signal})
    const bytes=Buffer.from(JSON.stringify({delta:chars.slice(i,i+size).join('')})+'\n')
    // Split even a multibyte code point across writes; HTTP reads and tool deltas need not align.
    const unicode=bytes.findIndex(byte=>byte>=0xc0)
    const split=unicode>=0?unicode+1:Math.max(1,Math.floor(bytes.length/2))
    res.write(bytes.subarray(0,split))
    await delay(8,undefined,{signal})
    res.write(bytes.subarray(split))
    if(fault==='truncate')return res.end()
    if(fault==='malformed')return res.end('{"delta":\n')
  }
  res.end('{"end":true}\n')
}
