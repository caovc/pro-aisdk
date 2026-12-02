import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {preview} from 'vite'
import {createChatServer} from '../../server/chat.mjs'
import {openWorkspaces,createWorkspaceServer,createInvite} from '../../server/workspaces.mjs'

const routes='members-table invite-members role-editor access-request workspace-switcher invite-accept thread-search session-list session-tabs thread-header chat-screen'.split(' ')
const db=openWorkspaces(':memory:')
const api=createWorkspaceServer(db,{secure:false})
const prompts=[]
const gateway=createChatServer({specificationVersion:'v3',provider:'test',modelId:'thread-fixture',supportedUrls:{},
  async doStream({prompt}){
    prompts.push(prompt.at(-1).content[0].text)
    return {stream:new ReadableStream({start(c){
      for(const event of [{type:'stream-start',warnings:[]},{type:'text-start',id:'text'},{type:'text-delta',id:'text',delta:'Signed print preview received.'},{type:'text-end',id:'text'},
        {type:'finish',finishReason:{unified:'stop',raw:'stop'},usage:{inputTokens:{total:8},outputTokens:{total:6}}}])c.enqueue(event)
      c.close()
    }})}
  }})
let site,browser
try{
  api.listen(0,'127.0.0.1');await once(api,'listening')
  gateway.listen(0,'127.0.0.1');await once(gateway,'listening')
  site=await preview({base:process.env.SMOKE_BASE_PATH||'/pro-aisdk/',build:{outDir:process.env.MEMBERS_BUILD||'dist'},preview:{host:'127.0.0.1',port:0,proxy:{'/api/chat':'http://127.0.0.1:'+gateway.address().port,'/api/workspaces':'http://127.0.0.1:'+api.address().port}}})
  const base=site.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const desktopContext=await browser.newContext({viewport:{width:1360,height:920}})
  const desktop=await desktopContext.newPage()
  const mobile=await browser.newPage({viewport:{width:390,height:844}})
  const errors=[]
  for(const p of [desktop,mobile]){p.setDefaultTimeout(9000);p.on('pageerror',e=>errors.push(e.message))}
  const open=async(p,id)=>{await p.goto(new URL('#'+id,base).href);await p.locator('.preview > *').first().waitFor()}
  const pane=p=>p.locator('.preview')
  const button=(p,name)=>pane(p).getByRole('button',{name,exact:true})
  const label=(p,name)=>pane(p).getByLabel(name,{exact:true})
  const details=(p,name)=>pane(p).getByText(name,{exact:true}).click()
  for(const id of routes){
    for(const [width,p] of [[1360,desktop],[390,mobile]]){
      await open(p,id)
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id+' viewport '+width)
      if(process.env.MEMBERS_SHOTS){
        await mkdir(process.env.MEMBERS_SHOTS,{recursive:true})
        await pane(p).locator(':scope > *').first().screenshot({path:process.env.MEMBERS_SHOTS+'/'+id+'-'+width+'.png'})
      }
    }
  }
  if(process.env.MEMBERS_CAPTURE_ONLY==='1')console.log('Captured eleven public-mapped demos at desktop and mobile widths.')
  else{
    await open(desktop,'invite-members')
    await label(desktop,'Email addresses').fill('first@example.org second@example.org third@example.org fourth@example.org fifth@example.org sixth@example.org')
    assert.ok(await button(desktop,'Create local invitations').isDisabled())
    await label(desktop,'Email addresses').fill('lin@field.example')
    await button(desktop,'Create local invitations').click()
    const localInvite=await pane(desktop).getByRole('link',{name:'Open invitation for lin@field.example'}).getAttribute('href')
    await desktop.goto(localInvite)
    await details(desktop,'Invitation details')
    await label(desktop,'Signed-in email').fill('another@example.org')
    assert.ok(await button(desktop,'Accept invitation').isDisabled())
    await label(desktop,'Signed-in email').fill('lin@field.example')
    const status=pane(desktop).getByRole('status',{name:'Invitation status'})
    await desktop.evaluate(()=>{
      const save=Storage.prototype.setItem
      Storage.prototype.setItem=function(key,value){
        if(key.endsWith('/roster')){Storage.prototype.setItem=save;throw new DOMException('Storage is full','QuotaExceededError')}
        return save.call(this,key,value)
      }
    })
    await button(desktop,'Accept invitation').click()
    await status.getByText('Could not save this membership. Try again.',{exact:true}).waitFor()
    assert.ok(await button(desktop,'Accept invitation').isEnabled())
    const otherTab=await desktop.context().newPage()
    await otherTab.goto(base)
    // A second tab may be updating the same roster. The form must acknowledge
    // the write before a reload is expected to show the consumed invitation.
    await otherTab.evaluate(()=>new Promise(ready=>{
      void navigator.locks.request('fieldwork.members.v2.roster-lock/Print studio',()=>new Promise(release=>{
        window.releaseTestRoster=release;ready()
      }))
    }))
    await button(desktop,'Accept invitation').click()
    await status.getByText('Saving membership…',{exact:true}).waitFor()
    assert.ok(await button(desktop,'Accept invitation').isDisabled())
    await otherTab.evaluate(()=>window.releaseTestRoster())
    await otherTab.close()
    await status.getByText('Membership created for lin@field.example',{exact:true}).waitFor()
    await desktop.reload()
    await status.getByText('Used',{exact:true}).waitFor()
    assert.ok(await button(desktop,'Accept invitation').isDisabled())
    await open(desktop,'members-table')
    await pane(desktop).getByRole('region',{name:'Current members'}).getByText('lin@field.example',{exact:true}).waitFor()
    assert.ok(await label(desktop,'Role for lee@studio.example').isDisabled())
    await open(desktop,'role-editor')
    await button(desktop,'Duplicate to edit').click()
    await label(desktop,'Monthly allowance ($)').fill('120')
    await button(desktop,'Save custom role').click()
    await label(desktop,'Assign saved policy to Jo').check()
    await desktop.reload()
    await button(desktop,'Edit saved policy').click()
    assert.equal(await label(desktop,'Monthly allowance ($)').inputValue(),'120')
    assert.ok(await label(desktop,'Assign saved policy to Jo').isChecked())
    await open(desktop,'workspace-switcher')
    await button(desktop,'Reading room').click()
    await open(desktop,'members-table')
    assert.equal(await pane(desktop).getByText('lin@field.example',{exact:true}).count(),0)
    await open(desktop,'workspace-switcher')
    await button(desktop,'Print studio').click()
    await open(desktop,'access-request')
    await label(desktop,'Reviewer').selectOption('Jo')
    await button(desktop,'Request access').click()
    await desktop.reload()
    await label(desktop,'Reviewer note').fill('Add the schedule.')
    await button(desktop,'Decline with note').click()
    await pane(desktop).getByText('Declined · Add the schedule.',{exact:true}).waitFor()
    await open(desktop,'thread-search')
    await pane(desktop).getByRole('searchbox').first().fill('relesae')
    await pane(desktop).getByRole('list',{name:'Matching threads'}).getByText('Import release checks',{exact:true}).waitFor()
    await open(desktop,'session-tabs')
    const detached=await pane(desktop).getByRole('link',{name:'Open in new window'}).getAttribute('href')
    const popup=await desktop.context().newPage()
    await popup.goto(new URL(detached,base).href)
    await label(popup,'Prompt').fill('Keep this detached window open')
    await button(popup,'Send').click()
    await open(desktop,'chat-screen')
    await pane(desktop).getByText('Keep this detached window open',{exact:true}).first().waitFor()
    await pane(desktop).getByRole('button',{name:/^Approve/}).first().click()
    await pane(desktop).locator('time').waitFor()
    await details(desktop,'Model follow-up')
    await button(desktop,'Generate draft').click()
    await button(desktop,'Use model draft').click()
    await pane(desktop).getByText('Signed print preview received.',{exact:true}).waitFor()
    assert.match(prompts.at(-1),/Keep this detached window open/)
    await open(desktop,'thread-header')
    await button(desktop,'Share').click()
    await button(desktop,'Create portable link').click()
    const portable=await label(desktop,'Portable conversation link').inputValue()
    assert.match(portable,/thread\.html#portable\./)
    await mobile.goto(portable)
    await mobile.getByRole('heading',{name:'Import release checks'}).waitFor()
    await mobile.getByText('Keep this detached window open',{exact:true}).waitFor()
    await mobile.getByText(/Handoff approved/).waitFor()
    const auth=async(p,name)=>{
      const response=await p.request.post(new URL('/api/workspaces/register',base).href,{headers:{'X-Commonroom-Client':'1'},data:{name,password:'A paper evening in June',invite:createInvite(db)}})
      assert.equal(response.status(),200)
    }
    await auth(desktop,'studio-owner')
    await auth(mobile,'library-reader')
    const connectMembers=async(p,id)=>{
      await open(p,id);await details(p,'Account library');await button(p,'Connect signed-in account').click()
    }
    await connectMembers(desktop,'invite-members')
    await button(desktop,'Issue server invitation').click()
    const code=await label(desktop,'Single-use server code').inputValue()
    await connectMembers(mobile,'invite-accept')
    await label(mobile,'Server invitation code').fill(code)
    await button(mobile,'Redeem server invitation').click()
    await pane(mobile).getByText(/Joined studio-owner as reader/).waitFor()
    await connectMembers(mobile,'access-request')
    await label(mobile,'Library owner').fill('studio-owner')
    await label(mobile,'Note to owner').fill('Prepare the review handoff.')
    await button(mobile,'Request server editing access').click()
    await connectMembers(desktop,'access-request')
    await button(desktop,'Grant editing access').click()
    await pane(desktop).getByText(/approved · Prepare the review handoff/).waitFor()
    await connectMembers(mobile,'workspace-switcher')
    await button(mobile,'studio-owner · editor').click()
    await mobile.waitForURL('**/#team-chat')
    await mobile.locator('.lab-workspace-sync').first().getByText('studio-owner',{exact:true}).waitFor()
    await open(desktop,'thread-header')
    await button(desktop,'Share').click()
    await details(desktop,'Account thread library')
    await button(desktop,'Connect account').click()
    await button(desktop,'Publish library link').click()
    const shared=await pane(desktop).getByRole('link',{name:'Import release checks'}).getAttribute('href')
    await mobile.goto(shared)
    await mobile.getByText('Keep this detached window open',{exact:true}).waitFor()
    await button(desktop,'Revoke link').click()
    await mobile.reload()
    await mobile.getByText('The thread link was revoked or does not exist.',{exact:true}).waitFor()
    await connectMembers(desktop,'members-table')
    await label(desktop,'Server role for library-reader').selectOption('reader')
    await button(desktop,'Remove library-reader').click()
    await pane(desktop).getByText('0 shared members',{exact:true}).waitFor()
    await open(desktop,'session-list')
    for(let i=0;i<4;i++)await button(desktop,'New thread').click()
    await pane(desktop).getByRole('button',{name:/Show older conversations/}).click()
    await pane(desktop).getByRole('button',{name:'Weekly delivery summary'}).click()
    await button(desktop,'Rename').click()
    await label(desktop,'Thread title').fill('Archive campaign notes')
    await button(desktop,'Save title').click()
    await open(desktop,'thread-search')
    await pane(desktop).getByRole('searchbox').first().fill('campaign')
    await pane(desktop).getByRole('list',{name:'Matching threads'}).getByText('Archive campaign notes',{exact:true}).waitFor()
    assert.deepEqual(errors,[])
    console.log('11 routes, local invitation/role histories, scoped library access, detached editing and portable and revocable thread sharing passed.')
  }
}finally{
  await browser?.close();await site?.close()
  if(api.listening)await new Promise(resolve=>api.close(resolve))
  if(gateway.listening)await new Promise(resolve=>gateway.close(resolve))
  db.close()
}
