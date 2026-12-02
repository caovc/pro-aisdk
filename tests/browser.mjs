import { verifyRegistryBlocks } from './registry-blocks.mjs'
import { verifyRecordings } from './recordings.mjs'
import assert from 'node:assert/strict'
import { verifyLicensed } from './licensed.mjs'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const inventory = JSON.parse(await readFile(new URL('../docs/inventory.json', import.meta.url), 'utf8'))
const siteUrl = process.env.SMOKE_SITE_URL
const base = process.env.SMOKE_BASE_PATH ?? '/'
const executablePath = process.env.CHROMIUM_PATH
const errors = []
const categoryExamples = {
  Blocks: '#sdk-stream',
  Components: '#prompt-input',
  Templates: '#support-desk',
}

function monitor(page, origin) {
  page.setDefaultTimeout(7000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    const { origin: requestOrigin, pathname } = new URL(response.url())
    const type = response.request().resourceType()
    if (requestOrigin === origin && response.status() >= 400 &&
        ['document', 'script', 'stylesheet', 'image', 'font'].includes(type)) {
      errors.push(`${response.status()} ${pathname}`)
    }
  })
}

async function openEntry(page, url, { href, name }) {
  await page.goto(new URL(href, url).href)
  await entryHeading(page, name).waitFor()
}

function entryHeading(page, name) {
  return page.getByRole('main').getByRole('heading', { name, level: 1, exact: true })
}

function galleryCards(page) {
  return page.getByRole('main').locator('a[aria-label][href^="#"]')
}

function readCards(cards) {
  return cards.evaluateAll(elements => elements.map(element => ({
    name: element.getAttribute('aria-label'),
    href: element.getAttribute('href'),
  })))
}

async function verifyGallery(page, url) {
  const main = page.getByRole('main')
  const heading = entryHeading(page, 'Pattern library for AI SDK')
  const cards = galleryCards(page)
  const search = main.getByRole('searchbox', { name: 'Search patterns' })
  const topics = main.getByRole('combobox', { name: 'Filter by topic' })

  await page.goto(url.href)
  await heading.waitFor()
  await cards.first().waitFor()
  const links = await readCards(cards)
  assert.ok(links.length > 0, 'The gallery has entries')
  assert.equal(new Set(links.map(link => link.href)).size, links.length, 'Gallery entry hashes are unique')

  const categoryLinks = []
  for (const [category, representative] of Object.entries(categoryExamples)) {
    const filter = main.getByRole('button', { name: category, exact: true })
    await filter.click()
    assert.equal(await filter.getAttribute('aria-pressed'), 'true')
    const matches = await readCards(cards)
    assert.ok(matches.some(link => link.href === representative), `${category} shows its examples`)
    categoryLinks.push(...matches)
  }
  assert.deepEqual(categoryLinks.map(link => link.href).sort(), links.map(link => link.href).sort(),
    'Each card appears under exactly one category')
  await main.getByRole('button', { name: 'All', exact: true }).click()
  assert.equal(await cards.count(), links.length)

  const writingIds = new Set(inventory.entries.filter(item => item.section === 'Writing').flatMap(item => item.localIds))
  await topics.selectOption('Writing')
  assert.deepEqual(await readCards(cards), links.filter(link => writingIds.has(link.href.slice(1))),
    'Topic choices filter by the mapped catalog sections')
  await search.fill('prose diff')
  await cards.and(main.getByRole('link', { name: 'Prose diff', exact: true })).click()
  await entryHeading(page, 'Prose diff').waitFor()
  await page.goBack()
  await heading.waitFor()
  assert.equal(await topics.inputValue(), 'Writing', 'Back restores the gallery topic')
  assert.equal(await cards.count(), 1, 'Topic and search filters combine')
  await main.getByRole('button', { name: 'Blocks', exact: true }).click()
  assert.equal(await topics.inputValue(), '', 'Changing the primary category clears the topic')
  assert.equal(await topics.getByRole('option', { name: 'Writing', exact: true }).count(), 0,
    'Only topics with entries in the selected category are offered')
  await main.getByRole('button', { name: 'All', exact: true }).click()

  await search.fill('  sdk stream console  ')
  const streamCard = cards.and(main.getByRole('link', { name: 'SDK stream console', exact: true }))
  await streamCard.waitFor()
  assert.equal(await cards.count(), 1, 'Gallery search matches titles without case or outer spaces')
  await main.getByRole('button', { name: 'Templates', exact: true }).click()
  const empty = main.getByRole('heading', { name: 'No matching patterns', exact: true })
  await empty.waitFor()
  assert.equal(await cards.count(), 0, 'Search and category filters combine')
  await main.getByRole('button', { name: 'Clear filters', exact: true }).press('Enter')
  await streamCard.waitFor()
  assert.equal(await cards.count(), links.length)
  assert.ok(await search.evaluate(element => element === document.activeElement))

  await search.fill('nothing should match this smoke test')
  await empty.waitFor()
  assert.equal(await cards.count(), 0, 'An unmatched search has no cards')
  await search.press('ControlOrMeta+a')
  await search.press('Backspace')
  await streamCard.waitFor()
  assert.equal(await cards.count(), links.length, 'The keyboard can clear search and restore the catalog')

  await search.fill('SDK stream console')
  await streamCard.focus()
  await page.keyboard.press('Enter')
  await entryHeading(page, 'SDK stream console').waitFor()
  assert.equal(new URL(page.url()).hash, '#sdk-stream')
  await page.goBack()
  await heading.waitFor()
  assert.equal(await search.inputValue(), 'SDK stream console', 'Back restores the gallery search')
  assert.equal(await cards.count(), 1)
  await page.goForward()
  await entryHeading(page, 'SDK stream console').waitFor()
  await page.reload()
  await entryHeading(page, 'SDK stream console').waitFor()
  assert.equal(new URL(page.url()).hash, '#sdk-stream')

  await page.goto(new URL('#library', url).href)
  await heading.waitFor()
  assert.equal(await cards.count(), links.length, 'The library hash opens the gallery directly')
  return links
}

async function verifyIndex(page, url, galleryLinks) {
  const index = page.getByRole('complementary', { name: 'Library index' })
  const main = page.getByRole('main')
  const viewSwitch = main.locator('.demo-toolbar .view-switch')
  const preview = viewSwitch.getByRole('tab', { name: 'Preview', exact: true })
  const usage = viewSwitch.getByRole('tab', { name: 'Usage', exact: true })
  await openEntry(page, url, galleryLinks[0])
  await index.getByRole('link').first().waitFor()
  const links = await index.getByRole('link').evaluateAll(elements => elements.map(element => ({
    name: element.textContent.trim(),
    href: element.getAttribute('href'),
  })))
  const byHref = (a, b) => a.href.localeCompare(b.href)
  assert.deepEqual(links.toSorted(byHref), galleryLinks.toSorted(byHref), 'Gallery and detail index list the same entries')

  for (const { name, href } of links) {
    assert.match(href, /^#[a-z0-9]+(?:-[a-z0-9]+)*$/, `${name} appears at a shareable URL`)
    const link = index.locator('a[href="' + href + '"]')
    await link.click()
    await entryHeading(page, name).waitFor()
    assert.equal(new URL(page.url()).hash, href)
    assert.equal(await link.getAttribute('aria-current'), 'page')
    assert.equal(await preview.getAttribute('aria-selected'), 'true')
    assert.ok(await main.locator('.preview').isVisible())
    await usage.click()
    await main.locator('.use').getByRole('heading', { name: 'Usage', exact: true }).waitFor()
    assert.equal(await usage.getAttribute('aria-selected'), 'true')
    assert.ok(await main.getByRole('link', { name: 'Browse source' }).isVisible())
    assert.equal(await main.locator('.preview').isVisible(), false)
    await preview.click()
    assert.ok(await main.locator('.preview').isVisible())
    assert.equal(await main.locator('.use').getByRole('heading', { name: 'Usage', exact: true }).count(), 0)
  }

  const filter = index.getByRole('searchbox', { name: 'Filter library' })
  await filter.fill('SDK stream console')
  const matched = index.getByRole('link', { name: 'SDK stream console', exact: true })
  await matched.waitFor()
  assert.equal(await index.getByRole('link').count(), 1, 'The search filters the catalog')
  await filter.fill('no demo matches this search')
  await index.getByText('No matching entries.', { exact: true }).waitFor()
  assert.equal(await index.getByRole('link').count(), 0)
  await filter.clear()
  assert.equal(await index.getByRole('link').count(), links.length)

  await page.goto(new URL('#missing-smoke-test-route', url).href)
  await main.getByRole('heading', { name: 'Entry unavailable' }).waitFor()
  await main.getByRole('link', { name: 'Return to the library' }).click()
  await entryHeading(page, 'Pattern library for AI SDK').waitFor()
}

async function verifyCoverage(page) {
  const navigation = page.getByRole('navigation', { name: 'Main navigation' })
  const coverageLink = navigation.getByRole('link', { name: 'Coverage', exact: true })
  await coverageLink.click()
  await entryHeading(page, 'Coverage ledger').waitFor()
  assert.equal(new URL(page.url()).hash, '#project-notes')
  assert.equal(await coverageLink.getAttribute('aria-current'), 'page')
  const main = page.getByRole('main')
  const search = main.getByRole('searchbox', { name: 'Find a reference' })
  const category = main.getByRole('combobox', { name: 'Category' })
  const access = main.getByRole('combobox', { name: 'Access' })
  const status = main.getByRole('combobox', { name: 'Status' })
  const rows = main.locator('tbody').getByRole('row')
  assert.equal(await rows.count(), inventory.entries.length)
  const example = inventory.entries.find(item => item.localIds.includes('supply-shop'))
  assert.ok(example, 'The ledger connects the supply shop demo to a reference')

  await category.selectOption(example.group)
  assert.equal(await rows.count(), inventory.entries.filter(item => item.group === example.group).length)
  await access.selectOption(example.access)
  await status.selectOption(example.status)
  const matches = inventory.entries.filter(item =>
    item.group === example.group && item.access === example.access && item.status === example.status)
  assert.equal(await rows.count(), matches.length, 'Coverage filters all apply simultaneously')
  await search.fill('supply-shop')
  const visibleMatches = matches.filter(item => [item.label, item.section, ...item.localIds]
    .some(value => value?.toLowerCase().includes('supply-shop')))
  const reference = rows.filter({ has: page.getByRole('link', { name: example.label, exact: true }) })
  await reference.waitFor()
  assert.equal(await rows.count(), visibleMatches.length, 'Coverage search matches a local example ID')
  await reference.locator('summary').click()
  if (example.remaining) await reference.getByText(example.remaining, { exact: true }).waitFor()
  await main.getByRole('button', { name: 'Clear filters' }).click()
  await search.fill('Wilson')
  await rows.filter({ has: page.getByRole('link', { name: 'change-impact', exact: true }) }).waitFor()
  await search.fill('nothing should match this ledger smoke test')
  await main.getByRole('heading', { name: 'No matching references' }).waitFor()
  assert.equal(await rows.count(), 0)
  await main.getByRole('button', { name: 'Clear filters' }).click()
  assert.equal(await rows.count(), inventory.entries.length, 'Clearing filters restores all references')
  await search.fill('supply-shop')
  await reference.getByRole('link', { name: 'supply-shop', exact: true }).click()
  await entryHeading(page, 'Supply shop').waitFor()
  assert.equal(new URL(page.url()).hash, '#supply-shop')
}

async function verifyStream(page, url) {
  await openEntry(page, url, { href: '#sdk-stream', name: 'SDK stream console' })
  const stream = page.getByRole('region', { name: 'SDK stream console' })
  const conversation = stream.getByRole('list', { name: 'Conversation' })
  const regenerate = stream.getByRole('button', { name: 'Regenerate reply' })
  const message = stream.getByRole('textbox', { name: 'Message', exact: true })
  const stop = stream.getByRole('button', { name: 'Stop', exact: true })
  const status = stream.getByRole('status')

  await message.fill('Proof')
  await stream.getByText('5/4000', { exact: true }).waitFor()
  await stream.getByRole('button', { name: 'Explain streaming' }).click()
  await stop.waitFor()
  await regenerate.waitFor()
  const reply = conversation.getByRole('listitem').last()
  assert.match(await reply.innerText(), /yields a sequence of text-delta events/)
  assert.equal(await conversation.getByRole('listitem').count(), 2)
  await regenerate.click()
  await stop.waitFor()
  await regenerate.waitFor()
  assert.match(await reply.innerText(), /the assistant message you are reading/)
  assert.equal(await conversation.getByRole('listitem').count(), 2, 'Regeneration replaces the reply')

  await message.fill('How do I connect a production server?')
  await stream.getByRole('button', { name: 'Send', exact: true }).click()
  await stop.click()
  await regenerate.waitFor()
  assert.equal(await status.innerText(), 'Local transport')
  assert.equal(await stream.getByRole('alert').count(), 0, 'Stopping the stream is a normal action')
}

async function verifyGatewaySample(page, url) {
  await openEntry(page, url, { href: '#gateway-chat', name: 'Gateway chat' })
  const gateway = page.getByRole('region', { name: 'Gateway chat', exact: true })
  await gateway.getByLabel('Prompt', {exact: true}).fill('Which release checks remain open?')
  await gateway.getByRole('button', { name: 'Generate', exact: true }).click()
  await gateway.getByText('Generation complete', { exact: true }).waitFor()
  assert.ok((await gateway.getByLabel('Result', { exact: true }).innerText()).trim())
  await gateway.getByText('Connect a Gateway model locally', { exact: true }).click()
  await gateway.getByText('AI_GATEWAY_API_KEY', { exact: true }).waitFor()
}

async function verifyDesk(page, url) {
  await openEntry(page, url, { href: '#support-desk', name: 'Support desk' })
  const panel = page.getByRole('main')
  const draft = panel.getByRole('textbox', { name: 'Reply draft' })
  await panel.getByRole('button', { name: /T-108.*Missing supply list/s }).click()
  await panel.getByText('Desk handbook', { exact: true }).click()
  await panel.getByText('Ink, plates and paper are supplied. Participants bring an apron.').waitFor()
  assert.ok(await panel.getByRole('button', { name: 'Record & resolve' }).isDisabled())
  await panel.getByRole('button', { name: 'Draft from handbook' }).click()
  assert.match(await draft.inputValue(), /Hi Noor/)
  await draft.fill('The studio provides paper and ink. Please bring an apron.')
  await panel.getByRole('button', { name: 'Record & resolve' }).click()
  await panel.getByRole('status').filter({ hasText: '1 of 3 cases resolved locally' }).waitFor()
  const recorded = panel.getByRole('textbox', { name: 'Recorded reply' })
  assert.equal(await recorded.inputValue(), 'The studio provides paper and ink. Please bring an apron.')
  assert.equal(await recorded.getAttribute('readonly'), '')
  await panel.getByRole('button', { name: 'Reopen case' }).click()
  await panel.getByRole('status').filter({ hasText: '0 of 3 cases resolved locally' }).waitFor()
  assert.equal(await draft.inputValue(), 'The studio provides paper and ink. Please bring an apron.')
}

async function verifyMobile(page, url, links) {
  const index = page.getByRole('complementary', { name: 'Library index' })
  const browse = page.getByRole('button', { name: /Browse library/ })
  await page.goto(url.href)
  await entryHeading(page, 'Pattern library for AI SDK').waitFor()
  const overflows = []
  await recordOverflow(page, 'Pattern library', overflows)
  await page.getByRole('main').getByRole('button', { name: 'Templates', exact: true }).click()
  const card = galleryCards(page).and(page.getByRole('link', { name: 'Support desk', exact: true }))
  await card.tap()
  await entryHeading(page, 'Support desk').waitFor()
  await browse.waitFor()
  assert.equal(await browse.getAttribute('aria-expanded'), 'false')
  assert.equal(await index.isVisible(), false)
  await browse.click()
  assert.equal(await browse.getAttribute('aria-expanded'), 'true')
  await index.getByRole('link', { name: links[0].name, exact: true }).click()
  await entryHeading(page, links[0].name).waitFor()
  assert.equal(await browse.getAttribute('aria-expanded'), 'false')
  assert.equal(await index.isVisible(), false)

  for (const link of links) {
    await openEntry(page, url, link)
    await recordOverflow(page, link.name, overflows)
  }
  await page.goto(new URL('#project-notes', url).href)
  await entryHeading(page, 'Coverage ledger').waitFor()
  await recordOverflow(page, 'Coverage ledger', overflows)
  assert.deepEqual(overflows, [], 'Every mobile view fits the viewport')
}

async function recordOverflow(page, name, overflows) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }))
  if (scrollWidth > clientWidth) {
    overflows.push(`${name} (${scrollWidth}px at ${clientWidth}px)`)
  }
}

let server
let browser
try {
  if (!siteUrl) {
    server = await preview({ base, preview: { host: '127.0.0.1', port: 0 } })
  }
  const url = new URL(siteUrl ?? server.resolvedUrls.local[0])
  browser = await chromium.launch({ executablePath })
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  monitor(desktop, url.origin)
  const links = await verifyGallery(desktop, url)
  await verifyIndex(desktop, url, links)
  await verifyCoverage(desktop)
  await verifyStream(desktop, url)
  await verifyGatewaySample(desktop, url)
  await verifyDesk(desktop, url)
  await verifyRecordings(desktop, url)
  await verifyLicensed(desktop, url)
  await verifyRegistryBlocks(desktop, url)

  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  monitor(mobile, url.origin)
  await verifyMobile(mobile, url, links)
  assert.deepEqual(errors, [], 'The site does not emit browser exceptions or fail to load required assets')
  console.log(`Browser smoke passed for the gallery, coverage ledger, ${links.length} entries, SDK streaming, and support case workflow.`)
} finally {
  try {
    await browser?.close()
  } finally {
    await server?.close()
  }
}
