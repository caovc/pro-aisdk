import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { withEvidenceServer } from './evidence-server.browser.mjs'

export async function checkMeasuredContext(page, site) {
  const open = id=>page.goto(new URL('#'+id,site).href)
  await open('context-window')
  await page.getByRole('button',{name:'Measure my context'}).click()
  const view=page.getByRole('region',{name:'Measured context'})
  const button=name=>view.getByRole('button',{name,exact:true})
  await view.getByText(/Conversation history \(4\)/).click()
  await button('Keep recent turns').click()
  await view.getByText('Conversation history (2)').waitFor()
  await button('Undo history change').click()
  await view.getByText('Conversation history (4)').waitFor()
  await button('Clear conversation').click()
  await view.getByLabel('System instruction').fill('')
  await view.getByLabel('Prompt to budget').fill('你好世界')
  await view.getByLabel('Reserve for output').fill('0')
  await view.getByRole('status').filter({hasText:/^5 input tokens ·/}).waitFor()
  await view.getByLabel('Tokenizer model').selectOption('o200k_base')
  await view.getByRole('status').filter({hasText:/^2 input tokens ·/}).waitFor()
  await view.getByLabel('Working budget').fill('1')
  await view.getByText(/Over budget by 1 tokens?\./).waitFor()
  assert.ok(await button('Prepare measured request').isDisabled())
  await view.getByLabel('Working budget').fill('20')
  await view.getByText('Choose source files (0)').click()
  await view.getByLabel('Import knowledge files').setInputFiles({name:'symbols.txt',mimeType:'text/plain',buffer:Buffer.from('你好世界')})
  await view.getByRole('checkbox',{name:'symbols.txt'}).check()
  await view.getByRole('status').filter({hasText:/^4 input tokens ·/}).waitFor()
  await button('Prepare measured request').click()
  const packet=JSON.parse(await view.locator('.cm-json pre').innerText())
  assert.equal(packet.inputTokens,4); assert.deepEqual(packet.messages.map(part=>part.content),['你好世界','你好世界'])
  const capture=process.env.QUEUE_CAPTURE_DIR
  if (capture) {
    await mkdir(capture,{recursive:true})
    await view.getByText('Measured request',{exact:true}).click()
    await view.getByText(/Choose source files \(1\)/).click()
    await view.getByText(/Conversation history \(0\)/).click()
    const chrome=await page.addStyleTag({content:'.mast{visibility:hidden!important}'})
    try { await view.screenshot({path:join(capture,'tokens.png')}) } finally { await chrome.evaluate(node=>node.remove()) }
    await view.getByText(/Choose source files \(1\)/).click()
  }
  await view.getByRole('checkbox',{name:'symbols.txt'}).uncheck()
  await view.getByRole('status').filter({hasText:/^2 input tokens ·/}).waitFor()
  assert.equal(await view.locator('.cm-json pre').count(),0)
  await open('context-picker')
  const buttonNamed=name=>page.getByRole('button',{name,exact:true})
  await page.getByRole('checkbox',{name:'Interview notes',exact:true}).check()
  await page.getByRole('checkbox',{name:'Open issues',exact:true}).check()
  await page.getByLabel('Prompt with context').fill('Review this request.')
  assert.ok(await buttonNamed('Build request').isDisabled())
  await page.getByRole('checkbox',{name:'Open issues',exact:true}).uncheck()
  await buttonNamed('Build request').click()
  await page.getByText('Prepared request',{exact:true}).waitFor()
  await page.getByLabel('Prompt with context').fill('Different question')
  assert.equal(await page.getByText('Prepared request',{exact:true}).count(),0)
  await buttonNamed('My files and queue').click()
  await view.getByText(/Conversation history \(4\)/).click()
  await button('Load queue conversation').click()
  assert.equal(await view.getByLabel('Prompt to budget').inputValue(),'')
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
}

export async function checkQueueNetwork(browser,site) {
  if(!['localhost','127.0.0.1','[::1]'].includes(site.hostname)) return
  await withEvidenceServer(site,async ({root,file,firstLine,ranges})=>{
    const page=await browser.newPage({viewport:{width:390,height:844}})
    page.setDefaultTimeout(9000)
    try {
      await page.goto(new URL('#message-queue',root).href)
      const view=page.getByRole('region',{name:'Follow-up queue demo'})
      const btn=name=>view.getByRole('button',{name,exact:true})
      await view.getByLabel('Continue queue after a successful reply').uncheck()
      await view.getByText('Delivery and history',{exact:true}).click()
      await view.getByLabel('Answer source').selectOption('recording')
      await btn('Run next prompt').click()
      await view.getByText('Stream failed',{exact:true}).waitFor()
      const expectedFirst=JSON.parse(file.toString().split('\n')[0]).text
      assert.equal(await view.locator('.queue-answer').textContent(),expectedFirst)
      await page.reload()
      await btn('Retry reply').click()
      await view.getByText('Ready',{exact:true}).waitFor()
      assert.deepEqual(ranges,[0,firstLine])
      assert.equal(await view.locator('.queue-answer').textContent(),file.toString().trim().split('\n').map(line=>JSON.parse(line).text).join(''))
      await view.getByText('Delivery and history',{exact:true}).click()
      const history=view.getByRole('list',{name:'Delivered messages'})
      assert.equal(await history.getByText(/How do I stop an active reply/).count(),1)
      await view.getByLabel('Answer source').selectOption('gateway')
      await btn('Run next prompt').click()
      await view.locator('.queue-answer').getByText('The night coordinator inspects the signal before departure.').waitFor()
      await view.getByText('Ready',{exact:true}).waitFor()
      assert.equal(await history.getByText(/Explain how retries work/).count(),1)
      assert.ok(await view.evaluate(node=>node.scrollWidth<=node.clientWidth+1))
    } finally {await page.close()}
  })
}
