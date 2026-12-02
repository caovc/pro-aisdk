import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { checkMeasuredContext, checkQueueNetwork } from './context-queue.browser.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const url = new URL(process.env.SMOKE_SITE_URL || process.argv[2] || 'http://127.0.0.1:5173/')
url.hash = 'message-queue'
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium'})
try {
  const page = await browser.newPage({viewport:{width:1280,height:860}})
  page.setDefaultTimeout(9000)
  const errors = []
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto(url.href,{waitUntil:'domcontentloaded'})
  const view = page.locator('.queue-demo')
  const rows = view.locator('.queue-list ol li')

  await view.getByLabel('Queue a follow-up',{exact:true}).fill('Compare cancellation paths')
  await view.getByRole('button',{name:'Add to queue'}).click()
  assert.equal(await rows.count(),3)
  await view.getByRole('button',{name:'Edit Compare cancellation paths',exact:true}).click()
  await view.getByLabel('Pending message text').fill('Discard this edit')
  await view.getByRole('button',{name:'Cancel edit'}).click()
  await view.getByRole('button',{name:'Edit Compare cancellation paths',exact:true}).click()
  await view.getByLabel('Pending message text').fill('Compare both cancellation paths')
  await view.getByRole('button',{name:'Save edit'}).click()
  await view.getByLabel('Queue a follow-up',{exact:true}).fill('A private draft.')
  await page.reload()
  await view.getByText('Compare both cancellation paths',{exact:true}).waitFor()
  assert.equal(await view.getByLabel('Queue a follow-up',{exact:true}).inputValue(),'A private draft.')
  await view.getByLabel('Queue a follow-up',{exact:true}).fill('')
  await view.getByRole('button',{name:'Move Compare both cancellation paths up'}).click()
  assert.match(await rows.nth(1).innerText(),/Compare both cancellation paths/)
  await view.getByRole('button',{name:'Remove Compare both cancellation paths'}).click()
  assert.equal(await rows.count(),2)
  await view.locator('.queue-list summary').click()
  assert.equal(await rows.first().isVisible(),false)
  await view.locator('.queue-list summary').click()

  await view.getByRole('button',{name:'Run next prompt'}).click()
  await view.getByText('Streaming',{exact:true}).waitFor()
  await page.reload()
  await view.getByText('Reply interrupted',{exact:true}).waitFor()
  if (process.env.QUEUE_CAPTURE_DIR) {
    await mkdir(process.env.QUEUE_CAPTURE_DIR,{recursive:true})
    await view.screenshot({path:join(process.env.QUEUE_CAPTURE_DIR,'restored.png')})
  }
  assert.equal(await rows.count(),1)
  await view.getByRole('button',{name:'Retry reply'}).click()
  await view.getByRole('button',{name:'Test interruption'}).click()
  await view.getByText('Stream failed',{exact:true}).waitFor()
  assert.equal(await rows.count(),1)
  await view.getByRole('button',{name:'Retry reply'}).click()
  await view.getByRole('button',{name:'Stop reply'}).click()
  await view.getByText('Stopped',{exact:true}).waitFor()
  assert.equal(await rows.count(),1)
  await view.getByRole('button',{name:'Edit Explain how retries work.',exact:true}).click()
  await view.getByRole('button',{name:'Retry reply'}).click()
  await view.getByText('Ready',{exact:true}).waitFor()
  assert.equal(await rows.count(),1)
  assert.ok(await view.getByRole('button',{name:'Run next prompt'}).isDisabled())
  await view.getByRole('button',{name:'Save edit'}).click()
  await view.getByText('The queue is empty.').waitFor()
  await view.getByText('Ready',{exact:true}).waitFor()

  await page.setViewportSize({width:390,height:844})
  assert.ok(await view.evaluate(node=>node.scrollWidth <= node.clientWidth + 1))
  await checkMeasuredContext(page,url)
  await checkQueueNetwork(browser,url)
  assert.deepEqual(errors,[])
  console.log('Verified queue editing, tab recovery, HTTP reconnects, Gateway dispatch, exact BPE budgets and mobile layout.')
} finally {
  await browser.close()
}
