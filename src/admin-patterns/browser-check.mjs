import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const importedUsage={asOf:'2026-08-14',members:['Lee','Sky'],paidSeats:3,rates:{Folio:{input:2,output:5}},
  events:[{at:'2026-08-14',member:'Lee',key:'Folding',feature:'Imposition',response:{modelId:'Folio'},usage:{inputTokens:1_000_000,outputTokens:200_000}},
    {at:'2026-08-07',member:'Lee',key:'Folding',feature:'Imposition',response:{modelId:'Folio'},usage:{inputTokens:5,outputTokens:2},providerMetadata:{gateway:{cost:'0.75'}}}]}
async function importUsage(v,data) {
  const details=v.panel.locator('.adm-usage-source')
  if(!await details.evaluate(node=>node.open)) await details.locator('summary').click()
  await v.label('Import usage JSON').setInputFiles({name:'usage.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
}
const checks = {
  'agent-inbox': async (v) => {
    await v.label('Select Proof needs a second reader').check()
    await v.click('Snooze 1')
    await v.label('Folder').selectOption('Snoozed')
    await v.has('Proof needs a second reader')
    await v.label('Select Proof needs a second reader').check()
    await v.click('Resume 1')
    await v.has('No conversations in this view.')
  },
  'agent-thread': async (v) => {
    await v.text('Inspect source lookup').click()
    await v.click('Approve note')
    await v.fill('Reply', 'Hold the blue proof')
    await v.click('Add reply')
    await v.has('You · Hold the blue proof')
    await v.click('Reopen review')
    await v.button('Approve note').waitFor()
  },
  'inbox-views': async (v) => {
    await v.click('Archive agent · 2')
    await v.has('Indexing the winter catalog')
    await v.label('Select Two records share a title').check()
    await v.click('Archive 1')
    await v.click('Archived · 1')
    await v.has('Two records share a title')
  },
  'waiting-on': async (v) => {
    await v.click('Use new labels')
    await v.has('Use new labels')
    await v.click('Undo answer')
    await v.click('Advance 150 seconds')
    await v.has('Deadline passed without an answer.')
  },
  'ask-and-wait': async (v) => {
    await v.fill('Sample answer', 'All shelf numbers match')
    await v.click('Deliver answer')
    await v.has('All shelf numbers match')
    await v.click('Ask another question')
    await v.fill('Question', 'Check the yellow proof')
    await v.click('Send sample question')
    await v.click('Reach deadline')
    await v.has('No answer before the deadline.')
  },
  'inbox-screen': async (v) => {
    await v.has('While you were away: 2 conversations need review.')
    await v.text('Proof needs a second reader').click()
    await v.click('Approve note')
    await v.button('Needs you · 1').waitFor()
    await v.fill('Reply', 'Filed the note')
    await v.click('Add reply')
    await v.text('Two records share a title').first().click()
    await v.text('Proof needs a second reader').first().click()
    await v.has('You · Filed the note')
  },
  'agent-gate': async (v) => {
    await v.click('Handoff')
    await v.click('Studio editor')
    await v.click('Record decision')
    await v.has('Handoff · Studio editor')
    await v.click('Schedule')
    await v.click('Skip gate')
    await v.has('Schedule · Skipped')
  },
  'generative-form': async (v) => {
    await v.click('Proof replacement')
    await v.fill('Items', '4')
    await v.fill('Contact', 'Ari')
    await v.click('Record request')
    await v.has('Ari · PR-044 · 4 item(s) · reply requested')
  },
  'guardrail-notice': async (v) => {
    await v.click('Privacy')
    await v.text('Review the finding').click()
    await v.click('Review exception')
    await v.click('Keep held')
    await v.click('Request local review')
    await v.has('Review requested')
  },
  'agent-plan': async (v) => {
    await v.fill('Step 1', 'Inspect proofs')
    await v.click('Approve plan')
    await v.click('Run next step')
    await v.click('Run next step')
    await v.click('Resume failed step')
    for (let i = 0; i < 3; i++) await v.click('Run next step')
    await v.has('All 4 steps completed.')
  },
  'cursor-questions-panel': async (v) => {
    await v.button('1 · Editor').focus()
    await v.button('1 · Editor').press('2')
    await v.click('Next')
    await v.click('1 · References')
    await v.click('3 · Page order')
    await v.click('Next')
    await v.fill('Handoff note', 'Send to print lead')
    await v.click('Finish')
    await v.has('References, Page order')
    await v.has('Send to print lead')
  },

  'api-key-manager': async (v) => {
    await v.fill('Key name', 'Reader')
    await v.click('Create sample key')
    await v.click('Hide value')
    await v.click('Revoke Reader')
    await v.click('Confirm revoke')
    assert(!(await v.button('Revoke Reader').count()))
  },
  quickstart: async (v) => {
    await v.click('Python')
    await v.has("result = requests.get('https://studio.example/v1/runs/press-7')")
    await v.click('No key')
    await v.click('Enable sample access')
    await v.click('Send local request')
    await v.has('200 OK · press-7 · proof ready')
  },
  'endpoint-bar': async (v) => {
    await v.click('POST /v1/runs')
    await v.fill('Run ID', 'batch-4')
    await v.click('Send local request')
    await v.has('201 · batch-4 queued')
    await v.click('DELETE /v1/runs/{id}')
    await v.click('Send local request')
    await v.has('200 · batch-4 cancelled')
  },
  'schema-fields': async (v) => {
    await v.text('Delivery variants').click()
    await v.click('Artifact')
    await v.has('format: "markdown" | "text"')
    await v.label('Required fields only').check()
    assert(!(await v.text('delivery').count()))
  },
  'response-examples': async (v) => {
    await v.click('2 fields')
    await v.panel.getByText(/"input": 200/).waitFor()
    await v.click('429')
    await v.has('Request error · 429')
    await v.has('rate_limited')
  },
  'api-reference-nav': async (v) => {
    await v.fill('Filter endpoints', 'file')
    await v.click('GET · Read file')
    await v.button('GET · Read file').press('ArrowDown')
    await v.has('Register file')
  },
  'copy-page-menu': async (v) => {
    await v.click('Prepare assistant context')
    await v.panel
      .locator('pre')
      .getByText(/Use this reference/)
      .waitFor()
    await v.click('Return to article')
    await v.click('Page options')
    await v.click('Read as Markdown')
    await v.panel
      .locator('pre')
      .getByText(/# Create a review/)
      .waitFor()
  },

  'budget-alerts': async (v) => {
    await v.click('Simulate run')
    await v.has('Alert for Finance desk')
  },
  'spend-limits': async (v) => {
    await v.click('$184.00 / $160.00')
    await v.fill('New limit for Archive assistant', '220')
    await v.click('Save limit')
    await v.has('0 at limit')
  },
  'plan-compare': async (v) => {
    await v.fill('Thousands of tokens', '30')
    await v.has('$36.00 less on Studio')
    await v.click('Preview switch to Collective')
    await v.has('Collective · Current')
  },
  'payment-method': async (v) => {
    await v.click('Use replacement method')
    await v.click('Retry sample invoice')
    await v.has('Ready for renewal')
  },
  'credit-top-up': async (v) => {
    await v.label('Reload $25 when below $10').check()
    await v.click('Use one day')
    await v.has('Applied $25 automatic refill')
    await v.has('$31.00 left')
  },
  'top-spenders': async (v) => {
    await v.button('Show 1 other').waitFor()
    await v.click('Keys')
    await v.click('Show 2 others')
    await v.has('Testing')
    await v.has('54% · $84.00')
    await importUsage(v,importedUsage)
    await v.has('Usage log imported.')
    await v.has('100% · $3.00')
    await v.panel.getByText(/Folding grew most, by \$2.25/).waitFor()
    await importUsage(v,{...importedUsage,paidSeats:1})
    await v.has('Use unique members and a paid seat count from the roster size to 5,000.')
    await v.has('100% · $3.00')
    await v.page.reload()
    await v.has('Lee')
    await v.page.goto(new URL('#seat-usage',v.page.url()).href)
    await v.has('2 of 3 seats idle or unassigned')
    await v.has('No usage recorded')
  },
  'seat-usage': async (v) => {
    await v.click('Review unused seats')
    await v.click('Confirm seat removal')
    await v.has('0 of 5 seats idle or unassigned')
    await v.page.reload()
    await v.has('0 of 5 seats idle or unassigned')
    await importUsage(v,importedUsage)
    await v.has('No usage recorded')
    await v.panel.getByRole('checkbox',{name:/Sky/}).uncheck()
    await v.has('Monthly savings $12.00')
    await v.click('Review unused seats');await v.click('Confirm seat removal')
    await v.has('1 of 2 seats idle or unassigned')
    await v.panel.getByRole('checkbox',{name:/Sky/}).check()
    await v.click('Review unused seats')
    await v.button('Confirm seat removal').waitFor()
    const second=await v.page.context().newPage()
    try {
      await second.goto(v.page.url())
      const panel=second.locator('.adm').first()
      await importUsage({panel,label:name=>panel.getByLabel(name,{exact:true})},{...importedUsage,paidSeats:4})
      await v.has('3 of 4 seats idle or unassigned')
      assert.equal(await v.button('Confirm seat removal').count(),0)
      await v.button('Review unused seats').waitFor()
    } finally { await second.close() }
  },
  'cost-anomaly': async (v) => {
    await v.click('Indexing')
    await v.click('Mark expected')
    await v.has('Spike acknowledged for this sample.')
    await v.click('Reopen anomaly')
    assert.equal(await v.text('Spike acknowledged for this sample.').count(),0)
    await importUsage(v,importedUsage)
    await v.has('New spend')
    await v.has('Folding')
    await v.label('Attribute increase to').selectOption('member')
    await v.has('Lee')
    await v.label('Attribute increase to').selectOption('feature')
    await v.panel.getByText('Imposition',{exact:true}).last().waitFor()
  },
  'data-retention': async (v) => {
    await v.label('Files retention').selectOption('7')
    await v.has('Draft schedule · review before applying')
    await v.click('Apply schedule')
    await v.has('Current local schedule')
  },
  'model-access': async (v) => {
    await v.label('Spruce').uncheck()
    await v.has('New chats open with Rowan.')
    assert(await v.label('Rowan').isDisabled())
  },
  'moderation-queue': async (v) => {
    await v.click('Private contact detail · 3 reports')
    await v.click('Hide response')
    await v.click('Resolved')
    await v.click('Private contact detail · 3 reports')
    await v.click('Reopen report')
    await v.has('No reports in this view.')
  },
  'workspace-data-policy': async (v) => {
    await v.label('Require zero provider retention').check()
    await v.click('Apply rules')
    await v.has('Local policy applied to 14 members.')
    await v.click('Member')
    assert(await v.label('Require zero provider retention').isDisabled())
  },
  'trust-center': async (v) => {
    await v.click('Request access')
    await v.click('Review agreement')
    await v.fill('Display name', 'Ari')
    await v.click('Record acknowledgement')
    await v.has('Acknowledged locally by Ari.')
  },
  'subprocessor-list': async (v) => {
    await v.panel.getByRole('combobox', { name: 'Data region' }).selectOption('United States')
    await v.text('Workshop relay · United States').click()
    await v.has('Delivery metadata · planned January 8')
    await v.fill('Change notices', 'ops@atelier.example')
    await v.click('Save local subscription')
    await v.has('Local preference saved for ops@atelier.example.')
  },
  'data-region': async (v) => {
    await v.click('Australia')
    await v.click('Review move')
    await v.fill('Type Studio to confirm', 'Studio')
    await v.click('Start local move')
    await v.click('Finish sample migration')
    await v.has('Workspace now uses Australia.')
  },
  'domain-verification': async (v) => {
    await v.click('Check record')
    await v.has('Record has not appeared in the sample zone.')
    await v.label('Add record to sample DNS zone').check()
    await v.click('Check record')
    await v.has('Sample record matched.')
    await v.label('Allow members of this sample domain to join').check()
  },
  'sso-setup': async (v) => {
    await v.click('Configure provider')
    await v.fill('Atlas OIDC metadata URL', 'http://invalid.example')
    await v.click('Check metadata')
    await v.has('Enter an HTTPS metadata URL with a hostname.')
    await v.fill('Atlas OIDC metadata URL', 'https://directory.example/metadata')
    await v.click('Check metadata')
    await v.click('Test sample sign-in')
    await v.label('Require SSO for members').check()
  },
  'scim-provisioning': async (v) => {
    await v.click('Retry Jules')
    await v.has('Allocate a sample seat before retrying.')
    await v.click('Allocate sample seat')
    await v.click('Retry Jules')
    await v.has('Jules added to the workspace.')
    await v.click('Rotate sample token')
    await v.click('Confirm token rotation')
    await v.has('demo-directory-token-2')
  },
}

const base = process.argv[2] || 'http://localhost:4197'
const ids = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(checks)
const output = process.env.ADMIN_SCREENSHOTS
if (output) await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || process.env.CHROMIUM || chromium.executablePath(),
  args: ['--no-sandbox'],
})
const failures = []
try {
  let cursor = 0
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      while (cursor < ids.length) {
        const id = ids[cursor++],
          context = await browser.newContext({ viewport: { width: 1180, height: 850 } }),
          page = await context.newPage()
        page.setDefaultTimeout(7000)
        try {
          const errors = []
          page.on('pageerror', (e) => errors.push(e.message))
          await page.goto(new URL('#' + id, base.endsWith('/') ? base : base + '/').href, { waitUntil: 'domcontentloaded' })
          const panel = page.locator('.adm').first()
          await panel.waitFor()
          const text = (name) => panel.getByText(name, { exact: true }),
            label = (name) => panel.getByLabel(name, { exact: true }),
            button = (name) => panel.getByRole('button', { name, exact: true })
          const v = {
            page,
            panel,
            text,
            label,
            button,
            click: (name) => button(name).click(),
            fill: (name, value) => label(name).fill(value),
            has: (name) => text(name).first().waitFor(),
          }
          if (output) await panel.screenshot({ path: output + '/' + id + '.png' })
          await checks[id](v)
          await page.setViewportSize({ width: 390, height: 844 })
          if (['top-spenders','seat-usage','cost-anomaly'].includes(id)) {
            await page.evaluate(()=>localStorage.removeItem('fieldwork:admin-usage:v1'))
            await page.goto(new URL('#'+id,base).href)
            await page.reload()
            await panel.waitFor()
            await checks[id](v)
          }
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
          assert.deepEqual(errors, [])
          console.log('PASS', id)
        } catch (error) {
          failures.push(id)
          console.error('FAIL', id, error.message)
        } finally {
          await context.close()
        }
      }
    }),
  )
} finally {
  await browser.close()
}
if (failures.length) process.exitCode = 1
