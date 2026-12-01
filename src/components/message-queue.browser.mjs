import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const url = new URL(process.argv[2] || 'http://127.0.0.1:5173/')
url.hash = 'message-queue'
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium'})
try {
  const page = await browser.newPage({viewport:{width:1280,height:860}})
  const errors = []
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto(url.href,{waitUntil:'domcontentloaded'})
  const view = page.locator('.queue-demo')
  const rows = view.locator('ol li')

  await view.getByLabel('Queue a follow-up',{exact:true}).fill('Compare cancellation paths')
  await view.getByRole('button',{name:'Add to queue'}).click()
  assert.equal(await rows.count(),3)
  await view.getByRole('button',{name:'Move Compare cancellation paths up'}).click()
  assert.match(await rows.nth(1).innerText(),/Compare cancellation paths/)
  await view.getByRole('button',{name:'Remove Compare cancellation paths'}).click()
  assert.equal(await rows.count(),2)
  await view.locator('summary').click()
  assert.equal(await rows.first().isVisible(),false)
  await view.locator('summary').click()

  await view.getByRole('button',{name:'Run next prompt'}).click()
  await view.getByRole('button',{name:'Test interruption'}).click()
  await view.getByText('Stream failed',{exact:true}).waitFor()
  assert.equal(await rows.count(),1)
  await view.getByRole('button',{name:'Retry reply'}).click()
  await view.getByRole('button',{name:'Stop reply'}).click()
  await view.getByText('Stopped',{exact:true}).waitFor()
  assert.equal(await rows.count(),1)
  await view.getByRole('button',{name:'Retry reply'}).click()
  await view.getByText('The queue is empty.').waitFor()
  await view.getByText('Ready',{exact:true}).waitFor()

  await page.setViewportSize({width:390,height:844})
  assert.ok(await view.evaluate(node=>node.scrollWidth <= node.clientWidth + 1))
  assert.deepEqual(errors,[])
  console.log('Passed queue editing, interruption, retry, stop, auto-dispatch and mobile checks.')
} finally {
  await browser.close()
}
