import assert from 'node:assert/strict'
import {once} from 'node:events'
import {chromium} from 'playwright-core'
import {openWorkspaces,createInvite,createWorkspaceServer} from '../../server/workspaces.mjs'

const site=new URL(process.env.SMOKE_SITE_URL||process.argv[2]||'http://127.0.0.1:5173/')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
const db=openWorkspaces(':memory:'),api=createWorkspaceServer(db,{secure:false})
const errors=[]
try{
  api.listen(0,'127.0.0.1');await once(api,'listening')
  const root='http://127.0.0.1:'+api.address().port+'/api/workspaces/'
  async function client(name,width){
    const context=await browser.newContext({viewport:{width,height:860}})
    const post=(route,body)=>context.request.post(root+route,{headers:{'X-Commonroom-Client':'1'},data:body})
    assert.equal((await post('register',{name,password:'Draft-Workshop-Shared-801',invite:createInvite(db)})).status(),200)
    await context.route('**/api/workspaces/**',async route=>{
      const url=root+new URL(route.request().url()).pathname.split('/api/workspaces/')[1]
      await route.fulfill({response:await route.fetch({url})})
    })
    const page=await context.newPage();page.setDefaultTimeout(8000)
    page.on('pageerror',e=>errors.push(e.message))
    return {name,page,post,context}
  }
  const owner=await client('draft-owner',1360),editor=await client('draft-editor',390),reader=await client('draft-reader',390)
  for(const [user,role] of [[editor,'editor'],[reader,'reader']]){
    const token=await (await owner.post('member-invite',{name:owner.name,role})).json()
    assert.equal((await user.post('accept-invite',{name:user.name,invite:token.token})).status(),200)
  }
  const open=(user,id)=>user.page.goto(new URL('#'+id,site).href)
  const button=(el,name)=>el.getByRole('button',{name,exact:true})
  const txt=(el,name)=>el.getByText(name,{exact:true})
  async function queue(user){
    await open(user,'approval-queue')
    const shared=user.page.locator('.fwb-shared-confirmations')
    await shared.locator('summary').first().click()
    await shared.getByLabel('Review library').selectOption(owner.name)
    return shared
  }
  const source='Harbor release feedback',instructions='Prioritize the accessibility feedback.\nLeave an action item for every release owner.'
  const args={source,destination:'Review inbox',includeQuotes:true,instructions}
  const page=owner.page
  await open(owner,'edit-before-run');await page.getByLabel('Feedback source').fill('   ')
  assert.ok(await button(page,'Use these instructions').isDisabled())
  await page.getByLabel('Feedback source').fill(source)
  await page.getByLabel('Report destination').selectOption('Review inbox')
  await page.getByLabel('Include anonymized quotes').check()
  await page.getByLabel('Run instructions').fill(instructions)
  await page.getByLabel('Request shared workspace review').check();await button(page,'Use these instructions').click()
  await button(page,'Request shared approval').click();await page.getByRole('article',{name:source}).getByText('pending',{exact:true}).waitFor()
  const shared=await queue(editor),sharedRead=await queue(reader)
  const review=shared.getByRole('article',{name:source}),readOnly=sharedRead.getByRole('article',{name:source})
  await readOnly.getByText('pending',{exact:true}).waitFor()
  assert.equal(await button(readOnly,'Approve request').count(),0)
  await txt(review,'Review inbox').waitFor();await txt(review,'Yes').waitFor()
  assert.equal(await review.locator('dd').last().textContent(),instructions)
  const id=db.prepare('SELECT id FROM tool_confirmations WHERE owner=?').get(owner.name).id
  const action=(client,fields)=>client.post('tool-confirmations/'+owner.name,{name:client.name,id,...fields})
  assert.equal((await action(reader,{type:'approved'})).status(),403)
  const request={type:'request',subject:source,tool:'save_review_draft',timed:false,arguments:args}
  assert.equal((await action(owner,{...request,arguments:{...args,destination:'Arbitrary destination'}})).status(),400)
  assert.equal((await action(owner,{...request,arguments:{...args,instructions:'Changed after submission'}})).status(),409)
  assert.equal((await action(owner,request)).status(),200)
  assert.equal(db.prepare('SELECT count(*) AS n FROM confirmed_documents').get().n,0)
  await button(review,'Approve request').click();await txt(review,'approved').waitFor()
  assert.equal((await action(editor,{type:'approved'})).status(),200)
  // Receipt restoration must also work when an already-open details element
  // mounts without a native toggle notification reaching React.
  await page.addInitScript(()=>{
    function skipInitialToggle(event){
      if(!event.target.matches?.('details.fwb-shared-confirmations[open]'))return
      event.stopImmediatePropagation()
      document.removeEventListener('toggle',skipInitialToggle,true)
    }
    document.addEventListener('toggle',skipInitialToggle,true)
  })
  await page.reload()
  await page.getByRole('article',{name:source}).getByText(/Reviewed by draft-editor/).waitFor()
  const documents=page.getByRole('region',{name:'Library documents'})
  assert.equal(await documents.getByRole('listitem').count(),1)
  await txt(documents,'Open saved document').click()
  assert.equal(await documents.locator('dd').last().textContent(),instructions)
  assert.deepEqual(JSON.parse(db.prepare('SELECT content FROM confirmed_draft_content WHERE owner=? AND id=?').get(owner.name,id).content),
    {source,destination:'Review inbox',includeQuotes:true,body:instructions})
  await open(editor,'edit-before-run')
  await editor.page.getByLabel('Feedback source').fill('Member-owned proposal')
  await editor.page.getByLabel('Request shared workspace review').check()
  await button(editor.page,'Use these instructions').click()
  await editor.page.getByLabel('Review library').selectOption(owner.name)
  await button(editor.page,'Request shared approval').click()
  await editor.page.getByRole('article',{name:'Member-owned proposal'}).getByText('pending',{exact:true}).waitFor()
  await editor.page.reload()
  await editor.page.getByRole('article',{name:'Member-owned proposal'}).getByText('pending',{exact:true}).waitFor()
  assert.equal(await editor.page.getByLabel('Review library').inputValue(),owner.name)
  await open(reader,'edit-before-run');await reader.page.getByLabel('Request shared workspace review').check()
  await button(reader.page,'Use these instructions').click();await reader.page.getByLabel('Review library').selectOption(owner.name)
  await txt(reader.page,'Read-only library. An editor can submit this request.').waitFor()
  assert.equal(await button(reader.page,'Request shared approval').count(),0)
  await button(page,'Review another run').click()
  const sharedMode=page.getByLabel('Request shared workspace review')
  if(await sharedMode.isChecked())await sharedMode.uncheck()
  await page.getByLabel('Feedback source').fill('Device handoff')
  await page.getByLabel('Run instructions').fill('Keep only the follow-up tasks.')
  await button(page,'Use these instructions').click();await txt(page,'Run queued locally.').waitFor()
  await page.getByRole('link',{name:'Open approval queue'}).click()
  await txt(page,'Edited device requests · 1 pending').click()
  const device=page.getByRole('article',{name:'Device handoff'})
  await button(device,'Approve device request').click();await txt(device,'Save review draft · approved').waitFor()
  await page.reload();await txt(page,'Edited device requests · 0 pending').click()
  await txt(device,'Open saved document').click()
  await txt(device,'Draft body').waitFor();assert.equal(await device.locator('details dd').last().textContent(),'Keep only the follow-up tasks.')
  assert.ok(await editor.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.deepEqual(errors,[])
  console.log('Verified edited arguments on device and shared queues, three authenticated roles, rejected changes, stable receipts and one saved document.')
}finally{
  await browser.close()
  await new Promise(resolve=>{api.close(resolve);api.closeAllConnections()})
  db.close()
}
