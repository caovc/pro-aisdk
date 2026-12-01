import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const siteUrl = process.env.SMOKE_SITE_URL
const base = process.env.SMOKE_BASE_PATH ?? '/'
const executablePath = process.env.CHROMIUM_PATH
const errors = []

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
  await page.getByRole('main').getByRole('heading', { name, exact: true }).waitFor()
}

async function verifyIndex(page, url) {
  const index = page.getByRole('complementary', { name: 'Library index' })
  const main = page.getByRole('main')
  const preview = main.getByRole('button', { name: 'Preview', exact: true })
  const usage = main.getByRole('button', { name: 'Usage', exact: true })
  await page.goto(url.href)
  await index.getByRole('link').first().waitFor()
  const links = await index.getByRole('link').evaluateAll(elements => elements.map(element => ({
    name: element.textContent.trim(),
    href: element.getAttribute('href'),
  })))
  assert.ok(links.length > 0, 'The catalog has entries')
  assert.equal(new Set(links.map(link => link.href)).size, links.length, 'Entry hashes are unique')

  for (const { name, href } of links) {
    assert.match(href, /^#[a-z0-9]+(?:-[a-z0-9]+)*$/, `${name} appears at a shareable URL`)
    const link = index.getByRole('link', { name, exact: true })
    await link.click()
    await main.getByRole('heading', { name, exact: true }).waitFor()
    assert.equal(new URL(page.url()).hash, href)
    assert.equal(await link.getAttribute('aria-current'), 'page')
    assert.equal(await preview.getAttribute('aria-pressed'), 'true')
    assert.ok(await main.locator('.preview').isVisible())
    await usage.click()
    await main.getByRole('heading', { name: 'Usage', exact: true }).waitFor()
    assert.equal(await usage.getAttribute('aria-pressed'), 'true')
    assert.ok(await main.getByRole('link', { name: 'Browse source' }).isVisible())
    assert.equal(await main.locator('.preview').isVisible(), false)
    await preview.click()
    assert.ok(await main.locator('.preview').isVisible())
    assert.equal(await main.getByRole('heading', { name: 'Usage', exact: true }).count(), 0)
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
  await main.getByRole('heading', { name: links[0].name, exact: true }).waitFor()
  return links
}

async function verifyStream(page, url) {
  await openEntry(page, url, { href: '#sdk-stream', name: 'SDK stream console' })
  const stream = page.getByRole('region', { name: 'SDK stream console' })
  const conversation = stream.getByRole('list', { name: 'Conversation' })
  const regenerate = stream.getByRole('button', { name: 'Regenerate reply' })
  const message = stream.getByRole('textbox', { name: 'Message', exact: true })
  const stop = stream.getByRole('button', { name: 'Stop', exact: true })
  const status = stream.getByRole('status')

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
  await browse.waitFor()
  assert.equal(await browse.getAttribute('aria-expanded'), 'false')
  assert.equal(await index.isVisible(), false)
  await browse.click()
  assert.equal(await browse.getAttribute('aria-expanded'), 'true')
  await index.getByRole('link', { name: links.at(-1).name, exact: true }).click()
  await page.getByRole('main').getByRole('heading', { name: links.at(-1).name, exact: true }).waitFor()
  assert.equal(await browse.getAttribute('aria-expanded'), 'false')
  assert.equal(await index.isVisible(), false)

  const overflows = []
  for (const link of links) {
    await openEntry(page, url, link)
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }))
    if (scrollWidth > clientWidth) {
      overflows.push(`${link.name} (${scrollWidth}px at ${clientWidth}px)`)
    }
  }
  assert.deepEqual(overflows, [], 'Every mobile preview fits the viewport')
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
  const links = await verifyIndex(desktop, url)
  await verifyStream(desktop, url)
  await verifyDesk(desktop, url)

  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  monitor(mobile, url.origin)
  await verifyMobile(mobile, url, links)
  assert.deepEqual(errors, [], 'The site does not emit browser exceptions or fail to load required assets')
  console.log(`Browser smoke passed for ${links.length} entries, SDK streaming, and support case workflow.`)
} finally {
  try {
    await browser?.close()
  } finally {
    await server?.close()
  }
}
