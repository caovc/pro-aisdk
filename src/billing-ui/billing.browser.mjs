import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs'
const site=new URL(process.env.SMOKE_SITE_URL||process.argv[2]||'http://127.0.0.1:5173/')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
const context=await browser.newContext({viewport:{width:1360,height:920}})
const page=await context.newPage(), peer=await context.newPage(),errors=[]
for(const tab of [page,peer]){tab.setDefaultTimeout(9000);tab.on('pageerror',e=>errors.push(e.message))}
const open=async(tab,id)=>{await tab.goto(new URL('#'+id,site).href);await tab.locator('.bill-ui').waitFor()}
const ui=tab=>tab.locator('.bill-ui')
const button=(p,name)=>ui(p).getByRole('button',{name,exact:true})
const expand=async(tab,name)=>{const summary=ui(tab).locator('summary').getByText(name,{exact:true});if (!await summary.evaluate(s=>s.parentElement.open))await summary.click()}
const upload=async(tab,rows)=>{await expand(tab,'Import usage records');await ui(tab).getByLabel('SDK or Gateway usage file').setInputFiles({name:'usage.jsonl',mimeType:'application/json',buffer:Buffer.from(rows.map(row=>JSON.stringify(row)).join('\n'))})}
async function save(tab,name){const next=tab.waitForEvent('download');await button(tab,name).click();const item=await next;return {name:item.suggestedFilename(),bytes:await readFile(await item.path())}}
try{
  await open(page,'checkout-summary');await expand(page,'Promotion code');await ui(page).getByLabel('Code',{exact:true}).fill('STUDIO15');await button(page,'Apply').click();await button(page,'Review checkout').click()
  await ui(page).getByText(/Local estimate ready.*\$56.12/).waitFor();await page.reload();await expand(page,'Saved checkout estimates (1)')
  const quote=JSON.parse((await save(page,'Download estimate')).bytes);assert.equal(quote.quote.due,5612);assert.equal(quote.promo,true)
  await open(page,'invoice-history');await button(page,'Failed').click()
  const fixture=await save(page,'Download invoice FW-2610');assert.match(fixture.bytes.toString(),/Failed[\s\S]+Total \$46.10/)
  await button(page,'Simulate successful retry').click();await ui(page).getByText('One invoice due',{exact:true}).waitFor();await page.reload();await ui(page).getByText('One invoice due',{exact:true}).waitFor()
  await open(peer,'usage-meter');await ui(peer).getByText('70,000',{exact:true}).waitFor()
  await button(peer,'Simulate 10,000-token run').click();await ui(peer).getByText('Usage credits',{exact:true}).waitFor()
  const a={response:{id:'west',modelId:'Atlas',timestamp:'2026-03-31T22:15:00-03:00'},usage:{inputTokens:70000,outputTokens:12000},providerMetadata:{gateway:{cost:'1.004'}}}
  const b={id:'east',model:'Echo',day:'2026-04-02',inputTokens:1000,outputTokens:0,totalCost:.004}
  await Promise.all([upload(page,[a]),upload(peer,[b])]);await ui(peer).getByText('2 imported records · 83,000 tokens',{exact:true}).waitFor()
  await ui(page).getByText('$1.01',{exact:true}).waitFor();await upload(page,[a,b]);await ui(page).getByText('Added 0 · updated 0 · already recorded 2',{exact:true}).waitFor()
  await upload(page,[{...b,id:'skip-me'}, {...b,totalCost:1.2}]);await ui(page).getByText('Conflicting usage for east. No records added.',{exact:true}).waitFor()
  await expand(page,'Reconcile statement amount');await ui(page).getByLabel('Statement total in USD').fill('1.00');await button(page,'Compare total').click()
  await ui(page).getByText('Statement amount does not match the imported charges.',{exact:true}).first().waitFor()
  await ui(page).getByLabel('Statement total in USD').fill('1.01');await button(page,'Compare total').click();await ui(page).getByText(/2 records · 83,000 tokens · Reconciled/).waitFor()
  await page.reload();await peer.reload();await ui(page).getByText(/2 records · 83,000 tokens · Reconciled/).waitFor();await ui(peer).getByText('3,000',{exact:true}).waitFor()
  const out=await save(page,'Download usage statement'),statement=JSON.parse(out.bytes);assert.equal(out.name,'usage-2026-04.json');assert.equal(statement.reportedMicros,1008000);assert.equal(statement.reconciled,true);assert.deepEqual(statement.results.map(row=>row.id),['west','east'])
  await expand(page,'Printable statement');const file=await save(page,'Download PDF');assert.equal(file.name,'usage-2026-04.pdf');const reader=getDocument({data:new Uint8Array(file.bytes),useSystemFonts:true});const pdf=await reader.promise
  const text=(await (await pdf.getPage(1)).getTextContent()).items.map(item=>item.str).join(' ');assert.match(text,/\$1\.01 USD/);assert.match(text,/Atlas/);await reader.destroy()
  const november={id:'nov',day:'2026-11-14',model:'Echo',inputTokens:110001,outputTokens:0};await upload(peer,[november]);await ui(peer).getByText(/10,001 over allowance and credits/).waitFor()
  await ui(page).getByLabel('Usage month').selectOption('2026-11');await ui(page).getByText(/1 unpriced/).waitFor()
  await open(page,'upgrade-paywall');await ui(page).getByText('2026-11 · 110,001 of 80,000 tokens').waitFor();await button(page,'Close offer').click();await ui(page).getByLabel('Research brief').fill('Keep the north pier sources.');await button(page,'Run source review').click();await button(page,'monthly').click();await button(page,'Add seat').click();await ui(page).getByText('$72.00',{exact:false}).first().waitFor();await button(page,'Preview access').click();await button(page,'Run source review').click();await page.reload();await ui(page).getByText(/Local review queued for “Keep the north pier sources/).waitFor();await button(page,'Restore feature gate').click();await ui(page).getByRole('dialog').waitFor()
  for(const width of [1360,390]){await page.setViewportSize({width,height:900});for(const id of ['checkout-summary','invoice-history','usage-meter','upgrade-paywall']){await open(page,id);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id+' overflow')}}
  assert.deepEqual(errors,[]);console.log('PASS checkout quote, cross-tab measured usage, invoice reconciliation, PDF/JSON readback and persistent paywall at 1360px and 390px.')
}finally{await browser.close()}
