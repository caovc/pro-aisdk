import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createInvite, createWorkspaceServer, openWorkspaces } from '../../server/workspaces.mjs'

/** Exercise the same built frontend in two independent cookie/storage contexts. */
export async function checkAccountNotebooks(browser,site) {
  if (!['127.0.0.1','localhost','[::1]'].includes(site.hostname)) return
  const db = openWorkspaces(':memory:')
  const api = createWorkspaceServer(db,{secure:false})
  const invite = createInvite(db)
  const contexts = []
  try {
    api.listen(0,'127.0.0.1')
    await once(api,'listening')
    const root = 'http://127.0.0.1:' + api.address().port
    async function client(width) {
      const context = await browser.newContext({viewport:{width,height:850}})
      contexts.push(context)
      await context.route('**/api/workspaces/**',async route => {
        const response = await route.fetch({url:root + new URL(route.request().url()).pathname})
        await route.fulfill({response})
      })
      const page = await context.newPage()
      page.setDefaultTimeout(10000)
      const block = page.locator('.fw-block')
      const button = name => block.getByRole('button',{name,exact:true})
      async function open(id) {
        await page.goto(new URL('#' + id,site).href)
        await block.getByText('Save or transfer notebook',{exact:true}).click()
        await button('Connect account').click()
      }
      async function authenticate(register) {
        if (register) await button('Create account').click()
        await block.getByLabel('Account name',{exact:true}).fill('notebook-reviewer')
        await block.getByLabel('Password',{exact:true}).fill('Pilot-review-winter-39')
        if (register) await block.getByLabel('Invitation code',{exact:true}).fill(invite)
        await button(register ? 'Register workspace' : 'Open workspace').click()
        await button('Save this tab to account').waitFor()
      }
      return {page,block,button,open,authenticate}
    }

    const first = await client(1280)
    await first.open('branch-history')
    await first.authenticate(true)
    await first.block.getByLabel('New direction').fill('Northern walk')
    await first.button('Create branch').click()
    await first.button('Save this tab to account').click()
    await first.block.getByText('Saved account revision 1.').waitFor()

    const second = await client(390)
    await second.open('branch-history')
    await second.authenticate(false)
    await second.button('Load account copy').click()
    await second.button('Open branch: Northern walk').waitFor()
    await first.block.getByLabel('New direction').fill('Evening visit')
    await first.button('Create branch').click()
    await first.button('Save this tab to account').click()
    await first.block.getByText('Saved account revision 2.').waitFor()
    await second.block.getByLabel('New direction').fill('Separate local edit')
    await second.button('Create branch').click()
    await second.button('Save this tab to account').click()
    await second.block.getByText(/Another session saved a newer version/).waitFor()
    const downloadWait = second.page.waitForEvent('download')
    await second.button('Download this tab').click()
    const download = await downloadWait
    const archive = await readFile(await download.path())
    assert.ok(JSON.parse(archive).data.turns.some(turn => turn.branches.some(b => b.label === 'Separate local edit')))
    await second.button('Load account copy').click()
    await second.button('Open branch: Evening visit').waitFor()
    await second.button('Undo load').click()
    await second.button('Open branch: Separate local edit').waitFor()

    await first.open('retrieval-notebook')
    await first.button('What should I bring to a field visit?').click()
    await first.button('Save this tab to account').click()
    await first.block.getByText('Saved account revision 1.').waitFor()
    await second.open('retrieval-notebook')
    await second.button('Load account copy').click()
    await second.block.getByRole('button',{name:/Inspect source .*Field visit checklist/}).waitFor()
    await second.block.getByLabel('Notebook JSON').setInputFiles({name:'wrong-kind.json',mimeType:'application/json',buffer:archive})
    await second.block.getByText('This file does not contain a valid retrieval notebook.').waitFor()
    await second.open('branch-history')
    await second.button('Save this tab to account').waitFor()
    await second.block.getByLabel('Notebook JSON').setInputFiles({name:'conflicted-copy.json',mimeType:'application/json',buffer:archive})
    await second.block.getByText('Loaded file into this tab.').waitFor()
    await second.button('Open branch: Separate local edit').waitFor()
    assert.ok(await second.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  } finally {
    await Promise.all(contexts.map(context => context.close()))
    await new Promise(resolve => { api.close(resolve); api.closeAllConnections() })
    db.close()
  }
}
