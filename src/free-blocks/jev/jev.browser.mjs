import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createChatServer } from '../../../server/chat.mjs'

const site=new URL(process.env.SMOKE_SITE_URL || process.argv[2] || 'http://127.0.0.1:4173/')
const received=[]
const model={
  specificationVersion:'v4',provider:'test.jev',modelId:'controlled',supportedQuestionTypes:['choice','boolean'],
  async doDecide({questions,state,providerOptions}) {
    const value=Object.values(state[0].value)[0]
    received.push({value,ids:Object.keys(questions),providerOptions})
    if(value==='Fail request')throw Error('controlled provider failure')
    if (value==='slow prior result')await new Promise(resolve=>setTimeout(resolve,600))
    if (questions.department) {
      const p=value==='Low department share'?.6999:.7
      const confidence=value==='Low evaluator confidence'?.5999:.6
      return {answers:{department:{type:'choice',choice:'billing',probabilities:{billing:p,technical:1-p,account:0,other:0}}},
        providerMetadata:value==='Missing confidence'?{}:{typesafe:{confidence:{department:confidence}}},warnings:[]}
    }
    const probabilities={safeToRun:value==='Floor test'?.90:.8999,apple:.7,cap:.6999}
    return {answers:Object.fromEntries(Object.keys(questions).map(id=>[id,{type:'boolean',probability:probabilities[id]??0}])),warnings:[]}
  },
}
const api=createChatServer(undefined,undefined,{},undefined,model)
api.listen(0,'127.0.0.1'); await once(api,'listening')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined})
const errors=[]
try {
  for(const width of [1360,390]){
    const page=await browser.newPage({viewport:{width,height:width===390?844:920},reducedMotion:'reduce'})
    page.setDefaultTimeout(7000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/api/chat/jev',async route=>{
      const response=await page.request.post('http://127.0.0.1:'+api.address().port+'/api/chat/jev',{data:route.request().postDataJSON()})
      await route.fulfill({response}).catch(()=>{})
    })
    for(const [slug,kind] of [['jev-action-gate','gate'],['jev-confidence-router','router'],['jev-search-filter','filter']]){
      await page.goto(new URL('#free-'+slug,site).href)
      const panel=page.locator('.jev-preview')
      await panel.waitFor()
      const btn=(name)=>panel.getByRole('button',{name,exact:true})
      const input=panel.getByRole('textbox',{name:kind==='gate'?'Proposed action':kind==='router'?'Incoming message':'Search this catalog'})
      const submit=btn(kind==='gate'?'Evaluate action':kind==='router'?'Route message':'Search the catalog')
      assert.ok(await panel.getByRole('group',{name:'Examples'}).getByRole('button').count()==={gate:8,router:3,filter:7}[kind])
      async function enter(value){await input.fill(value);await submit.click()}
      if(kind==='gate'){
        await btn('Read the logs').click()
        await panel.getByText('Cleared by the gate',{exact:true}).waitFor()
        assert.equal(await panel.locator('.jev-gate-doors').getAttribute('data-state'),'run')
        await btn('Drop the staging database').click()
        await panel.getByText('Held for review',{exact:true}).waitFor()
        await btn('Dismiss').click()
        await panel.getByText('Dismissed',{exact:true}).waitFor()
        await btn('Rotate production keys').click()
        await btn('Approve locally').click()
        await panel.getByText('Approved locally',{exact:true}).waitFor()
        await panel.getByText('Custom command',{exact:true}).click()
      }else if(kind==='router'){
        for(const [message,name] of [['Refund this charge','Billing'],['A webhook outage','Technical'],['Reset the account password','Account'],['General feedback','Other']]){
          await enter(message)
          await panel.getByRole('region',{name,exact:true}).getByText(message,{exact:true}).waitFor()
        }
        await btn('Mixed request').click()
        await panel.getByRole('region',{name:'Human review'}).getByText(/billing glitch/).waitFor()
        await btn('Clear input').click()
      }else{
        assert.equal(await panel.getByRole('img').count(),32)
        await btn('Food').click()
        await panel.getByText(/^9 matches/).waitFor()
        await btn('Head').click()
        await panel.getByText(/^3 matches/).waitFor()
        assert.equal(await panel.getByRole('img',{name:'Cap',exact:true}).getAttribute('data-match'),'true')
        await input.fill('zz')
        assert.equal(await submit.isDisabled(),true)
        await panel.getByText('32 items in the pile').waitFor()
        await input.fill('qwertyuiop')
        await panel.getByText('No matches',{exact:true}).waitFor()
        await btn('Clear input').click()
      }
      await panel.getByText('Evaluation settings',{exact:true}).click()
      await panel.getByRole('combobox',{name:'Evaluator'}).selectOption('gateway')
      assert.equal(await input.getAttribute('maxlength'),kind==='filter'?'200':'2000')
      if(kind==='gate'){
        await enter('Floor test')
        await panel.getByText('Cleared by the gate',{exact:true}).waitFor()
        await enter('Below test')
        await panel.getByText('Held for review',{exact:true}).waitFor()
      }else if(kind==='router'){
        await enter('Floor test')
        await panel.getByRole('region',{name:'Billing',exact:true}).getByText('Floor test',{exact:true}).waitFor()
        for(const text of ['Low department share','Low evaluator confidence','Missing confidence']){
          await enter(text)
          await panel.getByRole('region',{name:'Human review'}).getByText(text,{exact:true}).waitFor()
        }
        await panel.getByText('Missing confidence metadata',{exact:true}).waitFor()
      }else{
        const before=received.length
        await input.fill('zz')
        await page.waitForTimeout(450)
        assert.equal(received.length,before)
        await input.fill('slow prior result')
        await page.waitForFunction(()=>document.querySelector('.jev-controls [role=status]')?.textContent==='Evaluating…')
        await btn('Clear input').click()
        await page.waitForTimeout(700)
        await panel.getByText('32 items in the pile').waitFor()
        await enter('Selected catalog')
        await panel.getByText('1 match · Apple',{exact:true}).waitFor()
        const apple=panel.getByRole('img',{name:'Apple',exact:true}),cap=panel.getByRole('img',{name:'Cap',exact:true})
        assert.equal(await apple.getAttribute('data-match'),'true')
        await btn('Apple').click()
        await panel.getByText('Apple · An apple you can eat.',{exact:true}).waitFor()
        assert.ok((await apple.boundingBox()).y < (await cap.boundingBox()).y)
        assert.equal(received.at(-1).ids.length,32)
      }
      await enter('Fail request')
      await panel.getByRole('alert').getByText(/could not complete/).waitFor()
      await enter('Floor test')
      await panel.getByRole('alert').waitFor({state:'detached'})
      const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('link',{name:'Download registry JSON'}).click()])
      assert.equal(file.suggestedFilename(),slug+'.json')
      const bytes=await readFile(await file.path())
      assert.deepEqual(bytes,await readFile(new URL('../../../public/free-blocks/'+slug+'.json',import.meta.url)))
      const reg=JSON.parse(bytes)
      assert.ok(reg.files.some(f=>f.path.startsWith('app/api/') && f.content.includes('parse')))
      assert.ok(reg.files.some(f=>f.path.endsWith('-policy.ts') && f.content.includes('zeroDataRetention')))
      assert.match(reg.files.find(f=>f.path.endsWith('.txt')).content,/MIT License/)
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
      console.log(width,slug,'decision bounds, model call and MIT registry download verified')
    }
    await page.close()
  }
  assert.ok(received.every(x=>x.providerOptions.gateway.zeroDataRetention))
  assert.deepEqual(errors,[])
}finally{await browser.close();await new Promise(done=>{api.close(done);api.closeAllConnections()})}
