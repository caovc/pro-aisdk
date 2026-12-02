import assert from 'node:assert/strict'
import path from 'node:path'
import {mkdir,readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'})
const base=new URL(process.argv[2]||'http://127.0.0.1:5173/')
const selected=new Set(process.argv.slice(3))
const snap=process.env.SCREENSHOT_DIR
if(snap)await mkdir(snap,{recursive:true})
const page=await browser.newPage({viewport:{width:1150,height:860}})
const panel=page.locator('.au-panel')
const click=name=>panel.getByRole('button',{name,exact:true}).click()
const errors=[]
page.setDefaultTimeout(10000)
page.on('pageerror',e=>errors.push(e.message))
const eveSamples = {
  'eve-memory-agent': ['Recall survives reload', 'Workspace separation'],
  'eve-triage-orchestrator-agent': ['dispatchToDesk', 'Assigned specialist · Billing'],
  'eve-scheduled-digest-agent': ['Delivered at 09:00', 'Unread queue cleared'],
  'eve-simple-agent': ['readWeather', 'Harbor · 18 °C'],
}

async function checkVerificationTerminal(id) {
  const expectations = eveSamples[id]
  if (!expectations) return
  const terminal = panel.getByRole('region', { name: 'Verification terminal', exact: true })
  await terminal.waitFor()
  assert.match(await terminal.getAttribute('class') ?? '', /\bau-terminal\b/)
  const initial = await terminal.innerText()
  await click('Run sample')
  for (const line of [...expectations, '3 of 3 checks passed']) await terminal.filter({ hasText: line }).waitFor()
  assert.notEqual(await terminal.innerText(), initial, id + ' sample should update its verification evidence')
}

let count=0
async function check(id,fn){
 if(selected.size&&!selected.has(id))return
 base.hash=id;await page.goto(base.href,{waitUntil:'domcontentloaded'});await panel.waitFor()
 await checkVerificationTerminal(id)
 await fn()
 if(snap)await panel.screenshot({path:path.join(snap,id+'.png')})
 await page.setViewportSize({width:390,height:820})
 assert.ok(await panel.evaluate(node=>node.scrollWidth<=node.clientWidth+1),id+' panel overflow')
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' page overflow')
 await page.setViewportSize({width:1150,height:860});count++
 console.log('Pass '+id)
}
try{
 for(const id of ['cheerio-scraper','jina-scraper','markdown-new-scraper'])await check(id,async()=>{
  await click('binding.html');await click('Extract');await panel.locator('.au-result h4').waitFor()
  if(id==='cheerio-scraper'){await click('Links');await panel.locator('.au-result li').first().waitFor()}
  if(id==='jina-scraper'){await panel.locator('summary').first().click();assert.ok((await panel.locator('details[open] p').innerText()).length>12)}
  if(id==='markdown-new-scraper'){const download=page.waitForEvent('download');await click('Download Markdown');assert.equal((await download).suggestedFilename(),'binding.md')}
 })
 for(const id of ['ai-websearch','tool-websearch-claude','tool-websearch-exa','tool-websearch-exa-2','tool-websearch-firecrawl','jev-web-context'])await check(id,async()=>{
  await panel.getByLabel('Search query').fill('binding');await click(id==='jev-web-context'?'Compare':'Search');await panel.locator('.au-hit').first().waitFor()
  if(id==='tool-websearch-claude')await click('Inspect source 1')
  else await panel.locator('.au-hit button').first().click()
  await panel.getByRole('link',{name:'Open original page'}).waitFor()
  if(id==='jev-web-context'){await panel.getByLabel('Include retrieved context').uncheck();await panel.getByText(/No source evidence is available/).waitFor()}
 })
 const flows={'eve-triage-orchestrator-agent':'Triage ticket','eve-simple-agent':'Get reading','ai-agents-routing':'Route request','ai-agents-parallel-processing':'Run parallel review','ai-chat-agent-multi-step-tool-pattern':'Research notes','ai-chat-agent-orchestrater-pattern':'Delegate work','ai-chat-agent-evaluator-optimizer-pattern':'Review and improve','sub-agent-orchestrator':'Delegate research'}
 for(const [id,action] of Object.entries(flows))await check(id,async()=>{
  await click(action);await panel.locator('output').waitFor();assert.ok((await panel.locator('output pre').innerText()).length>=12);assert.ok(await panel.locator('details').count()>=1)
 })
 await check('agent-api-experimental-context-tools',async()=>{await click('Bindery');await click('Read workspace schedule');await panel.getByText('B4 · 11:30').waitFor()})
 await check('agent-pattern-just-bash',async()=>{await click('count edition.html');await click('Run');await panel.locator('pre').getByText(/\d+ words/).waitFor()})
 for(const id of ['eve-memory-agent','tool-memory-supermemory','jev-memory'])await check(id,async()=>{
  await click(id==='jev-memory'?'Propose':'Remember');if(id==='jev-memory')await click('Approve memory')
  await click('Recall');await panel.getByRole('button',{name:'Forget'}).first().waitFor()
  if(id==='eve-memory-agent'){await panel.getByLabel('Workspace').selectOption('Studio B');await panel.getByText('No matching saved facts.').waitFor();await panel.getByLabel('Workspace').selectOption('Studio A')}
 })
 await check('eve-scheduled-digest-agent',async()=>{await click('Advance one hour');await panel.getByText('Digest 1',{exact:true}).waitFor();await panel.locator('.au-result').getByText('New proof arrived',{exact:true}).waitFor()})
 for(const id of ['agent-gateway-cache-openai','agent-gateway-cache-anthropic'])await check(id,async()=>{
  await click('Warm cache');await panel.getByText('Turn 1 · Cache miss').waitFor();await click('Repeat request');await panel.getByText('Turn 2 · Cache hit').waitFor()
 })
 await check('jev-sub-agent-delegation',async()=>{await click('Delegate');await panel.getByText('Delegated to Print desk').waitFor();assert.equal(await panel.locator('meter').count(),3)})
 await check('jev-infinite-faq',async()=>{await click('Add answer');await panel.locator('details[open]').getByText(/studio notes folder/).waitFor()})
 await check('jev-tool-permissions',async()=>{await click('Check tools');await panel.getByText('2 of 7 tools included').waitFor();await click('catalog.read');assert.match(await panel.locator('pre').innerText(),/catalog.read/)})
 await check('code-mode-compare',async()=>{await click('Compare runs');await panel.getByText(/1 calls ·/).waitFor();assert.equal(await panel.getByText('Result · 130').count(),2)})
 await check('jev-aeo-audit',async()=>{await click('Audit passage');await panel.getByText('3 of 4 checks met').waitFor()})
 await check('jev-evals',async()=>{await click('Create rubric');await click('Evaluate replies');await panel.getByText('0/2 criteria met').waitFor()})
 await check('jev-semantic-clustering',async()=>{await click('Find themes');await panel.getByText('Shipping · 2').waitFor();assert.equal(await panel.locator('details').count(),3)})
 await check('ai-pdf-ingest',async()=>{await click('Open sample PDF');await panel.getByText(/1 pages indexed/).waitFor();await click('Find passage');assert.match(await panel.locator('output').innerText(),/120 gsm ivory paper/)})
 await check('xlsx-csv-export',async()=>{await click('Open sample workbook');await panel.getByText(/2 worksheets loaded/).waitFor();await panel.getByLabel('Worksheet').selectOption('1');assert.match(await panel.locator('pre').innerText(),/Friday,North Studio/);const wait=page.waitForEvent('download');await click('Download CSV');assert.equal((await wait).suggestedFilename(),'Deliveries.csv')})
 await check('markdown-parser-export',async()=>{await panel.getByLabel('Export format').selectOption('CSV');assert.match(await panel.locator('pre').innerText(),/Materials,Ivory stock/);const wait=page.waitForEvent('download');await click('Download export');assert.equal((await wait).suggestedFilename(),'edition.csv')})
 await check('local-image-ingest',async()=>{await panel.getByLabel('Optional image tags').fill('test swatch');const bytes=await readFile(new URL('./samples/amber-harbor.png',import.meta.url));await panel.getByLabel('Add a local image').setInputFiles({name:'test-harbor.png',mimeType:'image/png',buffer:bytes});await panel.getByText('Image indexed.').waitFor();await panel.getByText(/180 × 118 · test swatch/).waitFor()})
 await check('local-image-search',async()=>{await panel.getByLabel('Search captions and tags').fill('hills');await panel.getByText('1 matches').waitFor();await click('sage hills');await panel.getByText(/180 × 118 · sage hills/).waitFor()})
 assert.deepEqual(errors,[]);console.log(count+' agent and utility routes passed.')
}finally{await browser.close()}
