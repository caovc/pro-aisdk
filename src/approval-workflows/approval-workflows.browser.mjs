import assert from 'node:assert/strict'
import { createServer as createHttpServer } from 'node:http'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = process.env.SMOKE_SITE_URL ? null : await createServer({ server: { host: '127.0.0.1', port: 0 } })
await server?.listen()
const site = new URL(process.env.SMOKE_SITE_URL || server.resolvedUrls.local[0])
const ids = ['ai-workflow-basic', 'agent-agent-workflow', 'eve-approval-operations-agent', 'ai-human-in-the-loop-agentic-context-builder']
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const open = async (id, browserPage = page) => {
    await browserPage.goto(new URL('#' + id, site).href)
    const panel = browserPage.locator('.fwa-panel')
    await panel.waitFor()
    return panel
  }
  const button = (panel, name) => panel.getByRole('button', { name, exact: true })
  const shown = (panel, text) => panel.getByText(text, { exact: true }).waitFor()

  let panel = await open(ids[0])
  await panel.getByLabel('Website URL').fill('https://unknown.example')
  await button(panel, 'Start analysis').click()
  await panel.getByRole('alert').waitFor()
  await button(panel, 'Trailnotes volunteer desk').click()
  await button(panel, 'Start analysis').click()
  await button(panel, 'Pause').click()
  await shown(panel, 'Analysis paused')
  const doneBefore = await panel.locator('li[data-status=Complete]').count()
  await page.waitForTimeout(540)
  assert.equal(await panel.locator('li[data-status=Complete]').count(), doneBefore)
  await button(panel, 'Resume').click()
  await shown(panel, 'Analysis complete')
  await panel.getByRole('region', { name: 'Website analysis result' }).getByText(/Read the orientation notes/).waitFor()

  const webpage=createHttpServer((_req,res)=>{
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Access-Control-Allow-Origin':'*'})
    res.end('<!doctype html><title>Copper fern studio</title><meta name="description" content="Training notes for volunteer binders."><main><h1>Bind a sample folio</h1><h2>Registration</h2><button>Reserve a binder seat</button></main>')
  })
  webpage.listen(0,'127.0.0.1');await once(webpage,'listening')
  const liveUrl='http://127.0.0.1:'+webpage.address().port+'/studio'
  try {
    await panel.getByLabel('Website URL').fill(liveUrl);await button(panel,'Start analysis').click()
    await shown(panel,'Analysis running');await button(panel,'Pause').click();await page.reload()
    await shown(panel,'Analysis paused');await button(panel,'Resume').click();await shown(panel,'Analysis complete')
    await panel.getByRole('region',{name:'Website analysis result'}).getByText(/Reserve a binder seat/).waitFor()
    await panel.getByText('Import page HTML',{exact:true}).click()
    await panel.getByLabel('Website URL').fill('https://samples.example/exhibit')
    await panel.getByLabel('Page HTML',{exact:true}).fill('<title>Folio archive</title><h1>Folio records</h1><button>Visit the archive</button><script>window.untrustedPreview=true</script>')
    await button(panel,'Analyze pasted HTML').click();await shown(panel,'Analysis complete')
    await panel.getByRole('region',{name:'Website analysis result'}).getByText(/Visit the archive/).waitFor()
    assert.equal(await page.evaluate(()=>window.untrustedPreview),undefined)
  } finally {await new Promise(resolve=>webpage.close(resolve))}

  panel = await open(ids[1])
  await panel.getByText('Research settings', { exact: true }).click()
  await panel.getByLabel('Maximum sources').selectOption('1')
  await button(panel, 'Equipment readiness').click()
  await button(panel, 'Start research').click()
  await shown(panel, 'Research complete')
  await panel.locator('li').filter({ hasText: 'Collect references' }).getByText('Stage output', { exact: true }).click()
  await shown(panel, '1 matching notebook entry for “Equipment readiness”.')
  await panel.getByRole('region', { name: 'Research result' }).getByText(/checked hand tools/).waitFor()

  await panel.getByText(/Notebook sources/).click()
  await panel.getByLabel('Source title').fill('Marigold evening inventory')
  await panel.getByLabel('Source text').fill('The marigold registration ledger contains 17 unclaimed envelopes.')
  await button(panel,'Save source').click()
  await panel.getByLabel('Research question').fill('marigold registration')
  await button(panel,'Start research').click();await shown(panel,'Research complete')
  await panel.getByRole('region',{name:'Research result'}).getByText(/17 unclaimed envelopes/).waitFor()
  // Hold the records store in a real second tab while the synchronously saved
  // pipeline checkpoint is read. The default question must never be editable.
  const locker=await context.newPage()
  const lockUrl=new URL('record-lock.html',site).href
  await locker.route(lockUrl,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Record lock</title>'}))
  await locker.goto(lockUrl)
  await locker.evaluate(()=>new Promise((resolve,reject)=>{
    const open=indexedDB.open('fieldwork.planning.v1',1)
    open.onerror=()=>reject(open.error)
    open.onsuccess=()=>{
      const db=open.result,tx=db.transaction('records','readwrite'),store=tx.objectStore('records')
      let hold=true
      window.releaseRecordLock=()=>{hold=false}
      tx.oncomplete=()=>db.close()
      function next(){store.get('research.inputs').onsuccess=()=>{resolve();if(hold)next()}}
      next()
    }
  }))
  try{
    await page.reload();await shown(panel,'Restoring notebook')
    assert.equal(await panel.getByLabel('Research question').count(),0)
    assert.equal(await panel.getByText('Research complete',{exact:true}).count(),0)
    await locker.evaluate(()=>window.releaseRecordLock())
    await shown(panel,'Research complete')
    assert.equal(await panel.getByLabel('Research question').inputValue(),'marigold registration')
  }finally{await locker.close()}

  panel = await open(ids[2])
  await shown(panel, 'Waiting for approval')
  await page.reload()
  await shown(panel, 'Waiting for approval')
  await shown(panel.getByRole('region', { name: 'Pending operation' }), '$250.00')
  await button(panel, 'Decline operation').click()
  await shown(panel, 'Declined and recorded')
  await panel.getByLabel('Target workspace').selectOption('Garden')
  await button(panel, 'Submit operation').click()
  await panel.getByRole('alert').getByText(/belongs to the Library workspace/).waitFor()
  await panel.getByLabel('Target workspace').selectOption('Library')
  await panel.getByLabel('Deposit amount').fill('60')
  await panel.getByLabel('Request note').fill('Release the smaller room deposit.')
  await button(panel, 'Submit operation').click()
  await panel.getByRole('status').getByText('Recorded under policy', { exact: true }).waitFor()
  await panel.getByRole('combobox', { name: /^Operation/ }).selectOption('organizer')
  await panel.getByLabel('Request note').fill('Name the backup coordinator.')
  await button(panel, 'Submit operation').click()
  await shown(panel, 'Waiting for approval')
  await button(panel, 'Approve operation').click()
  await shown(panel, 'Approved and recorded')
  await panel.getByLabel('Request note').fill('Update the coordinator spelling.')
  await button(panel, 'Submit operation').click()
  await panel.getByRole('status').getByText('Recorded under policy', { exact: true }).waitFor()

  await panel.getByRole('combobox',{name:/^Operation/}).selectOption('notice')
  await panel.getByLabel('Request note').fill('Publish the Sunday desk update.')
  await button(panel,'Submit operation').click()
  const peer=await context.newPage()
  try {
    await open(ids[2],peer);await peer.getByText('Publish the Sunday desk update.',{exact:true}).waitFor()
    await Promise.all([peer,page].map(tab=>tab.evaluate(()=>Array.from(document.querySelectorAll('.fwa-panel button')).find(b=>b.textContent==='Approve operation')?.click())))
    await shown(panel,'Approved and recorded')
    const download=page.waitForEvent('download');await button(panel,'Download audit log').click()
    const audit=JSON.parse(await readFile(await (await download).path(),'utf8'))
    const both=audit.filter(row=>row.action.note==='Publish the Sunday desk update.')
    assert.equal(both.length,1);assert.ok(both[0].action.requestId);assert.ok(both[0].at)
  } finally {await peer.close()}

  panel = await open(ids[3])
  await button(panel, 'Start context draft').click()
  await shown(panel, 'Sample website reviewed')
  assert.equal(await panel.getByLabel('Organization').inputValue(), 'Seedworks library workshops')
  await panel.getByLabel('Target audience').fill('Weekend volunteers')
  await button(panel, 'Pause questions').click()
  await shown(panel, 'Questions paused')
  await button(panel, 'Resume questions').click()
  assert.equal(await panel.getByLabel('Target audience').inputValue(), 'Weekend volunteers')
  await button(panel, 'Continue with this context').click()
  await shown(panel.getByRole('region', { name: 'Outreach profile result' }), 'Weekend volunteers')
  await button(panel, 'Revise the context').click()
  await panel.getByLabel('Primary action').fill('   ')
  await button(panel, 'Continue with this context').click()
  await panel.getByRole('alert').waitFor()

  await button(panel,'Pause questions').click();await button(panel,'Change project').click()
  await panel.getByLabel('Project request').fill('Prepare a context profile for '+liveUrl)
  await button(panel,'Start context draft').click()
  await shown(panel,'Saved website brief reviewed')
  assert.equal(await panel.getByLabel('Organization').inputValue(),'Copper fern studio')
  assert.equal(await panel.getByLabel('Primary action').inputValue(),'Reserve a binder seat')
  await panel.getByLabel('Target audience').fill('Volunteer bookbinders')
  await button(panel,'Continue with this context').click();await page.reload()
  await panel.getByRole('region',{name:'Outreach profile result'}).getByText('Volunteer bookbinders',{exact:true}).waitFor()

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  mobile.on('pageerror', error => errors.push(error.message))
  for (const id of ids) {
    await open(id, mobile)
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), id + ' fits on mobile')
  }
  assert.deepEqual(errors, [])
  console.log('Four workflow and approval blocks passed in Chromium.')
} finally {
  await browser?.close()
  await server?.close()
}
