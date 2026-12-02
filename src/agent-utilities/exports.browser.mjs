import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { unzipSync } from 'fflate'
import * as XLSX from 'xlsx'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'

const base = process.argv[2] || 'http://127.0.0.1:5173/'
const shots = process.env.SCREENSHOT_DIR
if(shots) await mkdir(shots,{recursive:true})
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium'})
const workbook = XLSX.utils.book_new()
XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['Product','Note'],['Café','a, b'],['Proof','"folded"']]),'Prices')
XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['Date','Studio'],['Friday','North Studio']]),'Deliveries')
const example = XLSX.write(workbook,{type:'buffer',bookType:'biff8'})
const source = 'Studio setup\n============\n\nA **folded** proof.\n\n## Supplies\n\nUse 120 gsm.\n\n```txt\n# Inside a fence\n```\n\n# Approval\n\n[Send proof](https://example.org/proof).\n'
async function download(page,button) {
  const [d] = await Promise.all([page.waitForEvent('download'),button.click()])
  assert.equal(await d.failure(), null)
  return {name:d.suggestedFilename(), bytes:await readFile(await d.path())}
}
try {
  for (const width of [1360,390]) {
    const page=await browser.newPage({viewport:{width,height:width===390?844:920}})
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    const panel=page.locator('.au-panel')
    const button=name=>panel.getByRole('button',{name,exact:true})
    async function navigate(id){
      await page.goto(base.split('#')[0]+'#'+id,{waitUntil:'domcontentloaded'})
      await panel.waitFor()
      assert.equal(new URL(page.url()).hash,'#'+id)
      assert.ok(await page.title())
      assert.equal(await page.locator('vite-error-overlay').count(),0)
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
      if(shots) await panel.screenshot({path:shots+'/'+id+'-'+width+'.png',animations:'disabled'})
    }
    await navigate('xlsx-csv-export')
    const drop=panel.locator('.au-drop')
    await drop.evaluate((node,bytes)=>{
      const transfer=new DataTransfer()
      transfer.items.add(new File([Uint8Array.from(bytes)],'fieldwork.xls'))
      node.dispatchEvent(new DragEvent('drop',{dataTransfer:transfer,bubbles:true,cancelable:true}))
    },Array.from(example))
    await panel.getByText('fieldwork.xls 2 worksheets loaded').waitFor()
    assert.equal(await panel.getByRole('cell',{name:'Café'}).count(),1)
    const plain=await download(page,button('Download CSV'))
    assert.equal(plain.name,'Prices.csv')
    assert.equal(plain.bytes.toString(),'Product,Note\nCafé,"a, b"\nProof,"""folded"""')
    await panel.getByLabel('Include UTF-8 BOM').check()
    await panel.getByLabel('Worksheet').selectOption('1')
    await panel.getByRole('cell',{name:'Friday'}).waitFor()
    const single=await download(page,button('Download CSV'))
    assert.deepEqual([...single.bytes.subarray(0,3)],[239,187,191]);assert.equal(single.name,'Deliveries.csv')
    const bundle=await download(page,button('Download all sheets'))
    const files=unzipSync(bundle.bytes)
    assert.equal(bundle.name,'fieldwork.zip');assert.deepEqual(Object.keys(files),['Prices.csv','Deliveries.csv'])
    assert.deepEqual(Buffer.from(files['Deliveries.csv']),single.bytes)
    assert.deepEqual(Buffer.from(files['Prices.csv']).subarray(3),plain.bytes)
    await panel.getByLabel('Choose XLSX or XLS file').setInputFiles({name:'invalid.xls',mimeType:'application/vnd.ms-excel',buffer:Buffer.from('wrong file')})
    await panel.getByRole('status').getByText(/does not contain/).waitFor()
    await button('Open sample workbook').click()
    await panel.getByText('studio.xlsx 2 worksheets loaded').waitFor()
    await navigate('markdown-parser-export')
    await panel.getByLabel('Source URL').fill('https://example.org/edition')
    await panel.getByLabel('Markdown input').fill(source)
    await panel.getByText('2 parsed sections').waitFor()
    assert.deepEqual(await panel.locator('tbody th').allTextContents(),['Studio setup','Approval'])
    await button('Section ↕').click()
    assert.deepEqual(await panel.locator('tbody th').allTextContents(),['Approval','Studio setup'])
    await button('Section ↕').click()
    assert.deepEqual(await panel.locator('tbody th').allTextContents(),['Studio setup','Approval'])
    const json=JSON.parse((await download(page,button('JSON'))).bytes.toString())
    assert.equal(json.sourceUrl,'https://example.org/edition');assert.equal(json.sections.length,2)
    assert.match(json.sections[0].content,/A folded proof/);assert.match(json.sections[0].content,/# Inside a fence/)
    assert.match((await download(page,button('CSV'))).bytes.toString(),/Approval,Send proof\./)
    assert.equal((await download(page,button('MD (source)'))).bytes.toString(),source)
    assert.match((await download(page,button('MD (parsed)'))).bytes.toString(),/^# Studio setup\n/)
    const html=(await download(page,button('HTML'))).bytes.toString()
    assert.match(html,/<strong>folded<\/strong>/);assert.match(html,/<h2>Supplies<\/h2>/)
    assert.match((await download(page,button('Text'))).bytes.toString(),/Approval\nSend proof/)
    const pdf=await download(page,button('PDF'));assert.equal(pdf.name,'edition.pdf')
    const reader=getDocument({data:Uint8Array.from(pdf.bytes),useSystemFonts:true})
    try {const doc=await reader.promise;const text=await (await doc.getPage(1)).getTextContent();assert.match(text.items.map(item=>item.str).join(' '),/120 gsm/)} finally{await reader.destroy()}
    await panel.getByLabel('Markdown input').fill('')
    assert.equal(await button('HTML').isDisabled(),true)
    assert.deepEqual(errors,[])
    console.log(width+'px verified BIFF8, XLSX, single CSV, BOM, all sheets, H1 parsing, source URL, sorting and seven file downloads.')
    await page.close()
  }
} finally {await browser.close()}
