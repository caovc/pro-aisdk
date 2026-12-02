import assert from 'node:assert/strict'
import {convertToModelMessages,validateUIMessages,generateImage} from 'ai'
import {MockImageModelV3} from 'ai/test'
import {readFile} from 'node:fs/promises'

export async function verifyImageUploads(page,site){
  const desk=page.locator('.fwi-desk')
  const open=async id=>{await page.goto(new URL('#'+id,site).href);await desk.waitFor()}
  const button=name=>desk.getByRole('button',{name,exact:true})
  const expand=async title=>{const el=desk.locator('summary').getByText(title,{exact:true});if(!await el.evaluate(e=>e.parentElement.open))await el.click()}
  const upload=async(label,files)=>{await desk.getByLabel(label,{exact:true}).setInputFiles(files)}
  const download=async name=>{const transfer=page.waitForEvent('download');await button(name).click();const item=await transfer;return readFile(await item.path())}
  async function drag(stage,x1,y1,x2,y2){
    await stage.scrollIntoViewIfNeeded()
    const r=await stage.boundingBox()
    await page.mouse.move(r.x+r.width*x1,r.y+r.height*y1)
    await page.mouse.down()
    await page.mouse.move(r.x+r.width*x2,r.y+r.height*y2,{steps:8})
    await page.mouse.up()
  }
  async function message(){
    const data=JSON.parse(await download('Download message parts'))
    const [converted]=await convertToModelMessages(await validateUIMessages({messages:[data]}))
    assert.equal(converted.role,'user')
    assert.equal(converted.content[0].type,'text')
    assert.equal(converted.content[1].type,'file')
    assert.equal(converted.content[1].mediaType,'image/png')
    assert.match(converted.content[0].text,/Box at/)
    return {text:converted.content[0].text,bytes:Buffer.from(data.parts[1].url.split(',')[1],'base64')}
  }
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
  await open('point-and-ask')
  await drag(desk.locator('.fwi-dispatch'),.93,.88,.09,.20)
  await desk.locator('.fwi-area-mark').waitFor()
  const sample=await message()
  assert.match(sample.text,/Riley Chen/);assert.ok(sample.bytes.readUInt32BE(16)>350)
  await expand('Pin an uploaded screenshot');await upload('Screenshot image',receipt)
  const detected=desk.getByRole('combobox',{name:'Detected line'});await detected.waitFor({timeout:80000});await detected.selectOption({label:'TOTAL 93.42'});await button('Pin detected line').click();await button('Inspect pinned evidence').click();await desk.getByRole('region',{name:'Pinned screenshot evidence'}).getByText(/TOTAL 93\.42/).waitFor()
  const pin=JSON.parse(await download('Export pinned evidence')).pins[0];assert.match(pin.line.text,/TOTAL 93\.42/);assert.ok(pin.pixelY>=total.pixels.y&&pin.pixelY<=total.pixels.y+total.pixels.height)

  await drag(desk.locator('.fwi-pinboard'),.8,.75,.04,.06)
  await desk.locator('.fwi-area-mark').waitFor()
  const annotated=await message();assert.match(annotated.text,/HARBOR STUDIO.*RECEIPT 7482.*TOTAL 93.42/);assert.equal(annotated.bytes.readUInt32BE(16),660)
  const markedPixels=await pixels(annotated.bytes)
  assert.ok(markedPixels.center[2]>markedPixels.center[0])
  const boxes=JSON.parse(await download('Export pinned evidence')).pins
  assert.ok(boxes[1].width>.74&&boxes[1].height>.66);assert.equal(boxes[1].lines.length,3)
  await page.reload();await expand('Pin an uploaded screenshot');await upload('Screenshot image',receipt);await button('Remove screenshot pin 2').waitFor({timeout:80000});await desk.locator('.fwi-area-mark').waitFor()

  await open('edit-region');await expand('Retouch another image');await upload('Image to retouch',red);await desk.getByText('Local image ready.').waitFor();await button('Freehand').click();await button('Small brush').click()
  const stage=desk.locator('.fwi-draw');await stage.scrollIntoViewIfNeeded();const area=await stage.boundingBox()
  await page.mouse.move(area.x+area.width*.15,area.y+area.height*.25);await page.mouse.down();await page.mouse.move(area.x+area.width*.85,area.y+area.height*.75,{steps:12});await page.mouse.up()
  await desk.getByLabel('Edit instruction').fill('Replace this stroke with wildflowers')
  const mask=await download('Download mask PNG'),alpha=await pixels(mask)
  assert.deepEqual([alpha.w,alpha.h,alpha.center[3],alpha.other[3]],[240,160,0,255])
  const edit=JSON.parse(await download('Download edit request'))
  let received=false
  const model=new MockImageModelV3({doGenerate:async input=>{
    assert.equal(input.prompt,'Replace this stroke with wildflowers');assert.equal(input.files[0].mediaType,'image/png')
    assert.deepEqual(Buffer.from(input.mask.data),mask);assert.deepEqual((await pixels(Buffer.from(input.files[0].data))).center,[226,0,0,255]);received=true
    return {images:[input.files[0].data],warnings:[],response:{timestamp:new Date(),modelId:'offline'}}
  }})
  const sdkResult=await generateImage({...edit,model});assert.ok(received)
  await desk.getByLabel('Edit instruction').fill('Make this grayscale');await button('Apply local edit').click();await desk.getByText('Graphite applied inside the selected region.').waitFor()
  const first=await download('Download edit'),colors=await pixels(first);assert.deepEqual(colors.other,[226,0,0,255]);assert.equal(colors.center[0],colors.center[1]);assert.deepEqual([colors.w,colors.h],[240,160])
  await desk.getByLabel('Edit instruction').fill('Brighten this region with clear light');await button('Apply local edit').click();await desk.getByText('Edit 2 of 2',{exact:true}).waitFor();await button('Undo edit').click();await desk.getByText('Edit 1 of 2',{exact:true}).waitFor();assert.deepEqual(await download('Download edit'),first)
  await button('Redo edit').click();await desk.getByText('Edit 2 of 2',{exact:true}).waitFor()

  await button('Rectangle').click()
  assert.ok(await button('Download mask PNG').isDisabled())
  await drag(stage,.65,.65,.35,.35)
  const rectangle=await pixels(await download('Download mask PNG'))
  assert.deepEqual([rectangle.center[3],rectangle.left[3],rectangle.other[3]],[0,255,255])
  await open('before-after');await expand('Compare your images');await upload('Original image',red);await desk.getByText('Original image loaded.').waitFor();await upload('After image',blue);await button('Use after image').waitFor();const slider=desk.getByRole('slider');await slider.press('Home');await slider.press('ArrowRight');await expand('Comparison history');await button('Save view').click();await slider.press('End');await button('Restore uploaded pair · 1%').click();assert.equal(await slider.inputValue(),'1')
  const stage2=desk.locator('.fwi-compare');await stage2.scrollIntoViewIfNeeded();const a=await stage2.boundingBox();await page.mouse.click(a.x+a.width*.3,a.y+a.height*.5);const compared=await pixels(await download('Export split PNG'));assert.deepEqual([compared.w,compared.h],[240,160]);assert.deepEqual(compared.left,[226,0,0,255]);assert.deepEqual(compared.center,[0,0,222,255]);
  const imageVersion=desk.getByRole('group',{name:'Image versions'})
  const fixture={messages:[{role:'assistant',parts:[{type:'file',mediaType:'image/png',filename:'chat-blue.png',url:'data:image/png;base64,'+blue.buffer.toString('base64')}]},{images:sdkResult.images.map(image=>({mediaType:image.mediaType,base64:image.base64}))}]}
  await upload('Import SDK image versions',{name:'edits.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))})
  await desk.getByText('2 image versions imported.').waitFor()
  assert.equal(await imageVersion.getByRole('button').count(),3)
  assert.equal(await imageVersion.getByRole('button',{name:'Version 3 · Generated image 2'}).getAttribute('aria-pressed'),'true')
  assert.deepEqual((await pixels(await download('Use after image'))).center,[226,0,0,255])
  await imageVersion.getByRole('button',{name:'Version 2 · chat-blue.png'}).press('Enter')
  assert.deepEqual((await pixels(await download('Use after image'))).center,[0,0,222,255])
  await button('Restore uploaded pair · 1%').click()
  assert.equal(await imageVersion.getByRole('button',{name:'Version 1 · blue.png'}).getAttribute('aria-pressed'),'true')
  await open('image-results');await expand('Review your results');await upload('Candidate images',[red,blue]);const gallery=desk.getByRole('group',{name:'Image results'});await gallery.getByRole('button',{name:/blue\.png/}).click();const picked=await pixels(await download('Download selected'));assert.deepEqual([picked.w,picked.h],[120,120]);assert.deepEqual(picked.center,[0,0,222,255])
  await open('openai-image-loader');await expand('Measure an image transfer');const url=await desk.locator('.fwi-loader-photo img').first().evaluate(image=>image.src)
  await page.route(url,route=>route.fulfill({status:503,body:'Gallery image unavailable'}),{times:1});await button('Fetch gallery image').click();await desk.getByText('Image request failed · HTTP 503').waitFor()
  let release;const held=new Promise(resolve=>{release=resolve});await page.route(url,async route=>{await held;await route.abort().catch(()=>{})},{times:1});await button('Fetch gallery image').click();await button('Cancel transfer').click();await desk.getByText('Transfer canceled.').waitFor();release();await button('Fetch gallery image').click();await desk.getByText(/Decoded 1536 × 1024 · [\d,]+ bytes/).waitFor()
  console.log('Verified actual OCR, durable annotations, SDK message conversion, transparent PNG masks delivered to an offline image model, selection history, chat and SDK image version pixels, candidate downloads and HTTP recovery.')
}
