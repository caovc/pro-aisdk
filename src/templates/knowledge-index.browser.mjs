import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { PDFDocument } from 'pdf-lib'
import { createServer } from 'vite'
import { createInvite,createWorkspaceServer,openWorkspaces } from '../../server/workspaces.mjs'

const server=process.env.SMOKE_SITE_URL?null:await createServer({server:{host:'127.0.0.1',port:0}})
await server?.listen()
const site=new URL(process.env.SMOKE_SITE_URL||server.resolvedUrls.local[0])
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
const db=openWorkspaces(':memory:'),service=createWorkspaceServer(db,{secure:false})
service.listen(0,'127.0.0.1');await once(service,'listening')
const api='http://127.0.0.1:'+service.address().port,invite=createInvite(db)
const errors=[]
async function client(width){
  const context=await browser.newContext({viewport:{width,height:900}})
  await context.route('**/api/workspaces/**',async route=>{
    const response=await route.fetch({url:api+new URL(route.request().url()).pathname})
    await route.fulfill({response})
  })
  const page=await context.newPage()
  page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message))
  const work=page.locator('.preview:visible .lab-template').first()
  const button=name=>work.getByRole('button',{name,exact:true})
  async function open(id){await page.goto(new URL('#'+id,site).href)}
  async function connect(create){
    await work.getByText('Save or transfer index',{exact:true}).click()
    await button('Connect account').click()
    if(create)await button('Create account').click()
    await work.getByLabel('Account name',{exact:true}).fill('rag-reader')
    await work.getByLabel('Password',{exact:true}).fill('Harbor-proof-ledger-92')
    if(create)await work.getByLabel('Invitation code',{exact:true}).fill(invite)
    await button(create?'Register workspace':'Open workspace').click()
    await button('Save this tab to account').waitFor()
  }
  return {page,work,button,open,connect}
}
try{
  const first=await client(1360)
  await first.open('knowledge-workbench')
  const file=first.work.getByLabel('Import text file',{exact:true})
  await file.setInputFiles({name:'bad.xlsx',mimeType:'application/octet-stream',buffer:Buffer.from('broken')})
  await first.work.getByRole('alert').waitFor()
  assert.ok(await first.button('Index document').isDisabled())
  await first.button('Retry import').click()
  await first.work.getByRole('alert').waitFor()
  const pdf=await PDFDocument.create()
  pdf.addPage().drawText('Arrival desk handbook.')
  pdf.addPage().drawText('The heliotrope locker opens at 07:15.')
  await file.setInputFiles({name:'desk.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())})
  await first.work.getByText('Ready to index desk.pdf',{exact:true}).waitFor()
  await first.button('Index document').click()
  await first.work.getByLabel('Question',{exact:true}).fill('heliotrope')
  await first.button('Retrieve passages').click()
  await first.work.getByRole('button',{name:/Inspect citation desk.pdf/}).click()
  const pdfReader=first.work.getByRole('region',{name:'Source reader'}).locator('li').filter({has:first.page.locator('mark')})
  assert.match(await pdfReader.innerText(),/Page 2 · line 1.*heliotrope/s)

  await file.setInputFiles({name:'crew.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:await readFile(new URL('../imports/contacts-workbook.xlsx',import.meta.url))})
  await first.work.getByText('Ready to index crew.xlsx',{exact:true}).waitFor()
  await first.button('Index document').click()
  await file.setInputFiles({name:'notice.md',mimeType:'text/markdown',buffer:Buffer.from('# Access\n\nVermilion badges are available at the lodge.')})
  await first.work.getByText('Ready to index notice.md',{exact:true}).waitFor()
  await first.button('Index document').click()
  await first.page.reload()
  await first.work.getByText('4 indexed',{exact:true}).waitFor()
  await first.work.getByText('Portable passage index',{exact:true}).click()
  const downloaded=first.page.waitForEvent('download')
  await first.button('Download calculated index').click()
  const encoded=JSON.parse(await readFile(await (await downloaded).path(),'utf8'))
  assert.equal(encoded.format,'fieldwork-rag-index/1')
  assert.equal(encoded.dimensions,encoded.vocabulary.length)
  assert.equal(encoded.sources.length,4)
  await first.connect(true)
  await first.button('Save this tab to account').click()
  await first.work.getByText('Saved account revision 1.',{exact:true}).waitFor()

  const second=await client(390)
  await second.open('knowledge-workbench')
  await second.work.getByText('1 indexed',{exact:true}).waitFor()
  await second.connect(false)
  await second.button('Load account copy').click()
  await second.work.getByText('4 indexed',{exact:true}).waitFor()
  await second.open('retrieval-notebook')
  const block=second.page.locator('.preview:visible .fwb-notebook').first()
  await block.getByRole('button',{name:'Workspace index',exact:true}).click()
  await block.getByRole('button',{name:/crew.xlsx/}).click()
  const ask=async query=>{
    await block.getByLabel('Search indexed documents',{exact:true}).fill(query)
    await block.getByRole('button',{name:'Retrieve indexed passages'}).click()
  }
  await ask('radio key')
  await block.getByRole('button',{name:'Open crew.xlsx, Night shift · Row 2',exact:true}).click()
  const passage=block.getByRole('region',{name:'Indexed source passage'})
  assert.match(await passage.locator('mark').innerText(),/Lina Seo.*Return radio key/)
  await ask('heliotrope')
  await block.getByText('The selected sources do not answer that question.',{exact:true}).waitFor()
  await block.getByText('Choose searchable documents',{exact:true}).click()
  await block.getByRole('button',{name:/All enabled sources/}).click()
  await ask('vermilion')
  await block.getByRole('button',{name:'Open notice.md, Line 3',exact:true}).click()
  assert.match(await passage.locator('mark').innerText(),/Vermilion badges/)
  await second.page.reload()
  await block.getByRole('button',{name:'Workspace index',exact:true}).click()
  await ask('heliotrope')
  await block.getByRole('button',{name:'Open desk.pdf, Page 2 · line 1',exact:true}).click()
  assert.match(await passage.locator('mark').innerText(),/07:15/)
  assert.ok(await block.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  const offline=await client(390)
  await offline.open('retrieval-notebook')
  const shelf=offline.page.locator('.preview:visible .fwb-notebook').first()
  const openShelf=()=>shelf.getByRole('button',{name:'Workspace index',exact:true}).click()
  const transfer=()=>shelf.getByText('Load a passage index',{exact:true}).click()
  const upload=async data=>shelf.getByLabel('Open passage index',{exact:true}).setInputFiles({
    name:'transport.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))
  })
  const search=async query=>{
    await shelf.getByLabel('Search indexed documents',{exact:true}).fill(query)
    await shelf.getByLabel('Retrieve indexed passages',{exact:true}).click()
  }
  const openSource=async (label,match)=>{
    await shelf.getByRole('button',{name:label,exact:true}).click()
    assert.match(await shelf.getByRole('region',{name:'Indexed source passage'}).locator('mark').innerText(),match)
  }
  await openShelf();await transfer();await upload(encoded)
  await shelf.getByText('Loaded stored passage vectors.',{exact:true}).waitFor()
  await search('heliotrope')
  await openSource('Open desk.pdf, Page 2 · line 1',/07:15/)
  await offline.page.reload()
  await openShelf();await search('radio key')
  await openSource('Open crew.xlsx, Night shift · Row 2',/Return radio key/)
  await transfer();await upload({...encoded,dimensions:encoded.dimensions+1})
  await shelf.getByRole('alert').getByText('The vocabulary does not match the encoded dimensions.').waitFor()
  await search('vermilion')
  await openSource('Open notice.md, Line 3',/Vermilion badges/)
  const loadSample=async (label,name)=>{
    await shelf.getByRole('button',{name:label,exact:true}).click()
    await shelf.locator('.fwb-rag .fwb-heading').getByText(name,{exact:true}).waitFor()
  }
  await loadSample('Load print studio sample','Print studio handbook')
  await search('proof press')
  await openSource('Open Press booking, Booking notes · §2',/booking ledger/)
  await loadSample('Load survey sample','Survey field manual')
  await search('beacon')
  await openSource('Open Beacon check, Checklist · §1',/leaving base/)
  await loadSample('Load harbor sample','Harbor field guide')
  await search('brass compass')
  await openSource('Open Harbor desk, Desk guide · §2',/chart room/)
  let modelPrompt=''
  await offline.page.route('**/api/chat',async route=>{
    modelPrompt=route.request().postDataJSON().messages[0].text
    const events=[{type:'start'},{type:'text-start',id:'a'},{type:'text-delta',id:'a',delta:'Return it to the '},
      {type:'text-delta',id:'a',delta:'chart room [1].'},{type:'text-end',id:'a'},{type:'finish'}]
    await route.fulfill({contentType:'text/event-stream',headers:{'x-vercel-ai-ui-message-stream':'v1'},
      body:events.map(e=>'data: '+JSON.stringify(e)+'\n\n').join('')+'data: [DONE]\n\n'})
  })
  await shelf.getByText('Stream a cited answer',{exact:true}).click()
  await shelf.getByRole('button',{name:'Generate draft'}).click()
  await shelf.getByRole('button',{name:'Use model draft'}).click()
  assert.match(modelPrompt,/\[1\] Harbor desk · Desk guide · §2/)
  assert.match(await shelf.locator('.fwb-cited-answer').innerText(),/chart room/)
  await openSource('Open answer citation 1',/chart room/)
  const legacy={format:'fieldwork-notebook/1',kind:'source-index',data:await first.page.evaluate(()=>
    JSON.parse(localStorage.getItem('fieldwork.knowledge-workbench.v1')))}
  await upload(legacy)
  await shelf.getByText('Rebuilt the legacy source snapshot.',{exact:true}).waitFor()
  await search('heliotrope')
  await openSource('Open desk.pdf, Page 2 · line 1',/07:15/)
  for (const element of [shelf,shelf.locator('.fwb-portable')])
    assert.ok(await element.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  assert.deepEqual(errors,[])
  console.log('RAG browser passed: failed import/retry, PDF page, workbook sheet and row, Markdown line, scoped retrieval, independent login, archive download/import in an unsigned browser, legacy migration, metadata rejection, sample, streamed answer citation and reload.')
}finally{await browser.close();await new Promise(resolve=>service.close(resolve));db.close();await server?.close()}
