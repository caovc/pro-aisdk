import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const items = JSON.parse(await readFile(new URL('../src/free-blocks/items.json', import.meta.url), 'utf8'))

export async function verifyRegistryBlocks(page, base) {
  const canvas = page.locator('.free-block-canvas')
  const open = async slug => {
    await page.goto(new URL('#free-' + slug, base).href)
    await canvas.locator(':scope > :not(.free-block-loading)').first().waitFor()
    await canvas.locator('[data-preview-loading]').waitFor({state:'hidden'})
  }
  for (const {slug} of items) {
    await open(slug)
    assert.ok((await canvas.innerText()).trim().length > 10, slug + ' has a live example')
    assert.ok(await canvas.locator('button,input,select,textarea,a,summary,audio').count() > 0, slug + ' has preview controls')
    const link = await page.getByRole('link', {name:'Download registry JSON'}).getAttribute('href')
    assert.equal(new URL(link).pathname, new URL('free-blocks/' + slug + '.json',base).pathname)
  }

  await open('basics-tool-search-exa')
  await canvas.getByRole('searchbox').fill('quartzaxolotl')
  await canvas.getByRole('button',{name:'Search',exact:true}).click()
  await canvas.getByText('0 sources for', {exact:false}).waitFor()
  await canvas.getByRole('searchbox').fill('binding')
  await canvas.getByRole('button',{name:'Search',exact:true}).click()
  assert.ok(await canvas.getByRole('link',{name:/Binding workshop/}).count())
  await open('basics-tool-search-firecrawl')
  await canvas.getByRole('combobox',{name:'Source',exact:true}).selectOption('delivery.html')
  await canvas.getByText('Read extracts').click()
  await canvas.getByText('Materials received',{exact:true}).waitFor()

  for (const suffix of ['cheerio','jina','markdown-new']) {
    await open('basics-tool-scrape-' + suffix)
    await canvas.getByRole('combobox',{name:'Source document'}).selectOption('binding.html')
    await canvas.getByRole('heading',{name:'Binding workshop'}).waitFor()
    await canvas.getByText('Extract from your own HTML').click()
    await canvas.getByLabel('HTML source').fill('<article><h1>Handmade proofs</h1><p>Sample report</p><h2>Counts</h2><ul><li>Five copies</li></ul><a href="edition.html">Read note</a></article>')
    await canvas.getByRole('button',{name:'Extract',exact:true}).click()
    await canvas.getByRole('heading',{name:'Handmade proofs'}).waitFor()
    if (suffix === 'cheerio') await canvas.getByRole('heading',{name:'Links found · 1'}).waitFor()
    if (suffix === 'jina') await canvas.getByText('Five copies',{exact:true}).waitFor()
    if (suffix === 'markdown-new') {
      await canvas.getByRole('button',{name:'View Markdown'}).click()
      assert.match(await canvas.locator('pre').innerText(), /## Counts[\s\S]+- Five copies/)
    }
    await canvas.getByRole('button',{name:'Restore sample'}).click()
    await canvas.getByRole('heading',{name:'Binding workshop'}).waitFor()
  }
}
