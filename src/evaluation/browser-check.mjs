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
    await demo.getByText('Another case uses the same input.').waitFor()
    await button('Embed in row').click()
    assert.equal(await demo.getAttribute('data-embedded'),'true')
    await button('Card view').click()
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
    const other = await context.newPage()
    await other.goto(site+'#eval-case-editor')
    const otherDemo=other.locator('.evaluation')
    await otherDemo.getByRole('combobox',{name:'Evaluation case'}).selectOption({label:'Bench case'})
    await demo.getByLabel('Tags',{exact:true}).fill('handoff, scheduling')
    await otherDemo.getByLabel('Input',{exact:true}).fill('External revision')
    await demo.getByText('This case changed in another tab.').waitFor()
    assert.equal(await demo.getByLabel('Input',{exact:true}).inputValue(),'What time is the handoff?')
    await button('Keep my copy').click()
    await other.close()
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
    await demo.getByLabel('Criterion',{exact:true}).selectOption('coverage')
    await demo.getByLabel('Pass mark',{exact:true}).fill('50')
    await demo.getByText('Passing answers start here · 50/100',{exact:true}).waitFor()
    await button('Save rubric').click()
    await button('Add criterion').click()
    await demo.getByLabel('Evaluation question').fill('Is the next step usable?')
    await demo.getByLabel('Answer key 2').fill('missing')
    await button('Save rubric').click()
    await demo.getByText(/Each level needs a unique key/).waitFor()
    await demo.getByLabel('Answer key 2').fill('usable')
    await button('Save rubric').click()
    const rubricDownload = page.waitForEvent('download')
    await button('Export SDK questions').click()
    const rubric = JSON.parse(await readFile(await (await rubricDownload).path(),'utf8'))
    assert.deepEqual(Object.values(rubric.questions).map(q=>q.type),['boolean','score','choice'])
    assert.equal(rubric.scales.coverage.passMark,50)
    assert.equal(rubric.scales.criterion3.points.usable,100)
    await demo.getByText('Scoring policy',{exact:true}).click()
    const weight = demo.getByLabel(/Judge weight/)
    await weight.focus()
    await weight.press('End')
    await demo.getByRole('tab',{name:'Judge',exact:true}).click()
    await demo.getByText('Record criterion measurements',{exact:true}).click()
    await demo.getByLabel('criterion3 answer').selectOption('usable')
    await demo.getByLabel('criterion3 reasoning').fill('The handoff contains an action.')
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
    await demo.locator('.eval-result[open]').getByText(/The handoff contains an action/).waitFor()
    await demo.getByLabel('Average by criterion').getByText('100/100 · 1 rated').waitFor()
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
    const impact=page.waitForEvent('download')
    await demo.getByRole('button',{name:/export decision/i}).click()
    const exported=JSON.parse(await readFile(await (await impact).path(),'utf8'))
    assert.equal(exported.baseline,'Recorded provider baseline')
    assert.equal(exported.metrics.find(m=>m.id==='latency').n,4)
    assert.equal(exported.metrics.find(m=>m.id==='latency').verdict,'More samples needed')
    assert.deepEqual(errors,[])
    await context.close()
    console.log('Case revisions, judge, rerun, and paired import passed at ' + width + 'px')
  }
} finally { await browser.close(); gateway?.close() }
