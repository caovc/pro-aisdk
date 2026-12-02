import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { createChatServer } from '../../server/chat.mjs'

const dev=process.env.SMOKE_SITE_URL?null:await createServer({server:{host:'127.0.0.1',port:0}})
await dev?.listen()
const site=new URL(process.env.SMOKE_SITE_URL??dev.resolvedUrls.local[0])
const profile=await mkdtemp(join(tmpdir(),'fieldwork-rag-profile-'))
const encoder='gateway:fixture/desk-v1', calls=[], errors=[]
let fail=false
const model={specificationVersion:'v3',modelId:'desk-v1',provider:'fixture',maxEmbeddingsPerCall:4,supportsParallelCalls:false,
  async doEmbed({values}){
    if(fail) throw new Error('Intentional batch interruption.')
    calls.push([...values])
    return {embeddings:values.map(s=>/saffron|golden/i.test(s)?[0,-2,1]:[1,0,0]),warnings:[]}
  },
}
const api=createChatServer(null,undefined,{},undefined,null,{encoder,model})
api.listen(0,'127.0.0.1');await once(api,'listening')
const options={executablePath:process.env.CHROMIUM_PATH,viewport:{width:390,height:900}}
let context
async function reopen(fresh=false) {
  context=await chromium.launchPersistentContext(fresh?'':profile,options)
  await context.route('**/api/chat/embeddings',async route=>{
    const response=await route.fetch({url:'http://127.0.0.1:'+api.address().port+'/api/chat/embeddings'})
    await route.fulfill({response})
  })
  const page=context.pages()[0]
  page.setDefaultTimeout(30000);page.on('pageerror',e=>errors.push(e.message))
  return page
}
const button=(view,name)=>view.getByRole('button',{name,exact:true})
async function builder(page) {
  await page.goto(new URL('#knowledge-workbench',site).href)
  const work=page.locator('.preview:visible .lab-template').first()
  await button(work,'Index builder').click()
  return work.getByRole('region',{name:'Passage index builder'})
}
async function archive(page,view) {
  const event=page.waitForEvent('download')
  await button(view,'Download embedded index').click()
  return JSON.parse(await readFile(await (await event).path(),'utf8'))
}
async function openArchive(page,data) {
  await page.goto(new URL('#retrieval-notebook',site).href)
  const view=page.locator('.preview:visible .fwb-notebook').first()
  await button(view,'Workspace index').click()
  await view.getByText('Load a passage index',{exact:true}).click()
  await view.getByLabel('Open passage index').setInputFiles({name:'saved.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
  await view.getByText('Loaded stored passage vectors.',{exact:true}).waitFor()
  return view
}
async function query(view,text) {
  await view.getByLabel('Search indexed documents').fill(text)
  await view.getByLabel('Retrieve indexed passages').click()
}
try {
  let page=await reopen()
  let view=await builder(page)
  if(process.env.RAG_BUILDER_SCREENSHOTS) {
    await view.screenshot({path:join(process.env.RAG_BUILDER_SCREENSHOTS,'ingest-first-390.png')})
    await page.setViewportSize({width:1360,height:900})
    await view.screenshot({path:join(process.env.RAG_BUILDER_SCREENSHOTS,'ingest-first-1360.png')})
    await page.setViewportSize(options.viewport)
  }
  assert.equal(await view.locator('[aria-current=step] strong').innerText(),'Add sources')
  await view.getByLabel('Builder source files').setInputFiles({name:'desk.mdx',mimeType:'text/markdown',
    buffer:Buffer.from('Collection desk.\n\nThe saffron notebook was filed here.\nCrates are beside the door.\nLint rollers are on the shelf.\nThe blue cabinet is locked.')})
  await button(view,'Remove desk.mdx').waitFor()
  await view.getByText('Index and embedding settings',{exact:true}).click()
  await view.getByLabel('Embedding model',{exact:true}).selectOption('gateway')
  await view.getByLabel('Gateway model ID').fill('fixture/desk-v1')
  await button(view,'Continue to embed').click()
  await button(view,'Embed one batch').click()
  await view.getByText('2 of 5 passages saved').waitFor()
  await context.close()
  page=await reopen();view=await builder(page)
  await view.getByText('2 of 5 passages saved').waitFor()
  fail=true
  await button(view,'Embed remaining batches').click()
  await view.getByRole('alert').waitFor()
  assert.equal(await view.getByRole('status').innerText(),'2 of 5 passages saved')
  fail=false
  await button(view,'Embed remaining batches').click()
  await view.getByText('5 of 5 passages saved').waitFor()
  const remote=await archive(page,view)
  assert.equal(remote.encoder,encoder);assert.equal(remote.dimensions,3)
  assert.deepEqual(calls.map(x=>x.length),[2,2,1])
  assert.equal(new Set(calls.flat()).size,5)
  assert.equal(remote.chunks[1].location,'Line 3')
  await button(view,'Start another index').click()
  await button(view,'Add sample').click()
  await button(view,'Replace checkpoint and continue').click()
  await button(view,'Embed remaining batches').click()
  const local=await archive(page,view)
  assert.equal(local.dimensions,256)
  await context.close()
  page=await reopen(true)
  let notebook=await openArchive(page,remote)
  await query(notebook,'golden register')
  await button(notebook,'Open desk.mdx, Line 3').click()
  assert.match(await notebook.getByRole('region',{name:'Indexed source passage'}).locator('mark').innerText(),/saffron/)
  assert.deepEqual(calls.at(-1),['golden register'])
  await notebook.getByLabel('Open passage index').setInputFiles({name:'other.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...remote,encoder:'gateway:fixture/different-space'}))})
  await notebook.locator('.fwb-portable small').getByText(/different-space/).waitFor()
  await query(notebook,'golden register')
  await notebook.getByText('The Gateway model differs from the index encoder.').waitFor()
  await notebook.getByLabel('Open passage index').setInputFiles({name:'local.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(local))})
  await notebook.locator('.fwb-portable small').getByText(/256 dimensions/).waitFor()
  await query(notebook,'maple rack')
  await button(notebook,'Open Print room notes, Line 5').click()
  assert.match(await notebook.getByRole('region',{name:'Indexed source passage'}).locator('mark').innerText(),/maple rack/)
  const reopenBuilder=await builder(page)
  await reopenBuilder.getByLabel('Existing passage index').setInputFiles({name:'existing.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(local))})
  await notebook.getByLabel('Search indexed documents').waitFor()
  await query(notebook,'blue drawer')
  await button(notebook,'Open Print room notes, Line 2').click()
  assert.deepEqual(errors,[])
  console.log('Embedding builder passed: persisted process restart, retry, three distinct batches, real SDK provider route, signed cosine, model mismatch, offline query and original line.')
} finally {
  await context?.close();await new Promise(r=>{api.close(r);api.closeAllConnections()});await dev?.close()
  await rm(profile,{recursive:true,force:true})
}
