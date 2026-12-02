// Run against the built 3179609 gallery and the current build, in that order.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const [baseline, current] = process.argv.slice(2)
if (!baseline || !current) throw new Error('Pass the baseline gallery URL and the current gallery URL.')
const root = resolve(import.meta.dirname, '..')
const handoff = await readFile(resolve(root, 'docs/EARLY-BLOCKS.md'), 'utf8')
const records = JSON.parse(await readFile(resolve(root, 'docs/visual-review.json'), 'utf8')).entries
const routeIds = [
  ...handoff.matchAll(/^\| \[[^\]]+\]\(https:\/\/caovc\.github\.io\/pro-aisdk\/#([a-z0-9-]+)\)/gm),
].map((match) => match[1])
assert.equal(routeIds.length, 51)
assert.equal(new Set(routeIds).size, 51)
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const sample = [
  'sdk-stream',
  'gateway-chat',
  'retrieval-notebook',
  'chunk-inspector',
  'confidence-router',
  'free-basics-transcribe-openai',
]
const report = []
async function capture(page, site, row) {
  await page.goto(new URL('#' + row.localId, site).href)
  await page
    .locator('aside.index a[aria-current="page"][href="#' + row.localId + '"]')
    .waitFor({ state: 'attached' })
  const stage = page.locator('main .preview:visible')
  await stage.locator(':scope > *').first().waitFor()
  if (site === current && row.implementationDirectory === 'src/free-blocks') {
    await stage.locator('.free-block-canvas > :not(.free-block-loading)').first().waitFor()
    await stage.locator('[data-preview-loading]').waitFor({ state: 'hidden' })
  }
  await page.evaluate(() => document.fonts.ready)
  // Cap the documentation canvas at one screen while preserving its width and demo styling.
  await stage.evaluate((node) => {
    node.style.maxHeight = '710px'
    node.style.overflow = 'hidden'
  })
  const jpeg = await stage.screenshot({ type: 'jpeg', quality: 88, animations: 'disabled' })
  return 'data:image/jpeg;base64,' + jpeg.toString('base64')
}
try {
  const pages = await Promise.all(
    [baseline, current].map(() =>
      browser.newPage({
        viewport: { width: 1280, height: 880 },
        deviceScaleFactor: 1,
        reducedMotion: 'reduce',
        colorScheme: 'light',
      }),
    ),
  )
  for (const id of routeIds) {
    const row = records.find((item) => item.localId === id)
    assert.ok(row, 'Missing review for #' + id)
    const images = await Promise.all(pages.map((page, i) => capture(page, i ? current : baseline, row)))
    report.push({
      id,
      title: row.title,
      reference: row.publicReferences.find((ref) => ref.relation === 'primary')?.detail,
      images,
    })
  }

  const proof = await browser.newPage()
  await proof.setContent(`<meta charset="utf-8"><title>Fieldwork — First 51 Blocks</title>
<style>@page{size:960pt 560pt;margin:0}*{box-sizing:border-box}body{margin:0;color:#232429;font:14pt Arial,sans-serif}
article{break-after:page;padding:30pt;width:960pt;height:560pt}article:last-child{break-after:auto}header,footer,main{display:flex;justify-content:space-between;gap:18pt}
header{font-size:11pt;color:#616168}h1{font-size:24pt;margin:25pt 0 5pt}code,small{font-size:11pt;color:#616168}
main{margin:20pt 0}figure{margin:0;flex:1;min-width:0}figcaption{font-weight:bold;margin:0 0 6pt}img{width:100%;height:286pt;object-fit:contain;background:#f7f7f8;border:1pt solid #e5e5e7;border-radius:5pt}
footer{align-items:center;font-size:10pt}a{color:#394b9c}</style>`)
  await proof.evaluate((rows) => {
    function element(tag, text) {
      const node = document.createElement(tag)
      if (text) node.textContent = text
      return node
    }
    function link(text, href) {
      const a = element('a', text)
      a.href = href
      return a
    }
    for (const [i, row] of rows.entries()) {
      const article = element('article'),
        header = element('header'),
        main = element('main'),
        footer = element('footer')
      header.append(
        element('b', 'Fieldwork / AI SDK'),
        element('span', 'Block ' + (i + 1) + ' of ' + rows.length),
      )
      for (const [j, source] of row.images.entries()) {
        const figure = element('figure'),
          image = element('img')
        image.src = source
        figure.append(element('figcaption', j ? 'Current gallery' : 'Earlier gallery · 3179609'), image)
        main.append(figure)
      }
      footer.append(link('Open interactive example', 'https://caovc.github.io/pro-aisdk/#' + row.id))
      if (row.reference) footer.append(link('Open public reference', row.reference))
      else footer.append(element('small', 'Independent example without a direct public reference'))
      footer.append(
        link(
          'Checks and remaining work',
          'https://github.com/caovc/pro-aisdk/blob/main/docs/EARLY-BLOCKS.md',
        ),
      )
      article.append(header, element('h1', row.title), element('code', '#' + row.id), main, footer)
      document.body.append(article)
    }
    return Promise.all([...document.images].map((image) => image.decode()))
  }, report)
  const pdf = await proof.pdf({
    preferCSSPageSize: true,
    printBackground: true,
    tagged: true,
    outline: true,
  })
  const sheet = await proof.evaluate(
    async (rows) => {
      const canvas = document.createElement('canvas')
      canvas.width = 1160
      canvas.height = 80 + rows.length * 375
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#f5f5f6'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.font = 'bold 23px Arial'
      ctx.fillStyle = '#242429'
      ctx.fillText('Earlier gallery / 3179609', 25, 43)
      ctx.fillText('Current gallery', 600, 43)
      for (const [i, row] of rows.entries()) {
        const y = 80 + i * 375
        ctx.fillStyle = '#242429'
        ctx.font = '19px Arial'
        ctx.fillText(row.title, 25, y + 20)
        for (const [j, source] of row.images.entries()) {
          const image = new Image()
          image.src = source
          await image.decode()
          const factor = Math.min(548 / image.width, 320 / image.height)
          const w = image.width * factor,
            h = image.height * factor,
            x = j * 580 + 16
          ctx.fillStyle = 'white'
          ctx.fillRect(x, y + 34, 550, 325)
          ctx.drawImage(image, x + (550 - w) / 2, y + 34 + (325 - h) / 2, w, h)
        }
      }
      return canvas.toDataURL('image/webp', 0.89).split(',')[1]
    },
    sample.map((id) => report.find((row) => row.id === id)),
  )
  await mkdir(resolve(root, 'public/qa'), { recursive: true })
  await writeFile(resolve(root, 'public/qa/early-blocks.pdf'), pdf)
  await writeFile(resolve(root, 'docs/qa/early-blocks-before-after.webp'), Buffer.from(sheet, 'base64'))
  console.log('Refreshed the 51-page comparison and six-example contact sheet.')
} finally {
  await browser.close()
}
