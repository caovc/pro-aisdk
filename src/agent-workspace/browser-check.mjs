import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {samplingStats} from './review-sampling.ts'
import { chromium } from 'playwright-core'
import { verifyInstalledWidget } from './installed-widget.browser.mjs'

const base = new URL(process.env.SMOKE_SITE_URL || process.argv[2] || 'http://127.0.0.1:5173/')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 850 } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.setDefaultTimeout(7000)
  const demo = page.locator('.aw-demo')
  const button = (name) => demo.getByRole('button', { name, exact: true })
  const text = (name) => demo.getByText(name, { exact: true })
  const field = (name) => demo.getByLabel(name, { exact: true })
  const toggle = (name) => demo.getByRole('switch', { name, exact: true })
  const expectText = async (value) => assert.ok((await demo.innerText()).includes(value), value)
  const checks = {
    'mcp-server-list': async () => {
      await toggle('Studio archive').click()
      assert.equal(await toggle('Studio archive').getAttribute('aria-checked'), 'false')
      await button('Add server').click()
      await field('Server name').fill('Paper tools')
      await button('Add connection').click()
      await toggle('Paper tools').waitFor()
    },
    'mcp-tool-inspector': async () => {
      await button('list_sessions').click()
      await field('day').fill('Friday')
      await button('Run tool').click()
      await expectText('"day": "Friday"')
    },
    'instructions-editor': async () => {
      await field('Define owner').fill('Vale')
      await field('Define owner').press('Tab')
      await button('Preview').click()
      await expectText('send the result to Vale')
      await button('Save').click()
      await text('Instructions saved for this session.').waitFor()
    },
    'tool-picker': async () => {
      await field('Filter tools').fill('proof')
      await toggle('find_proofs').click()
      assert.equal(await toggle('find_proofs').getAttribute('aria-checked'), 'false')
    },
    'tool-permissions': async () => {
      await button('Ask for all').click()
      await field('find proofs permission').selectOption('Never')
      await expectText('"find_proofs": "Never"')
    },
    'agent-list': async () => {
      await button('New agent').click()
      await field('New agent name').fill('Proof reader')
      await button('Create draft').click()
      await text('Proof reader').waitFor()
    },
    'agent-create': async () => {
      await button('Find missing proofs').click()
      await button('Build draft').click()
      await field('Agent name').fill('Bindery')
      await button('Create agent').click()
      await button('Created').waitFor()
    },
    'agent-summary': async () => {
      await button('Failing').click()
      await expectText('7 failed')
      await button('Rename agent').click()
      await field('Agent name').fill('Editor')
      await demo.getByRole('heading', { name: 'Editor' }).waitFor()
    },
    'model-settings': async () => {
      await button('High').click()
      await button('Increase steps').click()
      await expectText('"maxSteps": 13')
      await expectText('"reasoning": "high"')
    },
    'workflow-step': async () => {
      await button('Escalated').click()
      await demo.getByRole('button', { name: /Hand off to editor/ }).click()
      await expectText('Path: Escalated')
    },
    'workflow-canvas': async () => {
      await button('Add step').click()
      await button('Run example').click()
      await demo.getByText('Trace available', { exact: true }).waitFor()
      await expectText('Step 4 of 4')
    },
    'step-picker': async () => {
      await field('Find steps and tools').fill('archive')
      await demo.getByRole('button', { name: /Search archive/ }).click()
      await expectText('Search archive')
      await button('Remove step 1').click()
      await text('No steps added.').waitFor()
    },
    'step-inspector': async () => {
      await button('Condition').click()
      await field('Match value').fill('B2')
      await button('Test step').click()
      await expectText('"testResult": true')
    },
    'version-history': async () => {
      await button('Publish v6').click()
      await text('v6 live').waitFor()
      await demo.getByRole('button', { name: /v4 · Previous/ }).click()
      await button('Restore v4').click()
      await text('v4 live').waitFor()
    },
    'source-ingest': async () => {
      await button('Retry').click()
      await field('Browse text files').setInputFiles({
        name: 'notes.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('A new paper sample'),
      })
      await button('Index').click()
      await text('4 words').waitFor()
    },
    'retrieval-inspector': async () => {
      await field('Search passages').fill('delivery')
      await button('Retrieve').click()
      await demo.getByRole('button', { name: /1. Delivery record/ }).click()
      await text('The studio received twelve proofs and ten paper samples.').waitFor()
    },
    'secrets-manager': async () => {
      await field('Sample value · ARCHIVE_TOKEN').fill('mock-binding')
      await button('Save binding').click()
      await expectText('0 missing')
      assert.equal((await demo.innerText()).includes('mock-binding'), false)
    },
    'trigger-list': async () => {
      await button('Retry').click()
      await text('Retried successfully').waitFor()
      await button('Run now').click()
      await text('Manual runs: 1').waitFor()
    },
    'webhook-trigger': async () => {
      await button('Rotate').click()
      await expectText('proof-2')
      await field('Prompt').fill('')
      await button('Send test').click()
      await button('Failed').click()
      assert.equal(await text('Invalid prompt').count(), 2)
    },
    'event-trigger': async () => {
      await field('Event team').selectOption('Studio')
      await field('Event state').selectOption('Received')
      await button('Show').click()
      await text('Paper stock').waitFor()
    },
    'publish-review': async () => {
      await button('Blocked').click()
      assert.equal(await button('Publish locally').isDisabled(), true)
      await button('Reconnect sample connector').click()
      await button('Publish locally').click()
      await demo.getByRole('heading', { name: 'Draft 7 is live' }).waitFor()
    },
    'deploy-channels': async () => {
      await button('Repair').click()
      await toggle('Email').waitFor()
      await toggle('Email').click()
      assert.equal(await toggle('Email').getAttribute('aria-checked'), 'false')
    },
    'channel-setup': async () => {
      await field('Direct messages').check()
      await button('Save settings').click()
      await demo
        .getByRole('status')
        .getByText(/Direct messages/)
        .waitFor()
    },
    'embed-configurator': async () => {
      await field('Assistant name').fill('Press assistant')
      await field('First message').fill('Ask us about paper')
      await text('Press assistant').waitFor()
      await demo.locator('.aw-widget').getByText('Ask us about paper', { exact: true }).waitFor()
      await field('Assistant name').fill('Press "A&B"')
      await field('First message').fill('Ask about <editions>.')
      await page.reload()
      assert.equal(await field('Assistant name').inputValue(),'Press "A&B"')
      await text('Install widget').click()
      await verifyInstalledWidget(context,await field('Iframe embed code').inputValue(),'Press "A&B"','Ask about <editions>.')
    },
    'embed-widget': async () => {
      await button('Close widget').click()
      await button('Open chat').click()
      await button('Where are my proofs?').click()
      await text('Your proofs are at the editing desk.').waitFor()
    },
    'test-run-panel': async () => {
      await button('Edit instructions').click()
      await field('Draft instructions').fill('Cite the proof')
      await button('Rerun on draft').click()
      await text('The two paper samples are on shelf B2. [Delivery record, p. 2]').waitFor()
    },
    'review-queue': async () => {
      await demo.focus();await page.keyboard.press('p')
      await page.reload();await text('2 of 3').waitFor()
      await demo.focus();await page.keyboard.press('f')
      assert.ok(await button('Save failure').isDisabled())
      await field('Failure reason').fill('Scope is incomplete')
      await button('Save failure').click()
      await page.keyboard.press('s');await text('Review complete').waitFor()
      await button('Back').click();await text('Previous decision · Skip').waitFor()
      await demo.focus();await page.keyboard.press('p')
      const downloaded=page.waitForEvent('download');await button('Export labeled rows').click()
      const rows=(await readFile(await (await downloaded).path(),'utf8')).trim().split('\n').map(line=>JSON.parse(line))
      assert.deepEqual(rows.map(row=>[row.messageId,row.label,row.reason]),[['proof-0','pass',''],['proof-1','fail','Scope is incomplete'],['proof-2','pass','']])
      await button('Start over').click();await text('1 of 3').waitFor()
      await text('Review other messages').click()
      const file=field('Import AI SDK messages')
      await file.setInputFiles({name:'chat.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify([
        {id:'in',role:'user',parts:[{type:'text',text:'Delivery day?'}]},{id:'out',role:'assistant',parts:[{type:'text',text:'Tuesday afternoon.'}]}
      ]))})
      await text('Tuesday afternoon.').waitFor()
      await file.setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('[]')})
      await demo.getByRole('alert').waitFor()
      await page.reload();await text('Tuesday afternoon.').waitFor()
    },
    'quality-drop': async () => {
      await button('Roll back model').click()
      await text('Previous model restored for this preview.').waitFor()
      await text('Import review history').click()
      const history=field('Review history JSON')
      await history.setInputFiles({name:'studio-history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify([
        {score:90,question:'Is the proof ready?',reason:'Cited the receipt.'},
        {score:92,question:'Where is the press?',reason:'Named the floor.'},
        {score:45,question:'Which cover weight?',reason:'Ignored the binding limit.'},
      ]))})
      await text('46 points lower').waitFor()
      await demo.getByRole('button',{name:/Which cover weight/}).click()
      await text('Review 3 scored 45 against the baseline of 91.').waitFor()
      await history.setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('[1]')})
      await demo.getByRole('alert').getByText(/3–96 review records/).waitFor()
      await page.reload()
      await button('Imported').click()
      await text('46 points lower').waitFor()
    },
    'judge-sampling': async () => {
      await button('25%').click()
      await field('Judge model').selectOption('Detailed judge')
      const expected=samplingStats(25,true,2,.002)
      await expectText(expected.sampled+' of')
      await expectText('$'+expected.cost.toFixed(2))
      await button('100%').click()
      await expectText('2,400 of 2,400')
      await expectText('Detectable daily drop')
      await text('Check a chat ID').click()
      await field('Chat ID').fill('studio-chat-18')
      await text('Selected for judging').waitFor()
      await button('1%').click();await text('Outside this sample').waitFor()
      await field('This chat received a thumbs down').check();await text('Selected for judging').waitFor()
      await toggle('Always judge negative ratings').click();await text('Outside this sample').waitFor()
    },
    'task-pool': async () => {
      await button('Unclaimed').click()
      await button('Claim').first().click()
      await button('Active').click()
      await text('You').waitFor()
    },
    'swarm-roster': async () => {
      await button('Worker failed').click()
      await demo.getByRole('button', { name: /Reed · Archive/ }).click()
      await button('Retry worker').click()
      await expectText('Assigned to local edition workflow')
    },
    'task-thread': async () => {
      await button('Needs reply').click()
      await field('Task reply').fill('Delivery is confirmed.')
      await button('Send').click()
      await text('Delivery is confirmed.').waitFor()
      await button('Mark done').click()
    },
    'research-job': async () => {
      await button('Failed').click()
      await button('Retry').click()
      await text('Brief available').waitFor()
      await button('Notify me').click()
      await button('Notification set').waitFor()
    },
    'task-tray': async () => {
      await button('Inspect').first().click()
      await button('Approve').click()
      await button('2 background tasks').waitFor()
    },
    'browser-session': async () => {
      await button('Take over').click()
      await button('Record handoff').click()
      await text('Handoff recorded').waitFor()
      await button('Replay').click()
      await text('Opening the dispatch page').waitFor()
    },
    'run-recovery': async () => {
      await field('Destination channel').fill('evening-edition')
      await button('Resume from step 4').click()
      await text('The summary was delivered to evening-edition.').waitFor()
      await page.reload()
      await text('The summary was delivered to evening-edition.').waitFor()
      await text('Delivery receipt').click()
      await demo.locator('pre').getByText(/"channel": "evening-edition"/).waitFor()
      await button('Start another run').click()
      await button('Expired').click()
      await button('Restart run').waitFor()
      await field('Destination channel').fill('evening-shift')
      await page.reload()
      await button('Restart run').waitFor()
      assert.equal(await field('Destination channel').inputValue(),'evening-shift')
      await field('Destination channel').fill('night-shift')
      await field('Destination channel').press('Tab')
      await page.reload()
      await button('Restart run').waitFor()
      assert.equal(await field('Destination channel').inputValue(),'night-shift')
      const peer = await page.context().newPage()
      try {
        await peer.goto(page.url())
        await peer.getByRole('button',{name:'Restart run',exact:true}).waitFor()
        await Promise.all([page,peer].map(tab=>tab.evaluate(()=>{
          Array.from(document.querySelectorAll('.aw-recovery button')).find(b=>b.textContent==='Restart run')?.click()
        })))
        for (const tab of [page,peer]) await tab.getByText('The summary was delivered to night-shift.',{exact:true}).waitFor()
        const delivered = await page.evaluate(()=>new Promise((resolve,reject)=>{
          const open=indexedDB.open('fieldwork.dispatch.recovery')
          open.onerror=()=>reject(open.error)
          open.onsuccess=()=>{
            const db=open.result
            const request=db.transaction('outbox').objectStore('outbox').getAll()
            request.onsuccess=()=>{ db.close(); resolve(request.result.map(r=>r.channel)) }
          }
        }))
        assert.deepEqual(delivered.sort(),['evening-edition','night-shift'])
      } finally { await peer.close() }
    },
  }
  for (const [id, check] of Object.entries(checks)) {
    await page.goto(new URL('#' + id, base).href)
    await demo.waitFor()
    await demo.locator('[data-slot="card"]').first().waitFor()
    assert.ok(await demo.locator('[data-slot="button"]').count() > 0, id + ' uses the shared button')
    await check().catch((cause) => {
      throw new Error('Interaction failed for ' + id, { cause })
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForFunction(() => document.querySelector('.aw-demo')?.getBoundingClientRect().width >= 250)
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
      id + ' overflows at 390px',
    )
    if(id==='review-queue'){
      await button('Fail · F').click()
      await field('Failure reason').fill('Missing delivery time')
      await button('Save failure').click()
      await text('Fail · Missing delivery time').waitFor()
      await button('Back').click()
      await text('Previous decision · Fail · Missing delivery time').waitFor()
    } else if(id==='judge-sampling'){
      await button('100%').click()
      await text('Selected for judging').waitFor()
      await expectText('2,400 of 2,400')
    }
    await page.setViewportSize({ width: 1280, height: 850 })
  }
  assert.deepEqual(errors, [])
  console.log(Object.keys(checks).length + ' agent workspace routes passed interaction and mobile checks.')
} finally {
  await browser.close()
}
