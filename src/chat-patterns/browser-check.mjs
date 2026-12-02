import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import path from 'node:path'

const base=new URL(process.argv[2] || 'http://127.0.0.1:5173/')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium'})
const output=process.env.SCREENSHOT_DIR
try {
 if(output)await mkdir(output,{recursive:true})
 const page=await browser.newPage({viewport:{width:1220,height:860}})
 page.setDefaultTimeout(12000)
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 const preview=page.locator('.preview')
 const panel=preview.locator('.cp-shell,.cp-wizard')
 const button=name=>preview.getByRole('button',{name,exact:true})
 const click=name=>button(name).click()
 async function open(id){base.hash=id;await page.goto(base.href,{waitUntil:'domcontentloaded'});await panel.waitFor()}
 async function done(){await preview.getByRole('status').filter({hasText:/^Ready$/}).waitFor()}
 async function verify(id){
  if(output)await panel.screenshot({path:path.join(output,id+'.png')})
  await page.setViewportSize({width:390,height:844})
  assert.ok(await panel.evaluate(node=>node.scrollWidth<=node.clientWidth+1),id+' mobile component overflow')
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' mobile page overflow')
  if(output)await panel.screenshot({path:path.join(output,id+'-phone.png')})
  await page.setViewportSize({width:1220,height:860})
 }
 await open('ai-elements-tool');await click('Read Harbor');await preview.getByText('output-available',{exact:true}).waitFor();await done()
 assert.match(await preview.locator('.cp-inspector').innerText(),/Morning cloud/);await verify('ai-elements-tool')
 await click('Test missing station');await preview.getByText('output-error',{exact:true}).waitFor();await done()
 await open('ai-elements-reasoning-chat');await click('What is 15% of 240?');await done();await preview.getByText('The result is 36.').waitFor()
 await preview.locator('summary').first().click();assert.match(await preview.locator('.cp-inspector').innerText(),/percentage divided/);await verify('ai-elements-reasoning-chat')
 await click('Average 8, 12 and 16');await click('Stop');await done()
 await open('ai-elements-inline-citation');await click('Explain reduced motion');await done();await click('Open citation 2')
 assert.match(await preview.getByRole('link',{name:'Read source'}).getAttribute('href'),/w3.org/);await verify('ai-elements-inline-citation')
 await open('examples-chat-base-clone');await click('Return an item');await done();await preview.getByText(/unused items for return/).waitFor()
 await click('Minimize support chat');await click('Open studio support');await preview.getByText(/unused items for return/).waitFor();await verify('examples-chat-base-clone')
 await click('Start a new conversation');await preview.getByText('How can the studio desk help?').waitFor()
 await open('ai-sdk-gemini-flash-text');await click('Heat pumps');await done();await preview.getByText('heat pumps · installer inquiries').waitFor()
 assert.equal(await preview.locator('.cp-plot i').count(),4);await verify('ai-sdk-gemini-flash-text')
 await open('ai-sdk-prompt-few-shot');await click('Extraction');await click('Add example');await preview.getByLabel('Example 3 input').fill('Check FW-72');await preview.getByLabel('Example 3 output').fill('FW-72')
 await click('Next');await click('Run test');await click('Stop test');await preview.getByText('Test stopped.').waitFor()
 await click('Run test');await preview.locator('output').getByText('FW-56',{exact:true}).waitFor();await click('Next');await preview.getByLabel('Expected output').fill('Ticket FW-56')
 await click('Compare outputs');await preview.getByText('Outputs differ').waitFor();await click('Next');await click('Add corrected example')
 await click('2 Test');await click('Run test');await preview.locator('output').getByText('Ticket FW-56',{exact:true}).waitFor()
 await click('5 Export');assert.match(await preview.locator('pre').innerText(),/Ticket FW-56/);await click('1 Configure');await verify('ai-sdk-prompt-few-shot')
 assert.deepEqual(errors,[]);console.log('Passed all six chat and prompt routes at desktop and 390px.')
} finally {await browser.close()}
