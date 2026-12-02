import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const base=process.env.SMOKE_SITE_URL||process.argv[2]||'http://127.0.0.1:5173/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try {
  const context=await browser.newContext({viewport:{width:1360,height:920}})
  const page=await context.newPage(),peer=await context.newPage(),errors=[]
  for(const tab of [page,peer]){
    tab.setDefaultTimeout(8000)
    tab.on('pageerror',e=>errors.push(e.message))
    tab.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  }
  const ids=['trial-banner','trial-ended','subscription-status','downgrade-impact','cancel-flow','plan-picker']
  const open=async(tab,id)=>{await tab.goto(new URL('#'+id,base).href);await tab.locator('.sub-panel h3').waitFor();assert.equal(new URL(tab.url()).hash,'#'+id)}
  const panel=tab=>tab.locator('.sub-panel')
  const btn=(tab,name)=>panel(tab).getByRole('button',{name,exact:true})
  const txt=(tab,text)=>panel(tab).getByText(text,{exact:true})
  const details=async(tab,summary)=>{const row=panel(tab).locator('details').filter({has:tab.locator('summary').filter({hasText:summary})});if(!await row.evaluate(el=>el.open))await row.locator('summary').click()}
  const calendar=tab=>details(tab,'Billing calendar and activity')

  await open(page,ids[0]);await details(page,'Simulate elapsed time')
  await page.getByLabel('Elapsed trial minutes').fill('20159')
  await txt(page,'1 minute remaining').waitFor()
  await btn(page,'Add demo payment method').click()
  await page.reload();await btn(page,'Remove demo payment method').waitFor()
  await details(page,'Simulate elapsed time');await btn(page,'Advance to trial end').click()
  await txt(page,'Studio plan started').waitFor()
  await page.reload();await txt(page,'Studio plan started').waitFor()

  await open(page,ids[1]);await page.getByLabel('Saved message').fill('Meet in the field office.')
  await btn(page,'Extend three days').click()
  await txt(page,'Trial extended until Dec 18, 2026 · composer available').waitFor()
  await page.reload();await btn(page,'Send local message').click()
  await txt(page,'You · Meet in the field office.').waitFor()
  await page.getByLabel('Saved message').fill('Keep the second draft.')
  await btn(page,'Advance to extension end').click()
  await txt(page,'Trial ended · conversation saved.').waitFor();assert.ok(await btn(page,'Extend three days').isDisabled())
  await page.reload();await txt(page,'You · Meet in the field office.').waitFor()
  assert.equal(await page.getByLabel('Saved message').inputValue(),'Keep the second draft.')
  await btn(page,'Use Free plan').click();await btn(page,'Send local message').click()
  await txt(page,'You · Keep the second draft.').waitFor()

  await open(page,ids[2]);await open(peer,ids[4])
  await btn(page,'Pause plan').click();await page.getByLabel('Pause duration').selectOption('2');await btn(page,'Confirm schedule').click()
  await txt(peer,'Scheduled pause · Jan 1, 2027').waitFor();await btn(peer,'Undo scheduled change').click()
  await btn(page,'Pause plan').click();await page.getByLabel('Pause duration').selectOption('2');await btn(page,'Confirm schedule').click()
  await calendar(page);await page.getByLabel('Advance billing date').fill('2026-12-31');await btn(page,'Apply date').click()
  await txt(page,'Pause scheduled').waitFor()
  await btn(page,'Advance to Jan 1, 2027').click();await txt(page,'Paused').waitFor()
  await page.reload();await txt(page,'Billing resumes on Mar 1, 2027.').waitFor()
  await calendar(page);await btn(page,'Advance to Mar 1, 2027').click();await txt(page,'Active').waitFor()

  await open(page,ids[4]);await page.getByLabel('Price',{exact:true}).check();await btn(page,'Continue').click()
  await btn(page,'Accept this option').click();await txt(page,'Scheduled discount · Apr 1, 2027').waitFor()
  await calendar(page);await btn(page,'Advance to Apr 1, 2027').click();await txt(page,'Discounted renewal').waitFor()
  assert.match(await panel(page).getByRole('listitem').filter({hasText:'Discounted renewal'}).innerText(),/\$12\.00/)
  await btn(page,'Advance to May 1, 2027').click()
  assert.match(await panel(page).getByRole('listitem').filter({hasText:/May 1, 2027/}).innerText(),/\$24\.00/)
  await page.getByLabel('Other',{exact:true}).check();await page.getByLabel('Optional note').fill('Return after the summer.')
  await btn(page,'Continue').click();await page.reload();await txt(page,'Return after the summer.').waitFor()
  await btn(page,'Confirm cancellation').click();await open(peer,ids[2]);await txt(peer,'Cancellation scheduled').waitFor()
  await calendar(peer);await txt(peer,'Other · Return after the summer.').waitFor();await btn(peer,'Advance to Jun 1, 2027').click();await txt(peer,'Cancelled').waitFor()
  await btn(peer,'Resume subscription').click();await btn(page,'Continue').waitFor()

  await open(page,ids[3]);await page.getByLabel('Target plan').selectOption('Free')
  assert.ok(await page.getByLabel('Lee · owner').isDisabled())
  await btn(page,'Review downgrade').click();await btn(page,'Confirm access changes').click()
  await page.reload();await btn(page,'Undo downgrade').waitFor();await btn(page,'Undo downgrade').click()
  await btn(page,'Review downgrade').click();await btn(page,'Confirm access changes').click()
  await calendar(page);await btn(page,'Advance to Jan 1, 2027').click();await txt(page,'Free access applied').waitFor()
  await details(page,'Workspace access and usage');await page.getByLabel('Test access as').selectOption('Dara')
  await txt(page,'Dara · Read-only · Field report available').waitFor();assert.ok(await btn(page,'Run 5,000-token task').isDisabled())
  await page.getByLabel('Test access as').selectOption('Lee');await page.getByLabel('Workspace agent').selectOption('Source checker')
  assert.ok(await btn(page,'Run 5,000-token task').isDisabled())
  await page.getByLabel('Workspace agent').selectOption('Report editor');await btn(page,'Run 5,000-token task').click()
  await txt(page,'5,000 of 8,000 tokens used').waitFor();assert.ok(await btn(page,'Run 5,000-token task').isDisabled())
  await btn(page,'Restore Collective access').click();await btn(page,'Confirm restoration').click()
  await page.getByLabel('Test access as').selectOption('Dara');await page.getByLabel('Workspace agent').selectOption('Source checker')
  await btn(page,'Run 5,000-token task').click();await txt(page,'10,000 of 240,000 tokens used').waitFor()
  await page.reload();await details(page,'Workspace access and usage');await txt(page,'10,000 of 240,000 tokens used').waitFor()

  // A fresh workspace anchors the proration example at day 15 of a 31-day period.
  const pricingContext=await browser.newContext({viewport:{width:1360,height:920}})
  const pricing=await pricingContext.newPage(),duplicate=await pricingContext.newPage();pricing.on('pageerror',e=>errors.push(e.message))
  await open(pricing,ids[5])
  assert.equal(await pricing.getByRole('progressbar',{name:/token usage/}).count(),3)
  await btn(pricing,'Preview price change').click()
  await txt(pricing,'Due now $19.74 · next renewal $60.00 · change effective Dec 15, 2026').waitFor()
  await open(duplicate,ids[5]);await btn(duplicate,'Preview price change').click()
  await Promise.all([pricing,duplicate].map(tab=>btn(tab,'Confirm plan').click()))
  await pricing.reload();await txt(pricing,'Current plan · Collective, monthly').waitFor();await calendar(pricing)
  assert.equal(await panel(pricing).getByRole('listitem').filter({hasText:'Plan changed to Collective'}).count(),1)
  await pricing.getByLabel('Billing interval').selectOption('yearly');await btn(pricing,'Preview price change').click();await btn(pricing,'Confirm plan').click()
  await btn(pricing,'Undo scheduled plan').click();await txt(pricing,'Scheduled plan change removed.').waitFor()
  await btn(pricing,'Preview price change').click();await btn(pricing,'Confirm plan').click();await calendar(pricing)
  await btn(pricing,'Advance to Jan 1, 2027').click();await txt(pricing,'Current plan · Collective, yearly').waitFor()
  await open(pricing,ids[2]);await txt(pricing,'Next renewal on Jan 1, 2028 · Collective yearly.').waitFor()
  await pricingContext.close()

  await page.setViewportSize({width:390,height:844})
  for(const id of ids){
    await open(page,id)
    assert.ok(await panel(page).evaluate(el=>el.clientWidth>=245 && document.documentElement.scrollWidth<=innerWidth),id+' mobile overflow')
    assert.equal(await page.locator('vite-error-overlay').count(),0);assert.ok(await page.title())
  }
  assert.deepEqual(errors,[])
  console.log('Verified six subscription routes, two-tab reversals, UTC boundaries, recovered drafts, retained seats, agent and token limits, proration and annual renewal.')
} finally {await browser.close()}
