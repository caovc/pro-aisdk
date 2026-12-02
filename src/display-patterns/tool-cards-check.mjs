import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {validateUIMessages} from 'ai'

export async function verifyToolCards(browser,site) {
  for(const width of [1360,390]){
    const page=await browser.newPage({viewport:{width,height:900}})
    await page.context().grantPermissions(['clipboard-read','clipboard-write'],{origin:site.origin})
    try{
      const card=page.locator('.fwd-display')
      const button=(name)=>card.getByRole('button',{name,exact:true})
      const open=async id=>{await page.goto(new URL('#'+id,site).href);await card.waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
      await open('claude-recipe-tool')
      const overview=card.getByRole('img',{name:'The finished bowl'})
      await overview.waitFor();await button('Next recipe photo').press('Enter')
      await card.getByText('Chickpeas and greens · 2 / 3',{exact:true}).waitFor();await button('Previous recipe photo').press('ArrowLeft')
      await overview.waitFor()
      await button('More servings').click();await button('Use metric measures').click()
      await card.getByRole('checkbox',{name:'532.3 ml cooked chickpeas'}).check()
      await button('Copy recipe').click()
      const copied=await page.evaluate(()=>navigator.clipboard.readText());assert.match(copied,/3 servings/);assert.match(copied,/532.3 ml cooked chickpeas/)
      const ready=page.waitForEvent('download');await button('Download recipe').click();assert.equal(await readFile(await(await ready).path(),'utf8'),copied)
      const print=card.locator('iframe[title="Printable recipe"]')
      assert.match(await print.contentFrame().locator('body').innerText(),/532.3 ml cooked chickpeas/)
      await print.evaluate(frame=>{frame.contentWindow.print=()=>{frame.dataset.printed='yes'}});await button('Print recipe').click();assert.equal(await print.getAttribute('data-printed'),'yes')
      await page.clock.install()
      await button('Start rinse timer').click();await page.clock.fastForward(3100);await button('Pause rinse timer').click()
      assert.match(await button('Resume rinse timer').innerText(),/0:2[67]/)
      await button('Resume rinse timer').click();await page.clock.fastForward(31000);await card.getByText('Time is up').waitFor()
      await button('Reset rinse timer').click();await button('Start rinse timer').waitFor()
      await open('claude-text-tool')
      const sms=card.getByLabel('Message text'),casual=await sms.inputValue()
      await sms.fill('Carry two chargers?');await button('Polite').click();const polite=await sms.inputValue()
      await sms.fill('Please bring a form & pen.');await button('Reset message').press('Enter');assert.equal(await sms.inputValue(),polite)
      await button('Casual').click();assert.equal(await sms.inputValue(),'Carry two chargers?')
      await button('Reset message').click();assert.equal(await sms.inputValue(),casual)
      await open('claude-email-tool')
      const subject=card.getByLabel('Subject',{exact:true}),body=card.getByLabel('Email body')
      await button('Formal').click();const initial=[await subject.inputValue(),await body.inputValue()]
      await subject.fill('Dock 6 & 7');await body.fill('Café visitor\nGate #3')
      const gmail=new URL(await card.getByRole('link',{name:'Open in Gmail'}).getAttribute('href'))
      assert.equal(gmail.origin,'https://mail.google.com');assert.equal(gmail.searchParams.get('su'),'Dock 6 & 7');assert.equal(gmail.searchParams.get('body'),'Café visitor\nGate #3')
      await button('Reset email').press('Enter');assert.deepEqual([await subject.inputValue(),await body.inputValue()],initial)
      await open('claude-image-search-tool');await button('Lake at sunrise').click()
      const lightbox=page.getByRole('dialog',{name:'Image preview'})
      await lightbox.getByRole('img',{name:'Lake at sunrise'}).waitFor()
      await lightbox.getByRole('button',{name:'Next image'}).press('ArrowRight');await lightbox.getByRole('img',{name:'Chickpea field lunch'}).waitFor()
      await page.keyboard.press('Escape');assert.equal(await lightbox.count(),0);assert.ok(await button('Lake at sunrise').evaluate(el=>document.activeElement===el))
      const image=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=11;const ctx=c.getContext('2d');ctx.fillStyle='#2211ff';ctx.fillRect(0,0,11,11);return c.toDataURL()})
      const rows=[{title:'Harbor sample',url:image,sourceUrl:'https://studio.example/work',faviconUrl:image},{title:'North sample',url:image,sourceUrl:'https://survey.example/map'}]
      const messages=await validateUIMessages({messages:[{id:'field-search',role:'assistant',parts:[{type:'dynamic-tool',toolName:'image_search',toolCallId:'find-12',state:'output-available',input:{query:'harbor'},output:{images:rows}}]}]})
      await card.locator('summary').getByText('Use image search output').click()
      const input=card.getByLabel('Image search JSON')
      await input.setInputFiles({name:'response.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(messages))})
      await card.getByText('2 imported results').waitFor()
      await button('Harbor sample').locator('.fwd-source-badge img').evaluate(image=>image.decode())
      await button('Harbor sample').click();await lightbox.getByText('studio.example',{exact:true}).waitFor()
      assert.equal(await lightbox.getByRole('link',{name:'View source'}).getAttribute('href'),'https://studio.example/work')
      await lightbox.getByRole('button',{name:'Previous image'}).press('Enter');await lightbox.getByRole('img',{name:'North sample'}).waitFor()
      await lightbox.getByRole('button',{name:'Close preview'}).click()
      await input.setInputFiles({name:'unreadable.json',mimeType:'application/json',buffer:Buffer.from('{}')});await card.getByText(/Choose a completed image search/).waitFor();await button('North sample').waitFor()
    }finally{await page.close()}
  }
  console.log('Verified recipe measures, print and timers, variant-specific resets, Gmail compose parameters and SDK image search carousel at desktop and phone widths.')
}
