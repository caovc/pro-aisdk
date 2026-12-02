import assert from 'node:assert/strict'
import { once } from 'node:events'
import { simulateStreamingMiddleware, wrapLanguageModel } from 'ai'
import { fixtureModel } from '../agent-controls/model.ts'
import { createChatServer } from '../../server/chat.mjs'
import { createInvite, createWorkspaceServer, openWorkspaces } from '../../server/workspaces.mjs'

export async function checkWritingServices(browser, site) {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(site.hostname)) return
  const db = openWorkspaces(':memory:')
  const accounts = createWorkspaceServer(db, { secure: false })
  let reply = 'Meet safely at the north gate.'
  const model = fixtureModel(() => ({ type: 'text', text: reply }))
  const gateway = createChatServer(wrapLanguageModel({ model, middleware: simulateStreamingMiddleware() }))
  const servers = [accounts, gateway]
  const contexts = []
  const requests = []
  try {
    await Promise.all(servers.map(async server => { server.listen(0, '127.0.0.1'); await once(server, 'listening') }))
    async function client(width) {
      const context = await browser.newContext({ viewport: { width, height: 850 } })
      contexts.push(context)
      await context.route('**/api/**', async route => {
        const path = new URL(route.request().url()).pathname
        if (path === '/api/chat') requests.push(route.request().postDataJSON().messages[0].text)
        const server = path === '/api/chat' ? gateway : accounts
        await route.fulfill({ response: await route.fetch({ url: 'http://127.0.0.1:' + server.address().port + path }) })
      })
      const page = await context.newPage()
      page.setDefaultTimeout(9000)
      const desk = page.locator('.writing-desk')
      const button = name => desk.getByRole('button', { name, exact: true })
      async function open(id) { await page.goto(new URL('#' + id, site).href); await desk.waitFor() }
      async function connect(kind, username, register = false) {
        await open(kind)
        await desk.getByText(kind === 'document-history' ? 'Save or transfer revisions' : 'Save or transfer instructions', { exact: true }).click()
        await button('Connect account').click()
        if (username) {
          if (register) await button('Create account').click()
          await desk.getByLabel('Account name', { exact: true }).fill(username)
          await desk.getByLabel('Password', { exact: true }).fill('Winding-trail-source-29')
          if (register) await desk.getByLabel('Invitation code', { exact: true }).fill(createInvite(db))
          await button(register ? 'Register workspace' : 'Open workspace').click()
        }
        await button('Save this tab to account').waitFor()
      }
      async function modelDraft(label) {
        await desk.getByText(label, { exact: true }).click()
        await button('Generate draft').click()
        await button('Use model draft').click()
      }
      return { page, desk, button, open, connect, modelDraft }
    }

    const first = await client(1360)
    await first.connect('document-history', 'writing-editor', true)
    await first.desk.getByText('Edit working draft').click()
    await first.desk.getByLabel('Working draft').fill('The north gate opens at eight.')
    await first.desk.getByLabel('Revision name').fill('New preflight')
    await first.button('Save revision').click()
    await first.button('New preflight r3').waitFor()
    await first.button('Save this tab to account').click()
    await first.desk.getByText('Saved account revision 1.').waitFor()
    await first.connect('custom-instructions')
    await first.desk.getByLabel('Additional guidance').fill('Mention the north gate and include the handoff time.')
    await first.button('Save instructions').click()
    await first.button('Save this tab to account').click()
    await first.desk.getByText('Saved account revision 1.').waitFor()
    await first.desk.getByLabel('Try a question').fill('Which gate should we visit?')
    await first.modelDraft('Test saved instructions with a model')
    await first.desk.getByRole('region', { name: 'Model response' }).getByText(reply, { exact: true }).waitFor()
    assert.match(requests.at(-1), /Mention the north gate.*\n\nQuestion:\nWhich gate/s)

    const second = await client(390)
    await second.connect('document-history', 'writing-editor')
    await second.button('Load account copy').click()
    await second.button('New preflight r3').waitFor()
    await second.desk.locator('.writing-credit').filter({ hasText: 'writing-editor' }).waitFor()
    await second.page.reload()
    await second.button('New preflight r3').waitFor()
    await second.connect('custom-instructions')
    await second.button('Load account copy').click()
    await second.desk.getByText('Loaded account revision 1.').waitFor()
    assert.match(await second.desk.getByLabel('Additional guidance').inputValue(), /north gate/)
    await first.desk.getByLabel('Additional guidance').fill('Keep the route timing precise.')
    await first.button('Save instructions').click()
    await first.button('Save this tab to account').click()
    await first.desk.getByText('Saved account revision 2.').waitFor()
    await second.desk.getByLabel('Additional guidance').fill('Keep the other version.')
    await second.button('Save instructions').click()
    await second.button('Save this tab to account').click()
    await second.desk.getByText(/Another session saved a newer copy/).waitFor()
    assert.equal(await second.desk.getByLabel('Additional guidance').inputValue(), 'Keep the other version.')
    const isolated = await client(390)
    await isolated.connect('document-history', 'writing-reader', true)
    await isolated.button('Load account copy').click()
    await isolated.desk.getByText('This account has no saved copy yet.').waitFor()
    assert.equal(await isolated.button('New preflight r3').count(), 0)

    await first.open('inline-prompt')
    const draft = first.desk.getByLabel('Working draft')
    await draft.fill('Wait at the old gate.')
    await draft.press('Control+a')
    await first.desk.getByLabel('Edit instruction').fill('Change this into a safety instruction.')
    await first.modelDraft('Use model instructions')
    await first.button('Apply edit').click()
    assert.equal(await draft.inputValue(), reply)
    assert.match(requests.at(-1), /safety instruction.*Wait at the old gate/s)
    await first.open('selection-actions')
    await first.button('Select opening sentence').click()
    await first.button('Explain').click()
    await first.modelDraft('Ask a model about this passage')
    await first.desk.getByRole('log').getByText(reply, { exact: true }).waitFor()
    await first.open('prose-diff')
    await first.modelDraft('Request a model revision')
    await first.desk.getByText('Edit comparison text').click()
    assert.equal(await first.desk.getByLabel('After').inputValue(), reply)
    await first.open('ghost-completion')
    const field = first.desk.getByLabel('Draft', { exact: true })
    await field.fill('The dispatchers agreed to ')
    reply = 'check both gates.'
    await first.modelDraft('Request a model continuation')
    await first.button('Accept next word').click()
    await first.button('Accept suggestion').click()
    assert.equal(await field.inputValue(), 'The dispatchers agreed to check both gates.')
    console.log('Verified local Gateway streaming with an injected model and independent authenticated writing clients.')
  } finally {
    await Promise.all(contexts.map(context => context.close()))
    await Promise.all(servers.map(server => new Promise(resolve => { server.close(resolve); server.closeAllConnections() })))
    db.close()
  }
}
