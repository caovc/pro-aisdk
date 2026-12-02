import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const checks = {
  'agents-screen': async ({ button, text }) => {
    await button('Replay run').click()
    await text(/Retried · Complete/).waitFor()
  },
  'board-screen': async ({ button, text, label }) => {
    await button('Studio').click()
    await label('Board reply').fill('Verify panel 8 before review.')
    await button('Post').click()
    await text('Verify panel 8 before review.').waitFor()
  },
  'panel-dock': async ({ page,button, role, label }) => {
    await role('checkbox', 'Confirm repeated rows').check()
    await button('Close Proof plan').click()
    await label('Open a panel').selectOption('Proof plan')
    await role('article', 'Active dock panel').getByText(/Compare margins/).waitFor()
    await label('Open a panel').selectOption('Browser preview')
    const margin=page.frameLocator('iframe[title="Local proof page"]').getByLabel('Proof margin')
    await margin.fill('12 mm')
    const frame=await page.locator('iframe[title="Local proof page"]').elementHandle()
    await button('Release checklist').click();await button('Browser preview').click()
    assert.equal(await margin.inputValue(),'12 mm')
    assert.ok(await frame.evaluate(node=>node===document.querySelector('iframe[title="Local proof page"]')))
    await button('Close Browser preview').click();await label('Open a panel').selectOption('Browser preview')
    assert.equal(await margin.inputValue(),'')
  },
  'command-bar': async ({ button, role, label, page }) => {
    await button('Open as dialog').click()
    await role('dialog', 'Workspace commands').waitFor()
    await label('Search workspace commands').fill('Start a thread')
    await label('Search workspace commands').press('Enter')
    await page.waitForURL(url => url.hash === '#chat-screen')
    await page.getByRole('heading', { name: 'Untitled conversation', exact: true }).waitFor()
  },
  'channel-tree': async ({ button, text, label }) => {
    await label('Find a channel').fill('proof')
    await button(/#proofs/).click()
    await button('Mark channel read').click()
    await text('4 unread').waitFor()
  },
  'app-sidebar': async ({ page,button,role,text }) => {
    const mark=role('link','Chats').locator('svg')
    const before=await mark.boundingBox()
    await button('Collapse sidebar').click()
    assert.equal(await text('Recent').count(), 0)
    assert.equal(await role('link','Chats').getAttribute('title'),'Chats')
    const compact=await mark.boundingBox()
    assert.ok(Math.abs(before.x-compact.x)<2 && Math.abs(before.y-compact.y)<2,'navigation mark moved when collapsed')
    assert.ok(await role('link','Account').isVisible());assert.ok(await role('link','Search').isVisible())
    await button('Expand sidebar').click()
    await text('Recent').waitFor()
    await role('link','Print proof handoff').click()
    await page.waitForURL(url=>url.hash==='#chat-screen')
    await page.getByRole('heading',{name:'Print proof handoff',exact:true}).waitFor()
    await page.goBack();await text('Recent').waitFor()
    await role('link','New chat').click()
    await page.waitForURL(url=>url.hash==='#chat-screen')
    await page.getByRole('heading',{name:'Untitled conversation',exact:true}).waitFor()
  },
  'chat-layout': async ({ page,button,role,label }) => {
    await role('slider', 'Notes width').press('End')
    assert.equal(await role('slider', 'Notes width').inputValue(), '50')
    await button('Hide notes').click()
    assert.equal(await role('region', 'Notes panel').count(), 0)
    await button('Show notes').click()
    const notes=await role('textbox','Notes').elementHandle()
    await role('textbox','Notes').fill('Preserve this mounted pane.')
    const grip=role('separator','Resize notes'),rect=await grip.boundingBox()
    await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);await page.mouse.down()
    await page.mouse.move(rect.x+rect.width/2+90,rect.y+rect.height/2,{steps:5});await page.mouse.up()
    assert.ok(Number(await grip.getAttribute('aria-valuenow'))<50)
    await grip.dblclick();assert.equal(await grip.getAttribute('aria-valuenow'),'34')
    await page.setViewportSize({width:390,height:844})
    await button('Navigation').click();await button('Close navigation').press('Escape')
    await button('Show notes').click();await button('Close notes').waitFor()
    assert.equal(await role('textbox','Notes').inputValue(),'Preserve this mounted pane.')
    assert.ok(await notes.evaluate(n=>n.isConnected&&n===document.activeElement?.closest('section')?.querySelector('textarea')))
    await button('Close notes').click();assert.ok(await button('Show notes').evaluate(el=>document.activeElement===el))
  },
  'notification-channels': async ({ button, text, role }) => {
    await button('Verify sample address').click()
    await text(/Verified in this example/).waitFor()
    await role('switch', /This browser/).check()
    await button('Send test').click()
    await text(/test notification appeared/).waitFor()
  },
  'email-unsubscribe': async ({ button, text }) => {
    await button('Expired link').click()
    await text('The sample link has expired.').waitFor()
    await button('Restore local link').click()
    await button('Monthly instead').click()
    await text('You will receive a monthly summary.').waitFor()
  },
  'away-digest': async ({ button, text, role }) => {
    await button(/Proof export paused/).click()
    await role('article', 'Selected activity').getByText(/color profile/).waitFor()
    await button('Dismiss digest').click()
    await text('Digest dismissed.').waitFor()
  },
  'notify-when-done': async ({ button, text, page }) => {
    await button('Notify me').click()
    await button('Finish in 5 seconds').click()
    await text(/browser tab title has been updated/).waitFor({ timeout: 11000 })
    assert.match(await page.title(), /Run completed/)
  },
  'run-finished-toast': async ({ button, text }) => {
    await button('Add three results').click()
    await text('Index run failed').waitFor()
    await button('Dismiss Index run failed').click()
    assert.equal(await text('Index run failed').count(), 0)
  },
  'email-layout': async ({ button, text }) => {
    await button('Open the result').click()
    await text(/Panel 7 is missing a label/).waitFor()
  },
  'connector-setup': async ({ button, text }) => {
    await button('Connect Release tracker').click()
    await button('Ask locally').click()
    await text(/tracker lists two import checks/).waitFor()
    await button('Continue').click()
    await text('Local connector selection saved.').waitFor()
  },
  'sign-up-card': async ({ button, text, label }) => {
    await label('Email address').fill('test@example.org')
    await button('Continue with email').click()
    await label('Confirmation code').fill('147258')
    await button('Confirm email').click()
    await text('Email confirmed in this preview.').waitFor()
  },
  'role-goal-picker': async ({ button, text, role }) => {
    await role('radio', /Delivery/).check()
    await button('Continue').click()
    await role('radio', 'Prepare a checklist').check()
    await button('Save setup').click()
    await text('Delivery · Prepare a checklist').waitFor()
  },
  'setup-checklist': async ({ button, text }) => {
    await button('Retry needed').click()
    await text('The first sample connection failed.').waitFor()
    await button('Retry connection').click()
    await text('2 of 4 complete').waitFor()
  },
  'terms-consent': async ({ button, text, role }) => {
    await button('Workspace policy').click()
    assert.ok(await role('switch', /Allow sample training/).isDisabled())
    await role('checkbox', 'I confirm I meet the age requirement').check()
    await button('Agree and continue').click()
    await text('Consent recorded for this preview.').waitFor()
  },
  'openai-whats-new-dialog': async ({ button, text, role, page }) => {
    await button('Open as dialog').click()
    await role('dialog', 'Product tour').waitFor()
    await button('Next update').click()
    await text('Keep sources close').waitFor()
    await page.keyboard.press('Escape')
    assert.equal(await role('dialog', 'Product tour').count(), 0)
  },
  'workspace-create': async ({ button, text, label }) => {
    await label('Workspace address').fill('123')
    assert.ok(await button('Create workspace').isDisabled())
    await label('Workspace address').fill('test-studio')
    await button('Asia Pacific').click()
    await button('Create workspace').click()
    await text(/Workspace saved · Birch Studio · test-studio · Asia Pacific/).waitFor()
  },
  'whats-new': async ({ button, text }) => {
    await button('Resume unfinished work').click()
    await text(/preserves its output/).waitFor()
    await button('Dismiss updates').click()
    await text(/Updates dismissed/).waitFor()
  },
  'data-controls': async ({ button, text, role, page }) => {
    await role('switch', /Allow training/).check()
    const downloadEvent = page.waitForEvent('download')
    await button('Export JSON').click()
    const download = await downloadEvent
    assert.equal(download.suggestedFilename(), 'fieldwork-sample-preferences.json')
    const exported = JSON.parse(await readFile(await download.path(), 'utf8'))
    assert.equal(exported.training, true)
    assert.equal(exported.chats.length, 4)
    await button('Review deletion').click()
    await button('Delete sample data').click()
    await text('Sample conversations deleted.').waitFor()
    await page.reload()
    assert.ok(await button('Review deletion').isDisabled())
  },
  'memory-manager': async ({ button, text, label }) => {
    await label('Memory text').fill('Ask Lee to review the next press sample.')
    await button('Add memory').click()
    await text('Ask Lee to review the next press sample.').waitFor()
    await button('Forget Ask Lee to review the next press sample.').click()
    assert.equal(await text('Ask Lee to review the next press sample.').count(), 0)
  },
  'scheduled-tasks': async ({ button, text, label }) => {
    await button('Retry Review failed imports').click()
    await text('Last sample run completed').waitFor()
    await button('Add task').click()
    await label('Task name').fill('Check the handoff')
    await button('Save task').click()
    await text('Check the handoff').waitFor()
  },
  'skill-library': async ({ button, text, role }) => {
    await button('Discover').click()
    await button('Add Handoff digest').click()
    await button('Your skills').click()
    await role('switch', /Handoff digest/).check()
    await text('Handoff digest').waitFor()
  },
  'skill-detail': async ({ button, text }) => {
    await button('release.md').click()
    await text(/# Release brief/).waitFor()
    await button('Update sample skill').click()
    await text('Updated to 1.5').waitFor()
  },
  'extension-directory': async ({ button, text, label }) => {
    await button('Data').click()
    await label('Search connectors').fill('usage')
    await button('Add Usage ledger').click()
    await text('Remove Usage ledger').waitFor()
  },
  'share-thread': async ({ button, text, role }) => {
    await role('radio', /What remains before/).check()
    await button('Create snapshot').click()
    const value = await role('textbox', 'Snapshot JSON').inputValue()
    assert.equal(JSON.parse(value).messages.length, 1)
    await button('Revoke local snapshot').click()
    await text('Snapshot removed.').waitFor()
  },
  'multiplayer-thread': async ({ button, text, role, label }) => {
    await label('Queued message').fill('Add the owner to the proof note.')
    await button('Queue message').click()
    await text('3 queued').waitFor()
    await button('Post next').click()
    await role('list', 'Shared conversation').getByText('Check the final two pages first.').waitFor()
  },
  'handoff-card': async ({ button, text }) => {
    await button('Take over').click()
    await text(/You took over/).waitFor()
    await button('Send handoff').click()
    await button('Assign handoff').click()
    await text('Handoff assigned to Ari.').waitFor()
  },
  'actor-byline': async ({ button, text }) => {
    await button('Expanded').click()
    await button(/Proof assistant.*Agent/).click()
    await text('Acting for June').waitFor()
  },
  'thread-sync': async ({ button, text, label }) => {
    await button('Sync failed').click()
    await text(/Sync pending/).waitFor()
    await button('Retry sync').click()
    await text('Local sync recovered.').waitFor()
    await text(/Synced just now/).waitFor()
    await label('Mirror destination').selectOption('Review notebook')
    await button('Add mirror').click()
    await text(/44 reported members/).waitFor()
  },
  'answer-comments': async ({ button, text, label }) => {
    await label('New comment').fill('Check the second figure.')
    await button('Add comment').click()
    await button('Collect 3 open comments').click()
    await text(/Revision requests:[\s\S]*Check the second figure/).waitFor()
  },
  'prompt-library': async ({ button, text, label }) => {
    await label('Project').fill('Birch release')
    await label('Date').fill('Thursday')
    await button('Use prompt').click()
    assert.match(await label('Prompt draft').inputValue(), /Birch release.*Thursday/)
    await button('Copy prompt').click()
    await text('Copied.').waitFor()
  },
  'profile-settings': async ({ button, text, label, page }) => {
    await label('Display name').fill('Rory')
    await label('Time zone').selectOption('UTC')
    await button('Save profile').click()
    await text(/Address replies to Rory/).waitFor()
    await page.reload()
    await text(/times in UTC/).waitFor()
  },
  'account-security': async ({ button, text, role, label }) => {
    await button('Turn on verification').click()
    await label('Sample confirmation code').fill('942163')
    await button('Verify sample code').click()
    await text(/Two-step verification enabled/).waitFor()
    assert.ok(await role('switch', 'Two-step verification').isChecked())
    await button('Show sample recovery codes').click()
    await text(/sample-04KF/).waitFor()
  },
  'device-sessions': async ({ button, text }) => {
    await button('Unrecognized').click()
    await button('Recognize device').click()
    await text('No unrecognized devices.').waitFor()
    await button('Sign out other devices').click()
    await text('1 signed in').waitFor()
  },
  'leave-workspace': async ({ button, text }) => {
    assert.ok(await button('Leave workspace').isDisabled())
    await button('Transfer to Ari').click()
    await button('Leave workspace').click()
    await button('Confirm departure').click()
    await text('You left the sample workspace.').waitFor()
    await button('Review deletion').click()
    await button('Confirm sample deletion').click()
    await text('The sample account is deleted.').waitFor()
  },
}

const [siteArg, ...requested] = process.argv.slice(2)
const site = new URL(siteArg ?? process.env.SMOKE_SITE_URL ?? 'http://127.0.0.1:4173/')
const routes = requested.length ? [...new Set(requested)] : Object.keys(checks)
for (const id of routes) assert.ok(Object.hasOwn(checks, id), 'Unknown workspace route: ' + id)

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })

async function checkRoute(id) {
  const context = await browser.newContext({
    viewport: { width: 1366, height: 970 },
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  try {
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('response', response => {
      const { origin, pathname } = new URL(response.url())
      if (origin === site.origin && response.status() >= 400) {
        errors.push(response.status() + ' ' + pathname)
      }
    })
    page.setDefaultTimeout(9000)
    const preview = page.getByRole('main').locator('.preview')
    const role = (name, label) => preview.getByRole(name, { name: label, exact: typeof label === 'string' })
    const button = name => role('button', name)
    const label = name => preview.getByLabel(name, { exact: true })
    const text = value => preview.getByText(value, { exact: typeof value === 'string' }).first()
    const uri = new URL('#' + id, site).href
    async function openPreview() {
      await page.goto(uri, { waitUntil: 'domcontentloaded' })
      await preview.locator('.fww-card').first().waitFor()
      await page.evaluate(() => document.fonts.ready)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Horizontal page overflow')
    }

    await openPreview()
    await checks[id]({ page, role, button, label, text })
    await page.setViewportSize({ width: 390, height: 844 })
    await openPreview()
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}

const failures = []
const queue = routes.values()
try {
  await Promise.all(Array.from({ length: Math.min(4, routes.length) }, async () => {
    for (const id of queue) {
      try {
        await checkRoute(id)
        console.log('PASS', id)
      } catch (error) {
        failures.push(id)
        console.error('FAIL', id, error.message)
      }
    }
  }))
} finally {
  await browser.close()
}
console.log('Passed', routes.length - failures.length, 'of', routes.length, 'workspace routes')
if (failures.length) process.exitCode = 1
