import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { createInvite, createWorkspaceServer, openWorkspaces } from '../../server/workspaces.mjs'

const temp = await mkdtemp(join(tmpdir(),'commonroom-browser-'))
const db = openWorkspaces(join(temp,'service.sqlite'))
const api = createWorkspaceServer(db,{secure:false})
let site, browser
try {
  api.listen(0,'127.0.0.1')
  await once(api,'listening')
  site = await preview({base:process.env.SMOKE_BASE_PATH || './',build:{outDir:process.env.TEMPLATE_BUILD || 'dist'},
    preview:{host:'127.0.0.1',port:0,proxy:{'/api/workspaces':'http://127.0.0.1:' + api.address().port}}})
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
  assert.deepEqual(errors,[])
  console.log('Verified two independent authenticated browsers, persisted artifacts, stale-edit recovery, isolated workspaces and an offline backup restore at 390px.')
} finally {
  await browser?.close()
  await site?.close()
  if (api.listening) await new Promise(resolve => api.close(resolve))
  db.close()
  await rm(temp,{recursive:true})
}
