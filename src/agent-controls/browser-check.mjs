import assert from 'node:assert/strict'
import { once } from 'node:events'
import { chromium } from 'playwright-core'
import { createChatServer } from '../../server/chat.mjs'
import { fixtureModel,latestUserText } from './model.ts'

const site = new URL(process.env.SMOKE_SITE_URL || process.argv[2] || 'http://127.0.0.1:5173/')
const local=['127.0.0.1','localhost','[::1]'].includes(site.hostname)
const gatewayCalls=[]
const model=fixtureModel(call=>{
  gatewayCalls.push(latestUserText(call))
  const choice=latestUserText(call)==='Unexpected response' ? 'Outside' : 'Dispatch'
  return {type:'text',text:JSON.stringify({result:choice})}
})
const server=createChatServer(model)
server.listen(0,'127.0.0.1')
await once(server,'listening')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium'})
try {
  for(const width of [1360,390]){
    const context=await browser.newContext({viewport:{width,height:width===390?844:900}})
    if(local) {
      await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:site.origin})
      await context.route('**/api/chat/controls/*',async route=>{
        const path=new URL(route.request().url()).pathname
        const response=await route.fetch({url:'http://127.0.0.1:'+server.address().port+path})
        await route.fulfill({response})
      })
    }
    const page=await context.newPage()
    page.setDefaultTimeout(7000)
    const panel=page.locator('.agent-control'),errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    const button=name=>panel.getByRole('button',{name,exact:true})
    async function open(id){
      const route=new URL(site);route.hash=id
      await page.goto(route.href,{waitUntil:'domcontentloaded'})
      await panel.waitFor()
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),id+' fits '+width)
    }
    async function generate(source='service'){
      if(local) await panel.getByLabel('Execution model').selectOption(source)
      if(await button('Generate result').count())await button('Generate result').click()
    }
    await open('agent-api-loop-control-stop-when')
    await panel.getByText('3 executed steps').waitFor()
    await panel.getByLabel('Stop when a card is marked').uncheck()
    await panel.getByText('4 executed steps').waitFor()
    await panel.getByLabel('Review request').fill('Inspect the local proofs')
    await panel.getByLabel('Stop on the ink swatch result').check()
    await generate()
    await panel.getByText('2 executed steps').waitFor()
    await open('agent-api-prepare-step-trim-messages')
    await panel.getByLabel('Keep recent turns').selectOption('1')
    await panel.getByLabel('Follow-up turn').fill('Check the final leaf.')
    await panel.getByLabel('Compare with an untrimmed run').check()
    await generate()
    await panel.getByText('3 messages received by the model').waitFor()
    await panel.getByText('Untrimmed run · 11 messages').click()
    await panel.getByText('Choose the trim size.',{exact:true}).last().waitFor()
    await panel.getByLabel('Inspect call').selectOption('0')
    await panel.getByText('1 message received by the model').waitFor()
    await panel.getByText('Untrimmed run · 9 messages').waitFor()

    await open('agent-api-call-options-customer-context')
    await panel.getByLabel('Customer').selectOption('archive')
    await panel.getByLabel('Priority').selectOption('urgent')
    await generate()
    await panel.getByText(/North Archive · Preservation desk/).waitFor()
    await panel.getByText('pageCoordinator',{exact:true}).waitFor()
    await open('agent-api-structured-agent-output-choice')
    await button('Bind the proof').click()
    await generate()
    await panel.locator('.agent-result strong').filter({hasText:'Production'}).waitFor()
    await panel.getByLabel('Test an invalid model response').check()
    await generate()
    await panel.getByRole('alert').waitFor()
    await panel.getByLabel('Test an invalid model response').uncheck()
    if(local) {
      const prior=gatewayCalls.length
      await panel.getByLabel('Execution model').selectOption('gateway')
      await panel.getByLabel('Intake note').fill('Unexpected response')
      assert.equal(gatewayCalls.length,prior,'editing sends no gateway call')
      await button('Generate result').click()
      await panel.getByRole('alert').getByText(/SDK rejected/).waitFor()
      await panel.getByLabel('Intake note').fill('Please send the edition')
      await button('Generate result').click()
      await panel.locator('.agent-result strong').getByText('Dispatch').waitFor()
      await panel.getByText('Show SDK example').click()
      await button('Copy SDK example').click()
      assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/Please send the edition/)
    }
    await open('agent-api-structured-agent-output-array')
    await button('Binding run').click()
    await generate()
    await panel.getByText('2 validated items').waitFor()
    await panel.getByLabel('Test an invalid model response').check()
    await generate()
    await panel.getByRole('alert').waitFor()
    await panel.getByLabel('Test an invalid model response').uncheck()
    await generate()
    await panel.getByText('Staple the spine',{exact:true}).waitFor()

    await open('tool-api-context')
    await panel.getByLabel('Tool execution context').selectOption('bindery')
    await panel.getByText('B4 · 11:30').waitFor()
    await panel.getByLabel('Tool room argument').selectOption('press')
    await generate()
    await panel.getByText('P1 · 09:00').waitFor()
    await panel.getByText('{"room":"press"}',{exact:true}).waitFor()
    assert.deepEqual(errors,[])
    await context.close()
  }
  console.log('Passed six SDK controls on desktop and mobile'+(local?' with both HTTP execution modes.':'.'))
} finally {
  await browser.close()
  await new Promise(resolve=>{server.close(resolve);server.closeAllConnections()})
}
