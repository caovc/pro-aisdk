import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const base = new URL(process.env.SMOKE_SITE_URL || process.argv[2] || 'http://localhost:4173/')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
const errors = []
const slot = (stage, name) => stage.locator(`[data-slot="${name}"]`)
const button = (stage, name) => stage.getByRole('button', { name, exact: true })

async function verifySource(page, slug, manifest) {
  const entry = manifest.find(record => record.slug === slug)
  const card = page.locator('.registry-example')
  const source = card.locator('.registry-files')
  if (!(await source.evaluate(node => node.open))) await source.locator('summary').first().click()
  const read = source.getByText('Read ' + slug + '.tsx', { exact: true })
  await read.click()
  const jsonLink = card.getByRole('link', {name:'Registry JSON'})
  const [jsonDownload] = await Promise.all([page.waitForEvent('download'), jsonLink.click()])
  assert.equal(jsonDownload.suggestedFilename(), slug + '.json')
  const bytes = await readFile(await jsonDownload.path())
  assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.sha256)
  const registry = JSON.parse(bytes)
  assert.equal(await source.locator('pre code').textContent(), registry.files[0].content)
  assert.match(await source.innerText(), new RegExp(slug + '\\.json'))
  assert.equal(await card.getByRole('link', {name:/Upstream component/}).getAttribute('href'), entry.page)

  const download = card.getByRole('link', {name:'Download source + license'})
  const [zip] = await Promise.all([page.waitForEvent('download'), download.click()])
  assert.equal(zip.suggestedFilename(), slug + '.zip')
  const zipPath = await zip.path()
  const member = filename => execFileSync('unzip', ['-p', zipPath, filename])
  assert.deepEqual(execFileSync('unzip', ['-Z1', zipPath], {encoding:'utf8'}).trim().split('\n').sort(),
    ['LICENSE.txt', 'SOURCE.json', slug + '.json'].sort())
  assert.deepEqual(member(slug + '.json'), bytes)
  assert.deepEqual(JSON.parse(member('SOURCE.json')), entry)
  const license = await page.request.get(new URL(await card.getByRole('link', {name:'MIT license'}).getAttribute('href'), base).href)
  assert.deepEqual(member('LICENSE.txt'), await license.body())
  assert.match(member('LICENSE.txt').toString(), /MIT License[\s\S]+Copyright \(c\) aisdkagents\.com/)
}

async function prompts(page, stage, manifest) {
  for (const layout of ['vertical','horizontal']) {
    await page.getByRole('combobox',{name:'Layout'}).selectOption(layout)
    await button(stage, 'Usual').click()
    const choices = slot(stage, 'starter-prompts-prompt')
    assert.equal(await choices.count(), 4)
    const first = await choices.first().textContent()
    await choices.first().focus()
    await page.keyboard.press('Enter')
    assert.equal(await stage.locator('output').innerText(), 'Summarize the last proof review.')
    await slot(stage,'starter-prompts-more').click()
    assert.notEqual(await choices.first().textContent(), first)
    await button(stage,'Offline').click()
    assert.equal(await stage.getByRole('button',{name:/Find the delivery record/}).count(), 0)
    const more = stage.locator('.registry-options')
    if (!(await more.evaluate(node => node.open))) await more.locator('summary').click()
    await button(stage,'Disabled').click()
    assert.equal(await choices.first().isDisabled(), true)
    await button(stage,'Loading').click()
    assert.equal(await slot(stage,'starter-prompts').getAttribute('aria-busy'), 'true')
    assert.equal(await choices.count(), 0)
    await button(stage,'New session').click()
    await stage.getByText('No suggestions for this session yet.').waitFor()
    await verifySource(page, 'starter-prompts-' + layout, manifest)
  }
}

async function markdown(page, stage) {
  await stage.getByRole('cell',{name:'Paper samples',exact:true}).waitFor()
  await stage.getByText('Edit Markdown',{exact:true}).click()
  const source = '## Press notes\n\n**Bold** with [a link](https://example.org/).\n\n| Sheet | Count |\n| --- | --- |\n| Proof | 3 |\n\n```json\n{"sets":3}\n```\n\n> Ready for print.'
  await stage.getByRole('textbox',{name:'Markdown source'}).fill(source)
  await stage.getByRole('heading',{name:'Press notes'}).waitFor()
  assert.equal(await stage.getByRole('link',{name:'a link'}).getAttribute('href'), 'https://example.org/')
  assert.equal(await stage.locator('strong').innerText(), 'Bold')
  assert.equal(await stage.locator('blockquote').innerText(), 'Ready for print.')
  await slot(stage,'markdown-table').getByRole('cell',{name:'3'}).waitFor()
  await button(stage,'Copy code').click()
  await button(stage,'Copied').waitFor()
  assert.equal((await page.evaluate(()=>navigator.clipboard.readText())).trim(), '{"sets":3}')
  await button(stage,'Replay writing').click()
  await button(stage,'Finish now').click()
  await stage.getByText('Ready for print.',{exact:true}).waitFor()
  await button(stage,'Restore sample').click()
  await stage.getByRole('heading',{name:'Studio delivery notes'}).waitFor()
}

async function thread(page, stage) {
  await slot(stage,'chat-thread-tool').waitFor()
  await stage.getByRole('cell',{name:'Proofs',exact:true}).waitFor()
  await button(stage,'Copy reply').click()
  await button(stage,'Reply copied').waitFor()
  assert.match(await page.evaluate(()=>navigator.clipboard.readText()), /12 proofs/)
  await stage.getByText('Thread options',{exact:true}).click()
  await button(stage,'Clear conversation').click()
  await stage.getByText('Start a studio conversation.').waitFor()
  await stage.getByRole('checkbox',{name:'Fail next reply'}).check()
  const question = Array.from({length:65},(_,i)=>'Proof line ' + (i + 1)).join('\n')
  await stage.getByRole('textbox',{name:'Ask about the shipment'}).fill(question)
  await button(stage,'Send').click()
  await slot(stage,'chat-thread-waiting').waitFor({state:'attached'})
  await stage.getByRole('alert').getByText('The delivery record could not be read.').waitFor()
  await slot(stage,'chat-thread-retry').click()
  await stage.locator('[data-slot="chat-thread"][data-status="streaming"]').waitFor()
  await stage.getByText(/Two spare samples are reserved for binding/).waitFor()
  await button(stage,'Show more').click()
  assert.equal(await button(stage,'Show less').getAttribute('aria-expanded'), 'true')
  const scroller = slot(stage,'chat-thread-scroller')
  await scroller.evaluate(node => { node.scrollTop = 0; node.dispatchEvent(new Event('scroll')) })
  const jump = stage.locator('[data-slot="chat-thread-jump"]:not([inert])')
  await jump.click()
  await page.waitForFunction(()=> {
    const node = document.querySelector('[data-slot="chat-thread-scroller"]')
    return node.scrollHeight - node.scrollTop - node.clientHeight < 8
  })
}

async function tools(page, stage) {
  const state = name => stage.locator('[data-slot="tool-call"][data-status="'+name+'"]').first()
  await state('running').waitFor()
  const group = slot(stage,'tool-call-group-trigger')
  await group.click()
  assert.equal(await group.getAttribute('aria-expanded'),'false')
  await group.click()
  await stage.locator('[data-slot="tool-call-group"][data-status="done"]').waitFor({timeout:9000})
  await button(stage,'Review').click()
  await slot(stage,'tool-call-deny').click()
  await state('denied').waitFor()
  await button(stage,'Review').click()
  await slot(stage,'tool-call-approve').click()
  await state('done').waitFor()
  await stage.getByText('More tool states',{exact:true}).click()
  await button(stage,'Preparing').click()
  await state('streaming').waitFor()
  await button(stage,'Failed').click()
  await state('error').waitFor()
  await slot(stage,'tool-call-detail').getByText('The sample cabinet did not respond.').waitFor()
  await slot(stage,'tool-call-retry').click()
  await state('done').waitFor()
  await button(stage,'Copy result').click()
  assert.deepEqual(JSON.parse(await page.evaluate(()=>navigator.clipboard.readText())), {reserved:2})
  await button(stage,'Single call').click()
  await button(stage,'Copy arguments').click()
  assert.deepEqual(JSON.parse(await page.evaluate(()=>navigator.clipboard.readText())), {shelf:'A4'})
}

try {
  for (const width of [1360,390]) {
    const ctx = await browser.newContext({ viewport:{width,height:width === 390 ? 844 : 920}, reducedMotion:'reduce' })
    await ctx.grantPermissions(['clipboard-read','clipboard-write'], {origin:base.origin})
    const page = await ctx.newPage()
    page.setDefaultTimeout(7000)
    page.on('pageerror', e => errors.push(e.message))
    const manifest = await (await page.request.get(new URL('free/sources.json',base).href)).json()
    for (const [slug,check] of [['starter-prompts',prompts],['markdown',markdown],['chat-thread',thread],['tool-call-card',tools]]) {
      await page.goto(new URL('#free-'+slug,base).href)
      const stage = page.locator('.registry-stage')
      await stage.waitFor()
      await check(page, stage, manifest)
      if (slug !== 'starter-prompts') await verifySource(page, slug, manifest)
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true, 'page overflow: '+slug)
      console.log(width, slug, 'interaction and source delivery verified')
    }
    await ctx.close()
  }
  assert.deepEqual(errors, [])
} finally { await browser.close() }
