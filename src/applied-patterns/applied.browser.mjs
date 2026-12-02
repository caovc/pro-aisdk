import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = process.env.SMOKE_SITE_URL ? null : await createServer({ server: { host: '127.0.0.1', port: 0 } })
await server?.listen()
const site = new URL(process.env.SMOKE_SITE_URL || server.resolvedUrls.local[0])
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  page.setDefaultTimeout(8000)
  const ids = new Set()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  async function open(id, browserPage = page) {
    ids.add(id)
    await browserPage.goto(new URL('#' + id, site).href)
    const view = browserPage.locator('.fwt-artifact')
    await view.waitFor()
    return view
  }
  const click = (view, name) => view.getByRole('button', { name, exact: true }).click()
  const text = (view, name) => view.getByText(name, { exact: true }).waitFor()
  const fill = (view, name, value) => view.getByRole('textbox', { name, exact: true }).fill(value)
  const choose = (view, name, value) => view.getByRole('combobox', { name }).selectOption(value)
  async function downloaded(view, action, ext) {
    const waiting = page.waitForEvent('download')
    await click(view, action)
    const file = await waiting
    assert.ok(file.suggestedFilename().endsWith(ext))
    return readFile(await file.path())
  }

  let view = await open('prompt-ui-improver')
  await fill(view, 'Original prompt', 'Design a field visit map.')
  await choose(view, /Target platform/, 'Mobile app')
  await click(view, 'Expand design prompt')
  assert.match((await downloaded(view, 'Download brief', '.md')).toString(), /field visit map[\s\S]*Mobile app/)

  view = await open('ai-sdk-enrich-form')
  await fill(view, 'Professional biography', 'I work on writing and accessible research.')
  await click(view, 'Enrich profile')
  const profile = JSON.parse((await downloaded(view, 'Export profile JSON', '.json')).toString())
  assert.deepEqual(profile.skills, ['Accessibility', 'Writing', 'Research'])

  view = await open('examples-form-generator')
  await click(view, 'Equipment request')
  await click(view, 'Generate form')
  const form = view.getByRole('region', { name: 'Generated form' })
  await fill(form, 'Name', 'Lee')
  await fill(form, 'Equipment', 'Hand trowel')
  await click(form, 'Save form response')
  assert.match((await downloaded(form, 'Download response', '.json')).toString(), /Hand trowel/)

  view = await open('agent-usecase-marketing-plan-implement')
  await choose(view, /Outreach channel/, 'Flyer')
  await click(view, 'Draft campaign plan')
  await click(view, 'Approve and prepare')
  await text(view, 'Campaign handoff ready.')
  assert.match((await downloaded(view, 'Download campaign plan', '.md')).toString(), /a flyer invitation/)

  view = await open('example-agent-branding')
  await choose(view, /Sample organization/, 'Trailnotes')
  await click(view, 'Palette')
  await text(view, '#224c48')
  assert.match((await downloaded(view, 'Download brand notes', '.md')).toString(), /Trailnotes/)

  for (const [id, preset, label] of [
    ['example-brand-image-generation', 'Display shelf', 'Product label'],
    ['example-brand-mood-image-generation', 'Soft planting', 'Board theme'],
    ['example-brand-guidelines-image-generation', 'Typography', 'Guideline cover'],
  ]) {
    view = await open(id)
    await fill(view, label, 'Updated board title')
    await click(view, preset)
    await click(view, 'Render artwork')
    await view.locator('canvas[aria-label="Updated board title"]').waitFor()
    assert.equal((await downloaded(view, 'Download artwork PNG', '.png')).subarray(1, 4).toString(), 'PNG')
  }

  view = await open('example-agent-competitor')
  await choose(view, /Compare Seedworks with/, 'Paper Lane')
  await click(view, 'Offer')
  await text(view, 'Book a studio induction')
  assert.match((await downloaded(view, 'Download comparison', '.md')).toString(), /Paper Lane/)

  view = await open('example-agent-data-analysis')
  await fill(view, 'Dataset CSV', 'Site,Visits\nGate,7\nDesk,19')
  await click(view, 'Load dataset')
  await click(view, 'Compute mean')
  await text(view, 'Mean: 13.00')
  await click(view, 'Compute sum')
  await text(view, 'Sum: 26')

  for (const id of ['example-agent-a11y-audit', 'example-agent-seo-audit']) {
    view = await open(id)
    await click(view, 'Run local audit')
    await text(view, '25 / 100')
    await click(view, 'Load improved sample')
    await click(view, 'Run local audit')
    await text(view, '100 / 100')
  }

  view = await open('example-agent-just-bash-marketing')
  await click(view, 'Run local command')
  await click(view, 'audience.md')
  await click(view, 'Run local command')
  await text(view, 'Audience: first-time seed savers and volunteers. Focus on practical instructions.')
  await fill(view, 'Workspace command', 'pwd')
  await click(view, 'Run local command')
  await text(view, 'Use ls or readfile followed by a listed sample name.')

  view = await open('example-agent-reddit-validation')
  await fill(view, 'Idea keywords', 'storage')
  await click(view, 'Compare discussions')
  await text(view, '1 matching discussions')
  await text(view, 'Seed storage tips for small apartments')

  view = await open('levee-brand-strategy')
  const stageButton = (name) => view.getByRole('list', { name: 'Plan sections' }).getByRole('button', { name: new RegExp(name) })
  assert.ok(await stageButton('Target audience').isDisabled())
  await fill(view, 'Organization name', 'Garden commons')
  await choose(view, 'Industry', 'Community organization')
  await fill(view, 'Elevator pitch', 'Help new volunteers connect with growers.')
  await click(view, 'Continue')
  await fill(view, 'Core values', 'Care, care, Clarity')
  await fill(view, 'Brand personality', 'Patient and practical')
  assert.ok(await view.getByRole('button', {name:'Continue', exact:true}).isDisabled())
  await fill(view, 'Core values', 'Care, Trust, Clarity')
  await click(view, 'Continue')
  await fill(view, 'Primary audience', 'First-year growers')
  await fill(view, 'Audience need', 'Find a nearby mentor')
  await click(view, 'Continue')
  await fill(view, 'Current alternative', 'Directory of workshops')
  await fill(view, 'Distinctive benefit', 'Meet the grower before signup')
  await fill(view, 'Supporting evidence', 'Twelve growers hosted visits in May')
  await click(view, 'Continue')
  await fill(view, 'Preferred message', 'Learn by planting together')
  await fill(view, 'Main action', 'Reserve a plot visit')
  await click(view, 'Build the plan')
  const brandPlan = (await downloaded(view, 'Download plan', '.md')).toString()
  assert.match(brandPlan, /Garden commons[\s\S]*Twelve growers[\s\S]*Reserve a plot visit/)
  await stageButton('Target audience').click()
  await fill(view, 'Audience need', 'A weekend orientation')
  assert.ok(await stageButton('Strategy synthesis').isDisabled())
  await click(view, 'Continue')
  assert.equal(await view.getByLabel('Supporting evidence').inputValue(), 'Twelve growers hosted visits in May')

  view = await open('levee-user-research')
  await fill(view, 'Project name', 'Orient volunteers')
  await fill(view, 'Product or feature', 'the seed swap signup')
  await choose(view, 'Research type', 'Usability study')
  await fill(view, 'Decision context', 'Choose how to group the signup steps.')
  await click(view, 'Continue')
  await fill(view, 'Participants', 'weekend volunteers')
  await fill(view, 'Research questions', 'Which steps are unclear?\nWhere do participants pause?')
  await click(view, 'Continue')
  await click(view, 'Suggest moderator prompts')
  const guide = await view.getByLabel('Moderator prompts').inputValue()
  assert.match(guide, /weekend volunteers[\s\S]*Show me how[\s\S]*seed swap signup/)
  await fill(view, 'Moderator prompts', guide + '\nWhat felt unexpectedly easy?')
  await fill(view, 'Evidence to record', 'Record hesitation and abandonment')
  await page.reload()
  await view.getByRole('heading', { name:'Interview guide' }).waitFor()
  assert.match(await view.getByLabel('Moderator prompts').inputValue(), /unexpectedly easy/)
  await click(view, 'Continue')
  await fill(view, 'Recruitment channel', 'Weekend signup list')
  await fill(view, 'Analysis and handoff', 'Discuss friction themes with the volunteer lead.')
  await click(view, 'Build the plan')
  const researchPlan = (await downloaded(view, 'Download plan', '.md')).toString()
  assert.match(researchPlan, /Orient volunteers[\s\S]*unexpectedly easy[\s\S]*Weekend signup list/)
  await page.reload()
  await view.getByRole('heading', { name:'Plan ready' }).waitFor()

  for (const [id, heading] of [['firecrawl-brand-pdf', 'Trailnotes brand kit'], ['firecrawl-landing-page-teardown-pdf', 'Trailnotes landing-page review']]) {
    view = await open(id)
    await choose(view, /Sample site/, 'Trailnotes')
    await click(view, 'Build PDF preview')
    await text(view, heading)
    const exported = (await downloaded(view, 'Download PDF', '.pdf')).toString()
    assert.ok(exported.startsWith('%PDF-1.4') && exported.includes(heading))
  }

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  mobile.on('pageerror', error => errors.push(error.message))
  for (const id of [...ids]) {
    const preview = await open(id, mobile)
    if (id === 'levee-user-research') {
      await fill(preview, 'Project name', 'Mobile study')
      await fill(preview, 'Product or feature', 'Volunteer calendar')
      await choose(preview, 'Research type', 'Discovery interview')
      await fill(preview, 'Decision context', 'Decide how to invite volunteers.')
      await click(preview, 'Continue')
      await preview.getByRole('heading', {name:'Research questions'}).waitFor()
    }
    if (id === 'levee-brand-strategy') {
      await fill(preview, 'Organization name', 'Mobile garden')
      await choose(preview, 'Industry', 'Other')
      await fill(preview, 'Elevator pitch', 'Support local planting.')
      await click(preview, 'Continue')
      await preview.getByLabel('Core values').waitFor()
    }
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), id + ' fits on mobile')
  }
  assert.equal(ids.size, 18)
  assert.deepEqual(errors, [])
  console.log('18 applied workflows, selected outputs and mobile widths passed in Chromium.')
} finally {
  await browser?.close()
  await server?.close()
}
