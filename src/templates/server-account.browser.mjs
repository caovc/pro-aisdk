import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { createChatServer } from '../../server/chat.mjs'
import { createInvite, createWorkspaceServer, openWorkspaces } from '../../server/workspaces.mjs'

const temp = await mkdtemp(join(tmpdir(),'commonroom-browser-'))
const db = openWorkspaces(join(temp,'service.sqlite'))
const api = createWorkspaceServer(db,{secure:false})
const prompts = []
const gateway = createChatServer({
  specificationVersion:'v3', provider:'local-test', modelId:'template-test', supportedUrls:{},
  async doStream({prompt}) {
    prompts.push(prompt.at(-1).content[0].text)
    const answer = 'A model-generated studio note.'
    return { stream:new ReadableStream({start(controller) {
      controller.enqueue({type:'stream-start',warnings:[]})
      controller.enqueue({type:'text-start',id:'result'})
      controller.enqueue({type:'text-delta',id:'result',delta:answer.slice(0,12)})
      controller.enqueue({type:'text-delta',id:'result',delta:answer.slice(12)})
      controller.enqueue({type:'text-end',id:'result'})
      controller.enqueue({type:'finish',finishReason:{unified:'stop',raw:'stop'},usage:{
        inputTokens:{total:8},outputTokens:{total:6},
      }})
      controller.close()
    }})}
  },
})
let site, browser
try {
  gateway.listen(0,'127.0.0.1')
  await once(gateway,'listening')
  api.listen(0,'127.0.0.1')
  await once(api,'listening')
  site = await preview({base:process.env.SMOKE_BASE_PATH || './',build:{outDir:process.env.TEMPLATE_BUILD || 'dist'},
    preview:{host:'127.0.0.1',port:0,proxy:{'/api/chat':'http://127.0.0.1:' + gateway.address().port, '/api/workspaces':'http://127.0.0.1:' + api.address().port}}})
  const url = new URL('#team-chat',site.resolvedUrls.local[0]).href
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const first = await browser.newPage({viewport:{width:1280,height:900}})
  const second = await browser.newPage({viewport:{width:390,height:844}})
  const errors = []
  for (const page of [first,second]) {
    page.setDefaultTimeout(10000)
    page.on('pageerror',error => errors.push(error.message))
    await page.goto(url)
  }
  const room = page => page.getByRole('region',{name:'Commonroom'})
  const button = (page,name) => room(page).getByRole('button',{name,exact:true})
  const press = (page,name) => button(page,name).click()
  const fill = (page,name,value) => room(page).getByLabel(name,{exact:true}).fill(value)
  async function sign(page, register = false) {
    await press(page,'Switch profile')
    await press(page,'Server account')
    if (register) await press(page,'Create account')
    await fill(page,'Account name','field-archivist')
    await fill(page,'Password','Tide-and-paper-7345')
    if (register) await fill(page,'Invitation code',createInvite(db))
    if (process.env.TEMPLATE_SCREENSHOTS && register) await room(page).screenshot({path:process.env.TEMPLATE_SCREENSHOTS + '/commonroom-account.png'})
    await press(page,register ? 'Register workspace' : 'Open workspace')
    await button(page,'Account settings').waitFor()
  }
  await sign(first,true)
  await sign(second)
  await fill(first,'Message','Reserve the indigo press.')
  await press(first,'Send message')
  await room(first).getByText('Model reply',{exact:true}).click()
  await press(first,'Generate draft')
  await press(first,'Use model draft')
  await room(first).getByRole('log').getByText('A model-generated studio note.',{exact:true}).waitFor()
  await press(first,'Open artifact for reply 1')
  await press(first,'Edit artifact')
  await fill(first,'Artifact content','# Ink order\n\nBring two sheets.')
  await press(first,'Close artifact')
  await press(first,'Publish changes')
  await room(first).getByText('Saved version 1',{exact:false}).waitFor()
  await fill(second,'Message','Stale separate update')
  await press(second,'Send message')
  await second.reload()
  await room(second).getByRole('log').getByText('Stale separate update',{exact:true}).waitFor()
  await press(second,'Publish changes')
  await room(second).getByText(/A newer version exists/).waitFor()
  await press(second,'Account settings')
  const downloading = second.waitForEvent('download')
  await press(second,'Download workspace')
  const backup = await readFile(await (await downloading).path(),'utf8')
  assert.equal(JSON.parse(backup).threads['Print studio'][0].turns[0].question,'Stale separate update')
  second.once('dialog', dialog => dialog.accept())
  await press(second,'Load server version')
  await room(second).getByRole('log').getByText('Reserve the indigo press.',{exact:true}).waitFor()
  await press(second,'Open artifact for reply 1')
  await room(second).getByRole('heading',{name:'Ink order'}).waitFor()
  await press(second,'Close artifact')
  await room(second).getByLabel('Workspace',{exact:true}).selectOption('Reading room')
  assert.equal(await room(second).getByRole('log').innerText(),'')
  await press(second,'Sign out')
  await button(second,'Switch profile').waitFor()
  assert.equal(await room(second).getByRole('log').innerText(),'')
  await press(second,'Switch profile')
  await room(second).getByText('Transfer a workspace',{exact:true}).click()
  await room(second).getByLabel('Open workspace backup').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(backup)})
  await room(second).getByRole('log').getByText('Stale separate update',{exact:true}).waitFor()
  assert.ok(await second.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  const studio = async route => {
    await first.goto(new URL('#' + route,site.resolvedUrls.local[0]).href)
    const gallery = first.locator('.lab-template')
    await gallery.waitFor()
    return gallery
  }
  const knowledge = await studio('knowledge-workbench')
  await knowledge.getByLabel('Question',{exact:true}).fill('When does the print room open?')
  await knowledge.getByRole('button',{name:'Retrieve passages'}).click()
  await knowledge.getByText('Synthesize cited answer',{exact:true}).click()
  await knowledge.getByRole('button',{name:'Generate draft'}).click()
  await knowledge.getByRole('button',{name:'Use model draft'}).click()
  await knowledge.getByRole('log').getByText('A model-generated studio note.',{exact:true}).waitFor()
  const dispatch = await studio('dispatch-room')
  await dispatch.getByRole('button',{name:'Run planner step'}).click()
  await dispatch.getByText('Delegate writing to a model',{exact:true}).click()
  await dispatch.getByRole('button',{name:'Generate draft'}).click()
  await dispatch.getByRole('button',{name:'Use model draft'}).click()
  await dispatch.getByText('Writer completed using the configured model',{exact:true}).waitFor()
  await first.reload()
  await dispatch.getByText('A model-generated studio note.',{exact:true}).waitFor()
  assert.equal(prompts.length,3)
  assert.match(prompts[0],/Reserve the indigo press/)
  assert.match(prompts[1],/\[Studio handbook\] The print room opens at noon/)
  assert.match(prompts[2],/Planner: Prepare a checklist/)
  const shop = await studio('supply-shop')
  await shop.getByText('Shared stock and reservations',{exact:true}).click()
  await shop.getByRole('button',{name:'Check shared stock'}).click()
  await shop.getByText('Blank field atlas · 12 available',{exact:true}).waitFor()
  await shop.getByRole('button',{name:'Add Blank field atlas',exact:true}).click()
  await shop.getByRole('button',{name:'Add Graphite pencil set',exact:true}).click()
  await shop.getByRole('button',{name:'Reserve bag for field-archivist'}).click()
  await shop.getByText('Reserved · $26',{exact:true}).waitFor()
  await second.goto(new URL('#supply-shop',site.resolvedUrls.local[0]).href)
  const publicShelf = second.locator('.lab-template')
  await publicShelf.getByText('Shared stock and reservations',{exact:true}).click()
  await publicShelf.getByRole('button',{name:'Check shared stock'}).click()
  await publicShelf.getByText('Blank field atlas · 11 available',{exact:true}).waitFor()
  assert.equal(await publicShelf.getByRole('button',{name:'Download reservation'}).count(),0)
  const reservationDownload = first.waitForEvent('download')
  await shop.getByRole('button',{name:'Download reservation'}).click()
  const receipt = JSON.parse(await readFile(await (await reservationDownload).path(),'utf8'))
  assert.equal(receipt.total,26)
  assert.equal(receipt.items.length,2)
  await shop.getByRole('button',{name:'Release reservation'}).click()
  await shop.getByText('Released · $26',{exact:true}).waitFor()
  await publicShelf.getByRole('button',{name:'Refresh stock'}).click()
  await publicShelf.getByText('Blank field atlas · 12 available',{exact:true}).waitFor()
  assert.deepEqual(errors,[])
  console.log('Verified two independent authenticated browsers, persisted artifacts, stale-edit recovery, isolated workspaces and an offline backup restore at 390px, plus three streamed model drafts through a test provider and concurrent device stock reservation and release.')
} finally {
  await browser?.close()
  if (gateway.listening) await new Promise(resolve => gateway.close(resolve))
  await site?.close()
  if (api.listening) await new Promise(resolve => api.close(resolve))
  db.close()
  await rm(temp,{recursive:true})
}
