import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

export async function verifyImageUploads(page,site){
  const desk=page.locator('.fwi-desk')
  const open=async id=>{await page.goto(new URL('#'+id,site).href);await desk.waitFor()}
  const button=name=>desk.getByRole('button',{name,exact:true})
  const expand=async title=>{const el=desk.locator('summary').getByText(title,{exact:true});if(!await el.evaluate(e=>e.parentElement.open))await el.click()}
  const upload=async(label,files)=>{await desk.getByLabel(label,{exact:true}).setInputFiles(files)}
  const download=async name=>{const transfer=page.waitForEvent('download');await button(name).click();const item=await transfer;return readFile(await item.path())}
  const png=async(name,width,height,color,text=[])=>({name,mimeType:'image/png',buffer:Buffer.from(await page.evaluate(({width,height,color,text})=>{
    const c=document.createElement('canvas');c.width=width;c.height=height;const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,width,height);x.fillStyle='#101010';x.font='bold 42px Arial';text.forEach((line,i)=>x.fillText(line,36,80+i*72));return c.toDataURL().split(',')[1]
  },{width,height,color,text}),'base64')})
  async function pixels(bytes){return page.evaluate(async base=>{const image=new Image();image.src='data:image/png;base64,'+base;await image.decode();const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const x=c.getContext('2d');x.drawImage(image,0,0);const at=(p,q)=>Array.from(x.getImageData(Math.floor(p*c.width),Math.floor(q*c.height),1,1).data);return {w:c.width,h:c.height,center:at(.5,.5),left:at(.1,.5),other:at(.8,.25)}},bytes.toString('base64'))}
  const red=await png('red.png',240,160,'#e20000'),blue=await png('blue.png',120,120,'#0000de')
  const receipt=await png('harbor.png',660,340,'white',['HARBOR STUDIO','RECEIPT 7482','TOTAL 93.42'])
  await open('region-overlay');await expand('Scan a receipt');await upload('Upload receipt image',receipt)
  const list=desk.getByRole('list',{name:'Detected text lines'});await list.getByRole('button',{name:/TOTAL 93\.42/}).waitFor({timeout:80000});await list.getByRole('button',{name:/TOTAL 93\.42/}).click()
  const box=desk.getByRole('button',{name:'Locate line 3'});assert.equal(await box.getAttribute('aria-pressed'),'true');await box.press('Enter')
  await desk.getByLabel('Verified text').fill('Confirmed total 93.42');await button('Confirm line').click()
  const evidence=JSON.parse(await download('Export OCR evidence'));assert.equal(evidence.width,660);assert.equal(evidence.height,340)
  const total=evidence.lines.find(row=>row.value==='Confirmed total 93.42');assert.equal(total.verified,true);assert.ok(total.confidence>70&&total.confidence<=100);assert.match(total.original,/TOTAL 93\.42/);assert.ok(total.pixels.x>=25&&total.pixels.x<=50&&total.pixels.y>175&&total.pixels.y<240);assert.equal(evidence.history.length,1)
  await page.reload();await expand('Scan a receipt');await upload('Upload receipt image',receipt);await list.getByText('Confirmed total 93.42').waitFor({timeout:80000})
  await open('point-and-ask');await expand('Pin an uploaded screenshot');await upload('Screenshot image',receipt)
  const detected=desk.getByRole('combobox',{name:'Detected line'});await detected.waitFor({timeout:80000});await detected.selectOption({label:'TOTAL 93.42'});await button('Pin detected line').click();await button('Inspect pinned evidence').click();await desk.getByRole('region',{name:'Pinned screenshot evidence'}).getByText(/TOTAL 93\.42/).waitFor()
  const pin=JSON.parse(await download('Export pinned evidence')).pins[0];assert.match(pin.line.text,/TOTAL 93\.42/);assert.ok(pin.pixelY>=total.pixels.y&&pin.pixelY<=total.pixels.y+total.pixels.height)

  await page.reload();await expand('Pin an uploaded screenshot');await upload('Screenshot image',receipt);await button('Remove screenshot pin 1').waitFor({timeout:80000})

  await open('edit-region');await expand('Retouch another image');await upload('Image to retouch',red);await desk.getByText('Local image ready.').waitFor();await button('Freehand').click();await button('Small brush').click()
  const stage=desk.locator('.fwi-draw');await stage.scrollIntoViewIfNeeded();const area=await stage.boundingBox()
  await page.mouse.move(area.x+area.width*.15,area.y+area.height*.25);await page.mouse.down();await page.mouse.move(area.x+area.width*.85,area.y+area.height*.75,{steps:12});await page.mouse.up()
  await desk.getByLabel('Edit instruction').fill('Make this grayscale');await button('Apply local edit').click();await desk.getByText('Graphite applied inside the selected region.').waitFor()
  const first=await download('Download edit'),colors=await pixels(first);assert.deepEqual(colors.other,[226,0,0,255]);assert.equal(colors.center[0],colors.center[1]);assert.deepEqual([colors.w,colors.h],[240,160])
  await desk.getByLabel('Edit instruction').fill('Brighten this region with clear light');await button('Apply local edit').click();await desk.getByText('Edit 2 of 2',{exact:true}).waitFor();await button('Undo edit').click();await desk.getByText('Edit 1 of 2',{exact:true}).waitFor();assert.deepEqual(await download('Download edit'),first)
  await button('Redo edit').click();await desk.getByText('Edit 2 of 2',{exact:true}).waitFor()

  await open('before-after');await expand('Compare your images');await upload('Original image',red);await desk.getByText('Original image loaded.').waitFor();await upload('After image',blue);await button('Use after image').waitFor();const slider=desk.getByRole('slider');await slider.press('Home');await slider.press('ArrowRight');await expand('Comparison history');await button('Save view').click();await slider.press('End');await button('Restore uploaded pair · 1%').click();assert.equal(await slider.inputValue(),'1')
  const stage2=desk.locator('.fwi-compare');await stage2.scrollIntoViewIfNeeded();const a=await stage2.boundingBox();await page.mouse.click(a.x+a.width*.3,a.y+a.height*.5);const compared=await pixels(await download('Export split PNG'));assert.deepEqual([compared.w,compared.h],[240,160]);assert.deepEqual(compared.left,[226,0,0,255]);assert.deepEqual(compared.center,[0,0,222,255]);
  await open('image-results');await expand('Review your results');await upload('Candidate images',[red,blue]);const gallery=desk.getByRole('group',{name:'Image results'});await gallery.getByRole('button',{name:/blue\.png/}).click();const picked=await pixels(await download('Download selected'));assert.deepEqual([picked.w,picked.h],[120,120]);assert.deepEqual(picked.center,[0,0,222,255])
  await open('openai-image-loader');await expand('Measure an image transfer');const url=await desk.locator('.fwi-loader-photo img').first().evaluate(image=>image.src)
  await page.route(url,route=>route.fulfill({status:503,body:'Gallery image unavailable'}),{times:1});await button('Fetch gallery image').click();await desk.getByText('Image request failed · HTTP 503').waitFor()
  let release;const held=new Promise(resolve=>{release=resolve});await page.route(url,async route=>{await held;await route.abort().catch(()=>{})},{times:1});await button('Fetch gallery image').click();await button('Cancel transfer').click();await desk.getByText('Transfer canceled.').waitFor();release();await button('Fetch gallery image').click();await desk.getByText(/Decoded 1536 × 1024 · [\d,]+ bytes/).waitFor()
  console.log('Verified actual OCR confidence/coordinates, durable text corrections, pinned evidence, freehand PNG history, uploaded comparison pixels, candidate PNG selection and HTTP transfer recovery.')
}
