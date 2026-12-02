import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import { simulateStreamingMiddleware, wrapLanguageModel } from 'ai'
import { fixtureModel, latestUserText } from '../agent-controls/model.ts'
import { createChatServer } from '../../server/chat.mjs'
import { readFile } from 'node:fs/promises'

const site = process.env.SMOKE_SITE_URL || process.argv[2]
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || chromium.executablePath()})
let gateway
const requests = []
if (['127.0.0.1','localhost'].includes(new URL(site).hostname)) {
  const model = fixtureModel(call => {
    const text = latestUserText(call)
    requests.push(text)
    return {type:'text',text:text.includes('numeric score') ? '{"score":92,"reason":"Local service checked the supplied context."}' : 'Handoff at noon.'}
  })
  gateway = createChatServer(wrapLanguageModel({model,middleware:simulateStreamingMiddleware()}))
  gateway.listen(0,'127.0.0.1')
  await once(gateway,'listening')
}
try {
  for (const width of [1360,390]) {
    const context = await browser.newContext({viewport:{width,height:width === 390 ? 844 : 920}})
    if (gateway) await context.route('**/api/chat',async route => {
      const response = await route.fetch({url:'http://127.0.0.1:' + gateway.address().port + '/api/chat'})
      await route.fulfill({response})
    })
    const page = await context.newPage()
    page.setDefaultTimeout(6500)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    const demo = page.locator('.evaluation')
    const button = text => demo.getByRole('button',{name:text,exact:true})
    async function open(id) {
      await page.goto(site + '#' + id,{waitUntil:'domcontentloaded',timeout:30000})
      await demo.waitFor()
      const box = await demo.boundingBox()
      assert.ok(box.x >= 0 && box.x + box.width <= width + 1, id + ' horizontal overflow')
    }
    await open('eval-case-editor')
    await button('Duplicate').click()
    await demo.getByLabel('Name',{exact:true}).fill('Bench case')
    await demo.getByLabel('Input',{exact:true}).fill('What time is the handoff?')
    await demo.getByLabel('Tags',{exact:true}).fill('handoff, scheduling')
    if (gateway) {
      await demo.getByText('Generate candidate answer',{exact:true}).click()
      await button('Generate draft').click()
      await button('Use model draft').click()
      assert.equal(await demo.getByLabel('Output',{exact:true}).inputValue(),'Handoff at noon.')
      assert.match(requests.at(-1),/What time is the handoff/)
    }
    await demo.getByRole('tab',{name:'Read only'}).click()
    assert.equal(await demo.getByLabel('Input',{exact:true}).isEditable(),false)
    await demo.getByText('Run data and history',{exact:true}).click()
    await button('Save snapshot').click()
    await demo.getByText('Run snapshot saved.').waitFor()
    const download = page.waitForEvent('download')
    await button('Export current run').click()
    const saved = JSON.parse(await readFile(await (await download).path(),'utf8'))
    assert.equal(saved.rows.at(-1).tags,'handoff, scheduling')
    await page.reload()
    await demo.getByLabel('Evaluation case').selectOption({label:'Bench case'})
    assert.equal(await demo.getByLabel('Input',{exact:true}).inputValue(),'What time is the handoff?')
    await open('eval-criteria-editor')
    const weight = demo.getByLabel(/Judge weight/)
    await weight.focus()
    await weight.press('End')
    await demo.getByRole('tab',{name:'Judge',exact:true}).click()
    await demo.getByLabel('Judge result JSON').fill('{"score":96,"reason":"Grounded in dispatch instructions."}')
    await button('Record score').click()
    await demo.getByText('96/100 · Grounded in dispatch instructions.').waitFor()
    if (gateway) {
      await demo.getByText('Run Gateway judge',{exact:true}).click()
      await button('Generate draft').click()
      await button('Use model draft').click()
      await demo.getByText('92/100 · Local service checked the supplied context.').waitFor()
      assert.equal(JSON.parse(requests.at(-1)).candidate,'Gate C closes at eight')
    }
    await open('eval-scorecard')
    await button('Include passing cases').click()
    await demo.getByText('Dispatch note',{exact:true}).click()
    await demo.locator('.eval-result[open]').getByText('730 ms',{exact:true}).waitFor()
    await button('Rerun and save').click()
    await demo.getByText('Re-evaluated 4 cases and saved the run.').waitFor()
    await open('change-impact')
    await demo.getByText('3 matched cases',{exact:false}).waitFor()
    await demo.getByRole('tab',{name:'Latency'}).click()
    assert.ok((await demo.locator('.eval-pair').first().innerText()).includes('730 → 730 ms'))
    await demo.getByText('Run data and history',{exact:true}).click()
    const file = data => ({name:'run.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
    await demo.getByLabel('Import baseline JSON').setInputFiles(file({rows:[]}))
    await demo.getByText('Import a named run',{exact:false}).waitFor()
    saved.name = 'Recorded provider baseline'
    saved.rows[0].latency = 420
    await demo.getByLabel('Import baseline JSON').setInputFiles(file(saved))
    await demo.getByText('4 matched cases',{exact:false}).waitFor()
    assert.ok((await demo.locator('.eval-pair').first().innerText()).includes('420 → 730 ms'))
    assert.deepEqual(errors,[])
    await context.close()
    console.log('Case revisions, judge, rerun, and paired import passed at ' + width + 'px')
  }
} finally { await browser.close(); gateway?.close() }
