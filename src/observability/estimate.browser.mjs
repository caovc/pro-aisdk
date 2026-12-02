import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'

const site = new URL(process.env.SMOKE_SITE_URL || process.argv[2])
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || chromium.executablePath()})
try {
  for (const width of [1360,390]) {
    const context = await browser.newContext({viewport:{width,height:844}})
    const page = await context.newPage()
    await page.goto(new URL('#run-estimate',site).href)
    const card=page.locator('.fwo-price-card')
    const button=name=>card.getByRole('button',{name,exact:true})
    await card.getByText('30 credits',{exact:true}).waitFor()
    await card.getByText('Usage samples and pricing',{exact:true}).click()
    const upload = data => card.getByLabel('Import AI SDK receipts').setInputFiles({name:'usage.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
    await upload([{inputTokens:40,outputTokens:5,totalCost:0.01},{inputTokens:5000,outputTokens:0}])
    await card.getByText('Imported 2 usage receipts.').waitFor()
    await card.getByLabel('Input cost per million').fill('4')
    await card.getByLabel('Runs',{exact:true}).fill('10')
    await card.getByLabel('Credit balance').fill('14')
    await card.getByText('15 credits',{exact:true}).waitFor()
    assert.ok(await button('Reserve estimate').isDisabled())
    await card.getByRole('tab',{name:'Failed 4'}).click()
    await card.getByText('6 credits',{exact:true}).waitFor()
    await button('Reserve estimate').click()
    await card.getByText('8 credits available',{exact:true}).waitFor()
    await page.reload()
    await button('Release 6 credits').waitFor()
    await page.getByRole('tab',{name:'In dollars'}).click()
    await card.getByText('$0.15',{exact:true}).waitFor()
    const pending = page.waitForEvent('download')
    await button('Export quote').click()
    const saved = JSON.parse(await readFile(await (await pending).path(),'utf8'))
    assert.equal(saved.held.count,4)
    assert.equal(saved.availableCredits,8)
    assert.equal(saved.credits,15)
    await button('Release 6 credits').click()
    await card.getByText('14 credits available',{exact:true}).waitFor()
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await context.close()
    console.log('Imported receipt bounds, reservations and export passed at '+width+'px')
  }
} finally { await browser.close() }
