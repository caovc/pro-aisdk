import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { copyFile, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { chromium } from 'playwright-core'

const run=promisify(execFile)
const fixture=dirname(fileURLToPath(import.meta.url))
const root=resolve(fixture,'../..')
const site=process.env.SMOKE_SITE_URL || process.argv[2]
const all=['basics-generate-text','basics-stream-text','basics-stream-object','basics-generate-object-openai','basics-generate-object-claude','basics-generate-object-google']
const selected=process.argv.slice(3)
const slugs=selected.length?selected:all
assert.ok(slugs.every(slug=>all.includes(slug)))
const temporary=await mkdtemp(join(tmpdir(),'fieldwork-basics-next-'))
const modules=process.env.BASICS_HOST_MODULES || join(temporary,'deps','node_modules')
const ui=JSON.parse(await readFile(join(fixture,'shadcn-sources.json'),'utf8'))
const write=async(file,contents)=>{await mkdir(dirname(file),{recursive:true});await writeFile(file,contents)}
const env={
  ...process.env,
  NODE_ENV:'development',
  NEXT_TELEMETRY_DISABLED:'1',
  RAYON_NUM_THREADS:'2',
  npm_config_cache:process.env.npm_config_cache || join(temporary,'npm-cache'),
}
const recipe={cocktails:[{name:'Studio spritz',ingredients:['Lime','Soda'],instructions:'Finish with the chilled soda.'}]}
const outputText='Cedar proofs are ready.'
const usage={inputTokens:{total:12,noCache:12,cacheRead:0,cacheWrite:0},outputTokens:{total:7,text:7,reasoning:0}}
const finishReason={unified:'stop',raw:'stop'}
const observed=[]
let release
let partialProof=false
const provider=createServer(async(req,res)=>{
  if(req.url!=='/language-model'){res.writeHead(404);res.end();return}
  const chunks=[]
  for await(const chunk of req)chunks.push(chunk)
  const body=JSON.parse(Buffer.concat(chunks))
  const structured=body.responseFormat?.type==='json'
  const streaming=req.headers['ai-language-model-streaming']==='true'
  observed.push({body,model:req.headers['ai-language-model-id'],streaming,structured})
  const text=structured?JSON.stringify(recipe):outputText
  if(!streaming){
    res.writeHead(200,{'Content-Type':'application/json'})
    res.end(JSON.stringify({content:[{type:'text',text}],usage,finishReason,warnings:[]}))
    return
  }
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache'})
  const part=(data)=>res.write('data: '+JSON.stringify(data)+'\n\n')
  part({type:'stream-start',warnings:[]});part({type:'text-start',id:'answer'})
  const boundary=structured?text.indexOf('"instructions"'):5
  part({type:'text-delta',id:'answer',delta:text.slice(0,boundary)})
  await new Promise(resolve=>{
    const timer=setTimeout(resolve,45_000)
    release=()=>{partialProof=true;clearTimeout(timer);resolve()}
    res.once('close',()=>{clearTimeout(timer);resolve()})
  })
  release=undefined
  if(!res.destroyed){
    part({type:'text-delta',id:'answer',delta:text.slice(boundary)});part({type:'text-end',id:'answer'})
    part({type:'finish',usage,finishReason});res.end('data: [DONE]\n\n')
  }
})
provider.listen(0,'127.0.0.1')
await once(provider,'listening')
const gateway='http://127.0.0.1:'+provider.address().port
const versions=JSON.parse(await readFile(join(fixture,'package.json'),'utf8'))
async function extract(host,registry) {
  for(const record of registry.files){
    assert.ok(!record.target.startsWith('/') && !record.target.split('/').includes('..'))
    await write(join(host,record.target),record.content)
  }
  for(const [name,record] of Object.entries(ui)){
    const source=record.content.replaceAll('from "cn"','from "@/lib/utils"').replaceAll('@/registry/new-york-v4/ui/','@/components/ui/')
    await write(join(host,'components/ui',name+'.tsx'),source)
  }
  await write(join(host,'lib/utils.ts'),'import { clsx, type ClassValue } from "clsx";\nimport { twMerge } from "tailwind-merge";\nexport const cn=(...values:ClassValue[])=>twMerge(clsx(values));\n')
  await write(join(host,'app/globals.css'),'@import "tailwindcss";\n:root {font-family:system-ui;color:#242424;background:white;}\n')
  await write(join(host,'next.config.mjs'),'export default { devIndicators: false, experimental: { cpus: 1 } };\n')
  await write(join(host,'postcss.config.mjs'),'export default { plugins: { "@tailwindcss/postcss": {} } };\n')
  await write(join(host,'tsconfig.json'),JSON.stringify({compilerOptions:{target:'ES2022',lib:['dom','dom.iterable','esnext'],strict:true,skipLibCheck:true,noEmit:true,esModuleInterop:true,module:'esnext',moduleResolution:'bundler',jsx:'react-jsx',resolveJsonModule:true,paths:{'@/*':['./*']}},include:['**/*.ts','**/*.tsx'],exclude:['node_modules']}))
  await copyFile(join(fixture,'package.json'),join(host,'package.json'))
  await symlink(modules,join(host,'node_modules'),'dir')
}
async function listenPort(){
  const temp=createServer();temp.listen(0,'127.0.0.1');await once(temp,'listening')
  const port=temp.address().port;await new Promise(done=>temp.close(done));return port
}
async function nextHost(host){
  const port=await listenPort()
  const origin='http://127.0.0.1:'+port
  const child=spawn(process.execPath,[join(modules,'next/dist/bin/next'),'dev','--webpack','--hostname','127.0.0.1','--port',String(port)],{
    cwd:host,detached:true,env:{...env,AI_GATEWAY_BASE_URL:gateway,AI_GATEWAY_API_KEY:'test-only-local-token',AI_GATEWAY_MODEL:''},stdio:['ignore','pipe','pipe'],
  })
  let log=''
  child.stdout.on('data',d=>{log+=d});child.stderr.on('data',d=>{log+=d})
  async function stop(){
    if(child.exitCode===null){try{process.kill(-child.pid,'SIGTERM')}catch{}}
    await writeFile(join(host,'next.log'),log)
  }
  try{
    for(let i=0;i<240;i++){
      if(child.exitCode!==null)throw Error('Next exited early')
      if(/Ready in|ready in|Local:/.test(log))return {origin,stop}
      await new Promise(done=>setTimeout(done,250))
    }
    throw Error('Next did not start')
  }catch(e){await stop();throw Error(e.message+'\n'+log.slice(-2500))}
}

let browser
let passed=false
try{
  if(!process.env.BASICS_HOST_MODULES){
    const deps=dirname(modules);await mkdir(deps)
    for(const name of ['package.json','package-lock.json'])await copyFile(join(fixture,name),join(deps,name))
    await run('npm',['ci','--no-audit','--no-fund'],{cwd:deps,env,timeout:180_000})
  }
  for(const [dependency,version] of Object.entries({...versions.dependencies,...versions.devDependencies})){
    const installed=JSON.parse(await readFile(join(modules,dependency,'package.json'),'utf8'))
    assert.equal(installed.version,version,dependency)
  }
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined})
  for(const slug of slugs){
    const host=join(temporary,slug)
    const packaged=await readFile(join(root,'public/free-blocks',slug+'.json'))
    let bytes=packaged
    if(site){
      const response=await fetch(new URL('free-blocks/'+slug+'.json',site))
      assert.equal(response.status,200)
      bytes=Buffer.from(await response.arrayBuffer())
      assert.deepEqual(bytes,packaged)
    }
    const registry=JSON.parse(bytes)
    assert.match(registry.files.find(f=>f.path.endsWith('.txt')).content,/MIT License/)
    assert.match(registry.meta.fieldwork.originalSha256,/^[0-9a-f]{64}$/)
    await extract(host,registry)
    await run(process.execPath,[join(modules,'typescript/bin/tsc'),'--noEmit'],{cwd:host,timeout:120_000})
    const next=await nextHost(host)
    const page=await browser.newPage({viewport:{width:720,height:840}})
    const errors=[];page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(60_000)
    const streaming=slug.includes('stream-'), structured=slug.includes('object')
    let prompt='Prepare the studio spritz'
    try{
      const pageResponse=await page.goto(next.origin,{waitUntil:'domcontentloaded',timeout:180_000})
      assert.equal(pageResponse.status(),200)
      const api=next.origin+'/api/'+(streaming?'stream':'generate')+'-'+(structured?'object':'text')
      for(const body of ['   ','x'.repeat(4001)]){
        const invalid=await page.request.post(api,{data:{prompt:body},timeout:120_000})
        assert.equal(invalid.status(),400)
      }
      const count=observed.length
      partialProof=false
      const response=page.waitForResponse(r=>r.url()===api && r.request().method()==='POST')
      if(!structured || streaming){
        await page.getByRole('textbox').fill(prompt)
        await page.getByRole('button',{name:/send/i}).click()
      }else{
        prompt='Generate fruity mocktails'
        await page.getByRole('button',{name:'Alcohol-free',exact:true}).click()
      }
      const actual=await response;assert.equal(actual.status(),200)
      if(streaming){
        await page.getByText(structured?'Studio spritz':'Cedar',{exact:true}).waitFor()
        assert.equal(await page.getByText(structured?'Instructions: '+recipe.cocktails[0].instructions:outputText,{exact:true}).count(),0)
        assert.equal(typeof release,'function')
        release()
      }
      await page.getByText(structured?'Instructions: '+recipe.cocktails[0].instructions:outputText,{exact:true}).waitFor()
      if(structured)await page.getByText('Studio spritz',{exact:true}).waitFor()
      assert.equal(observed.length,count+1)
      const last=observed.at(-1)
      assert.equal(last.structured,structured);assert.equal(last.streaming,streaming)
      assert.ok(last.body.prompt.some(msg=>msg.role==='user'&&msg.content.some(p=>p.text?.includes(prompt))))
      assert.equal(partialProof,streaming)
      assert.equal(last.model,({'basics-generate-object-openai':'openai/gpt-5-nano','basics-generate-object-claude':'anthropic/claude-haiku-4-5','basics-generate-object-google':'google/gemini-2.5-flash-lite','basics-stream-object':'deepseek/deepseek-v4.1-flash-1017'})[slug] || 'deepseek/deepseek-v4.1-flash')
      if(slug.endsWith('openai'))assert.equal(last.body.providerOptions.openai.reasoningEffort,'low')
      if(!streaming || structured){
        assert.deepEqual(await actual.json(),structured?recipe:{text:outputText})
      }else{
        const events=(await actual.text()).split('\n').filter(line=>line.startsWith('data: {')).map(line=>JSON.parse(line.slice(6)))
        assert.equal(events.filter(e=>e.type==='text-delta').map(e=>e.delta).join(''),outputText)
        assert.ok(events.some(e=>e.type==='finish'))
      }
      assert.deepEqual(errors,[])
      console.log(slug,'package typecheck, Next page, browser prompt and model response verified')
    } finally {release?.();await page.close();await next.stop()}
  }
  passed=true
} finally{
  await browser?.close()
  await new Promise(done=>{provider.close(done);provider.closeAllConnections()})
  if(passed) await rm(temporary,{recursive:true,force:true})
  else console.error('Next host sources and logs:',temporary)
}
