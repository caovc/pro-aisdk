// node src/tool-lifecycle/browser-check.mjs http://127.0.0.1:5173/
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import {once} from 'node:events'
import {createServer,request as httpRequest} from 'node:http'
import {createChatServer} from '../../server/chat.mjs'

const site=new URL(process.env.SMOKE_SITE_URL||process.argv[2]||'http://127.0.0.1:5173/')
const local=['localhost','127.0.0.1','[::1]'].includes(site.hostname)&&site.protocol==='http:'
const api=local?createChatServer():null
const calls=[]
const proxy=local?createServer((req,res)=>{
  const lifecycle=req.url==='/api/chat/tool-lifecycle'
  const upstream=lifecycle?'http://127.0.0.1:'+api.address().port:site.origin
  const target=httpRequest(new URL(req.url,upstream),{method:req.method,headers:{...req.headers,host:new URL(upstream).host}},r=>{
    res.writeHead(r.statusCode,r.headers)
    r.pipe(res)
  })
  target.on('error',()=>res.destroy());res.on('close',()=>target.destroy());req.pipe(target)
  if(lifecycle){let input='';req.on('data',chunk=>input+=chunk);req.on('end',()=>calls.push(JSON.parse(input)))}
}):null
if(local){
  api.listen(0,'127.0.0.1');await once(api,'listening')
  proxy.listen(0,'127.0.0.1');await once(proxy,'listening')
}
const url=local?new URL(site.pathname,'http://127.0.0.1:'+proxy.address().port):site
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e=>errors.push(e.message))
  const panel = page.locator('.agent-control')
  async function open(id) { const route=new URL(url);route.hash=id;await page.goto(route.href,{waitUntil:'domcontentloaded'}) }
  await open('tool-api-input-lifecycle-hooks')
  await panel.getByLabel('Label text').fill('Sheet A')
  await panel.getByLabel('Characters per delta').selectOption('4')
  await panel.getByText('SHEET A',{exact:true}).last().waitFor()
  assert.ok(await panel.getByText('onInputDelta',{exact:true}).count() > 1)

  if(local){
    const list=panel.getByRole('list',{name:'Current attempt'})
    await panel.getByLabel('Label text').fill('蓝 🌿 foil proofs')
    await panel.getByText('HTTP transport',{exact:true}).click();await panel.getByLabel('Stream from local HTTP service').check()
    await list.getByText('蓝 🌿 FOIL PROOFS',{exact:true}).waitFor()
    await panel.getByLabel('HTTP stream condition').selectOption('truncate')
    await list.getByText('Tool stream ended before the final frame.').waitFor()
    assert.equal(await list.getByText('execute',{exact:true}).count(),0)
    await panel.getByRole('button',{name:'Retry run'}).click();await list.getByText('蓝 🌿 FOIL PROOFS',{exact:true}).waitFor()
    await panel.getByLabel('HTTP stream condition').selectOption('malformed')
    await list.getByText('Invalid JSON frame in the tool stream.').waitFor()
    assert.equal(await list.getByText('execute',{exact:true}).count(),0)
    await panel.getByLabel('Label text').fill('Longer foil label for active cancellation')
    await panel.getByLabel('HTTP stream condition').selectOption('none')
    await list.getByText('onInputDelta',{exact:true}).first().waitFor()
    await panel.getByRole('button',{name:'Cancel run'}).click()
    await panel.getByRole('status').filter({hasText:'Cancelled'}).waitFor()
    assert.equal(await list.getByText('execute',{exact:true}).count(),0)
    await panel.getByRole('button',{name:'Retry run'}).click();await list.getByText('LONGER FOIL LABEL FOR ACTIVE CANCELLATION',{exact:true}).waitFor()
  }

  await open('tool-api-preliminary-tool-results')
  await panel.getByLabel('Proof checks').selectOption('4')
  await panel.getByText('Final',{exact:true}).waitFor()
  assert.equal(await panel.getByText('Preliminary',{exact:true}).count(),4)
  await panel.getByRole('button',{name:'Replay run'}).click()
  await panel.getByText('Final',{exact:true}).waitFor()

  await panel.getByRole('button',{name:'Replay run'}).click()
  await panel.getByText('1 / 4 · Trim',{exact:true}).waitFor()
  await panel.getByRole('button',{name:'Cancel run'}).click()
  const saved=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('fieldwork.tool-proof.v1')).done)
  await page.reload()
  await panel.getByRole('button',{name:'Resume from checkpoint'}).click()
  await panel.getByText('Final',{exact:true}).waitFor()
  assert.equal(await panel.getByText('Preliminary',{exact:true}).count(),4-saved)
  await panel.getByText(saved+' / 4 checks already saved',{exact:true}).waitFor()
  await open('tool-api-tool-call-repair')
  await panel.getByRole('button',{name:'Valid number'}).click()
  await panel.getByText('12 copies reserved').waitFor()
  await panel.getByRole('button',{name:'Numeric string'}).click()
  await panel.getByText('Repaired input',{exact:true}).waitFor()
  await panel.getByLabel('Repair numeric strings from 1 to 99').uncheck()
  await panel.getByText('Rejected before execution').waitFor()

  await panel.getByLabel('Repair numeric strings from 1 to 99').check()
  await panel.getByRole('button',{name:'Malformed JSON'}).click();await panel.getByText('8 copies reserved').waitFor()
  await panel.getByLabel('Raw model arguments').fill('{"copies":12,"unexpected":true}')
  await panel.getByText('Rejected before execution').waitFor()
  assert.equal(await panel.getByText('execute',{exact:true}).count(),0)
  await open('tool-api-dynamic-tool')
  await panel.getByLabel('Registered tool').selectOption('wordCount')
  await panel.getByLabel('Source label').fill('blue workshop')
  await panel.getByText('2',{exact:true}).waitFor()
  if(local){
    await panel.getByLabel('Discover and execute via HTTP').check()
    await panel.getByLabel('Source label').fill('one two three four')
    await panel.getByText('4',{exact:true}).waitFor()
    assert.ok(calls.some(x=>x.op==='catalog'))
    assert.ok(calls.some(x=>x.op==='execute'&&x.name==='wordCount'&&x.input.passage==='one two three four'))
    assert.ok(calls.some(x=>x.op==='stream'&&x.fault==='truncate'))
  }
  await page.setViewportSize({width:390,height:844})
  for(const id of ['input-lifecycle-hooks','preliminary-tool-results','tool-call-repair','dynamic-tool']){
    await open('tool-api-'+id);await panel.getByRole('heading').waitFor()
    assert.equal(await panel.evaluate(el=>document.documentElement.scrollWidth<=innerWidth&&el.clientWidth>240),true)
  }
  assert.deepEqual(errors,[])
  console.log('Passed four tool lifecycle interactions.')
}finally{
  await browser.close()
  for(const server of [proxy,api])if(server)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections()})
}
