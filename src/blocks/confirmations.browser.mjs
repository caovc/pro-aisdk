import assert from 'node:assert/strict'
import { once } from 'node:events'
import { join } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { createInvite, createWorkspaceServer, openWorkspaces } from '../../server/workspaces.mjs'

export async function checkSharedConfirmations(browser, site) {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(site.hostname)) return
  const db = openWorkspaces(':memory:')
  const api = createWorkspaceServer(db,{secure:false})
  const contexts = []
  const postedDecisions = []
  const names = ['approval-owner', 'approval-editor', 'approval-visitor']
  let release
  const together = new Promise(resolve => { release = resolve })
  try {
    api.listen(0,'127.0.0.1')
    await once(api,'listening')
    const root = 'http://127.0.0.1:' + api.address().port
    async function client(name, width) {
      const context = await browser.newContext({ viewport:{width,height:900} })
      contexts.push(context)
      await context.route('**/api/workspaces/**', async route => {
        const path = new URL(route.request().url()).pathname
        const decision = route.request().method() === 'POST' && path.includes('tool-confirmations/') && route.request().postDataJSON()
        if (decision?.type === 'approved' && postedDecisions.length < 3) {
          postedDecisions.push(decision)
          if (postedDecisions.length === 3) release()
          await together
        }
        await route.fulfill({response:await route.fetch({url:root + path})})
      })
      const page = await context.newPage()
      page.setDefaultTimeout(7000)
      const panel = page.locator('.fwb-shared-confirmations')
      const open = async () => {
        await page.goto(new URL('#approval-queue',site).href)
        await panel.locator('summary').click()
      }
      const request = subject => panel.getByRole('article',{name:subject,exact:true})
      await open()
      await panel.getByRole('button',{name:'Create account',exact:true}).click()
      await panel.getByLabel('Account name',{exact:true}).fill(name)
      await panel.getByLabel('Password',{exact:true}).fill('Distant-Harbor-Review-71')
      await panel.getByLabel('Invitation code',{exact:true}).fill(createInvite(db))
      await panel.getByRole('button',{name:'Register workspace'}).click()
      await panel.getByLabel('Review library').waitFor()
      return {context,page,panel,open,request}
    }
    const owner = await client(names[0],1360)
    const editor = await client(names[1],390)
    const visitor = await client(names[2],390)
    const http = (client, path, body) => client.context.request.post(root+'/api/workspaces/'+path,{
      headers:{'X-Commonroom-Client':'1'}, data:body,
    })
    // Set up the permission through the deployed account API, using actual session cookies.
    const invite = await http(owner,'member-invite',{name:names[0],role:'editor'})
    assert.equal(invite.status(),200)
    assert.equal((await http(editor,'accept-invite',{name:names[1],invite:(await invite.json()).token})).status(),200)
    await editor.page.reload()
    await editor.panel.locator('summary').click()
    await editor.panel.getByLabel('Review library').selectOption(names[0])
    await editor.panel.getByText('No shared requests yet.').waitFor()
    const subject = 'Cross-session proof'
    await owner.panel.getByLabel('Shared draft subject').fill(subject)
    await owner.panel.getByRole('button',{name:'Request shared approval'}).click()
    await owner.request(subject).getByText('pending',{exact:true}).waitFor()
    await editor.panel.getByRole('button',{name:'Refresh requests'}).click()
    const duplicate = await owner.context.newPage()
    await duplicate.goto(new URL('#approval-queue',site).href)
    await duplicate.locator('.fwb-shared-confirmations summary').click()
    const duplicateCard = duplicate.getByRole('article',{name:subject})
    await duplicateCard.getByText('pending',{exact:true}).waitFor()
    const stale = await owner.context.newPage()
    await stale.goto(new URL('#approval-queue',site).href)
    await stale.locator('.fwb-shared-confirmations summary').click()
    const staleCard = stale.getByRole('article',{name:subject})
    await staleCard.getByLabel('Decline reason').fill('This decision arrived later.')
    const pending = [owner.request(subject), editor.request(subject), duplicateCard]
    await Promise.all(pending.map(card=>card.getByRole('button',{name:'Approve request'}).click()))
    await Promise.all(pending.map(card=>card.getByText('approved',{exact:true}).waitFor()))
    assert.deepEqual(postedDecisions.map(x=>x.name).sort(),[names[0],names[0],names[1]].sort())
    assert.equal(new Set(postedDecisions.map(req=>req.id)).size,1)
    assert.equal(await owner.panel.getByRole('region',{name:'Library documents'}).getByRole('listitem').count(),1)
    await staleCard.getByRole('button',{name:'Decline request'}).click()
    await stale.getByText(/A reviewer already decided/).waitFor()
    await stale.getByRole('button',{name:'Refresh requests'}).click()
    await staleCard.getByText('approved',{exact:true}).waitFor()
    assert.deepEqual(db.prepare('SELECT COUNT(*) AS n FROM confirmed_documents').get().n,1)
    assert.equal(await visitor.request(subject).count(),0)
    assert.equal((await http(visitor,'tool-confirmations/'+names[0],{...postedDecisions[0],name:names[2]})).status(),403)
    const declined = 'Hold the next edition'
    await owner.panel.getByRole('button',{name:'New request'}).click()
    await owner.panel.getByLabel('Shared draft subject').fill(declined)
    await owner.panel.getByRole('button',{name:'Request shared approval'}).click()
    await editor.panel.getByRole('button',{name:'Refresh requests'}).click()
    await editor.request(declined).getByLabel('Decline reason').fill('The editor requested another proof.')
    await editor.request(declined).getByRole('button',{name:'Decline request'}).click()
    await editor.request(declined).getByText('denied',{exact:true}).waitFor()
    await owner.page.reload()
    await owner.panel.locator('summary').click()
    await owner.request(declined).getByText('Reason: The editor requested another proof.').waitFor()
    await owner.request(declined).getByText(/Reviewed by approval-editor/).waitFor()
    assert.equal(await owner.request(declined).locator('time[datetime]').count(),2)
    assert.equal(await owner.panel.getByRole('region',{name:'Library documents'}).getByRole('listitem').count(),1)
    assert.ok(await editor.page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth))
    const capture = process.env.CONFIRMATION_CAPTURE_DIR
    if (capture) {
      await mkdir(capture,{recursive:true})
      await owner.page.getByRole('button',{name:'Confirmation',exact:true}).click()
      await owner.page.getByRole('region',{name:'Confirmation example'}).screenshot({path:join(capture,'intro.png')})
      await editor.panel.getByRole('region',{name:'Library review history'}).screenshot({path:join(capture,'history.png')})
    }
    console.log('Verified shared approval races, authenticated membership, persistent receipts and one local tool effect in Chromium.')
  } finally {
    release()
    await Promise.all(contexts.map(context=>context.close()))
    await new Promise(resolve=>{api.close(resolve);api.closeAllConnections()})
    db.close()
  }
}
