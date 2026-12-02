import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

export async function verifyRecordings(page, url) {
  const panel = page.locator('main .preview')
  const open = id => page.goto(new URL('#' + id, url).href)
  await open('run-receipt')
  await panel.getByRole('combobox', {name:'Run'}).selectOption('FW-217')
  const downloaded = page.waitForEvent('download')
  await panel.getByRole('button', {name:'Export receipt'}).click()
  const file = await downloaded
  assert.equal(file.suggestedFilename(), 'FW-217-receipt.json')
  const { receipt } = JSON.parse(await readFile(await file.path(), 'utf8'))
  assert.equal(receipt.tokens, 3382)

  await open('trace-viewer')
  await panel.getByText('Rank results · Failed', {exact:true}).waitFor()
  await panel.getByRole('button', {name:/Extract topics/}).click()
  await panel.getByText('Extract topics · Completed', {exact:true}).waitFor()

  await open('run-log')
  await panel.getByRole('combobox', {name:'Run status', exact:true}).selectOption('Failed')
  await panel.getByText('1 matching run', {exact:true}).waitFor()
  await panel.getByRole('searchbox').fill('No such run')
  await panel.getByText('0 matching runs', {exact:true}).waitFor()

  await open('request-log')
  await panel.getByRole('checkbox', {name:'Errors only'}).check()
  await panel.getByRole('combobox').selectOption('Linden')
  await panel.getByText('1 matching request', {exact:true}).waitFor()
  await panel.getByText('HTTP 429', {exact:true}).click()
  await panel.locator('p').getByText(/Provider concurrency limit reached/).waitFor()

  await open('rate-limit-status')
  await panel.getByRole('spinbutton').fill('2000')
  const send = panel.getByRole('button',{name:'Send sample request'})
  await send.click()
  await panel.getByText('Request accepted.',{exact:true}).waitFor()
  await send.click()
  await panel.getByText('Request rejected by the current quota.',{exact:true}).waitFor()
  await panel.getByRole('button',{name:'Advance 30 seconds'}).click()
  await panel.getByRole('button',{name:'Advance 30 seconds'}).click()
  await send.click()
  await panel.getByText('Request accepted.',{exact:true}).waitFor()
  await verifyCapturedRequests(page, url)
}

// Runs against the deployed Pages app too. Only localhost enables the diagnostic HTTP service.
export async function verifyCapturedRequests(page, url) {
  const site = new URL(url)
  const panel = page.locator('main .preview')
  const open = id => page.goto(new URL('#' + id, site).href)
  await open('request-log')
  await panel.getByRole('button', {name:'Record gallery request'}).click()
  await panel.getByText(/Recorded HTTP 200/).waitFor()
  await panel.getByRole('combobox').selectOption('Gallery HTTP')
  const summary=panel.locator('.rec-request summary').first()
  await summary.click()
  assert.match(await panel.locator('details[open] pre').innerText(), /North pier field notes/)
  await panel.getByRole('button',{name:'Request',exact:true}).click()
  assert.match(await panel.locator('details[open] pre').innerText(), /dispatch.json/)
  const download=page.waitForEvent('download')
  await panel.getByRole('button',{name:'Export matching requests'}).click()
  const exchanges=JSON.parse(await readFile(await (await download).path(),'utf8'))
  assert.equal(exchanges[0].request.http.body.entries,3)
  assert.equal(exchanges[0].request.http.path,new URL('recordings/dispatch.json',site).pathname)
  await open('trace-viewer')
  await panel.getByRole('button',{name:/Receive headers/}).click()
  assert.match(await panel.locator('.rec-inspector pre').innerText(),/content-type/)
  await panel.getByRole('button',{name:/Read response body/}).click()
  assert.match(await panel.locator('.rec-inspector pre').innerText(),/North pier/)
  await open('run-log');await page.reload()
  await panel.getByRole('searchbox').fill('gallery')
  await panel.getByText('1 matching run',{exact:true}).waitFor()
  await panel.getByRole('button',{name:/Receive headers/}).waitFor()

  await open('run-receipt')
  await panel.getByText('Import SDK usage',{exact:true}).click()
  await panel.getByLabel('Usage JSON').setInputFiles({name:'usage.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({model:'test-model',totalCost:.024,inputTokens:200,outputTokens:88,inputTokenDetails:{cacheReadTokens:20,cacheWriteTokens:5},outputTokenDetails:{reasoningTokens:30}}))})
  await panel.getByText('$0.02400',{exact:true}).waitFor()
  assert.match(await panel.locator('.rec-categories').innerText(), /Reasoning\s+30/)
  const receipt=page.waitForEvent('download');await panel.getByRole('button',{name:'Export receipt'}).click()
  const exported=JSON.parse(await readFile(await (await receipt).path(),'utf8'))
  assert.equal(exported.outputTokenDetails.reasoningTokens,30);assert.equal(exported.inputTokens,200)

  await open('rate-limit-status')
  await panel.getByRole('button',{name:'Limited',exact:true}).click()
  await panel.getByText('60s',{exact:true}).waitFor()
  await panel.getByText('Inspect response headers',{exact:true}).click()
  await panel.getByLabel('Response headers',{exact:true}).fill('X-RateLimit-Limit-Requests: 80\nX-RateLimit-Remaining-Requests: 7\nX-RateLimit-Limit-Tokens: 1000\nX-RateLimit-Remaining-Tokens: 65')
  await panel.getByRole('button',{name:'Apply header snapshot'}).click()
  await panel.getByText('7 / 80 requests remaining · 65 / 1000 tokens remaining').waitFor()
  if (!['localhost','127.0.0.1','[::1]'].includes(site.hostname)) return
  const {createChatServer}=await import('../server/chat.mjs')
  const {once}=await import('node:events')
  const api=createChatServer();api.listen(0,'127.0.0.1');await once(api,'listening')
  let calls=0
  const route='**/api/chat/diagnostics'
  await page.route(route,async interception=>{
    calls++
    const response=await interception.fetch({url:'http://127.0.0.1:'+api.address().port+'/api/chat/diagnostics'})
    await interception.fulfill({response})
  })
  try {
    const send=panel.getByRole('button',{name:'Send local HTTP request'})
    for(const expected of ['1 / 2 requests remaining','0 / 2 requests remaining']) {
      await send.click();await panel.getByText(expected,{exact:true}).waitFor()
    }
    await send.click();await panel.getByText(/Recorded HTTP 429/).waitFor()
    assert.equal(await send.isDisabled(),true)
    await panel.getByRole('button',{name:'Retry when ready'}).click()
    await panel.getByText(/Recorded HTTP 200/).waitFor({timeout:12000})
    assert.equal(calls,4)
    await open('request-log')
    await panel.getByRole('combobox').selectOption('Local HTTP')
    await panel.getByRole('checkbox',{name:'Errors only'}).check()
    await panel.getByText('1 matching request',{exact:true}).waitFor()
    await panel.getByText('HTTP 429',{exact:true}).click()
    assert.match(await panel.locator('details[open] pre').innerText(),/retry-after/)
  } finally {await page.unroute(route);api.closeAllConnections();await new Promise(resolve=>api.close(resolve))}
}
