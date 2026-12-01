import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

export async function verifyRecordings(page, url) {
  const panel = page.locator('main .preview')
  const open = id => page.goto(new URL('#' + id, url).href)
  await open('run-receipt')
  await panel.getByRole('combobox', {name:'Run'}).selectOption('FW-217')
  const downloaded = page.waitForEvent('download')
  await panel.getByRole('button', {name:'Export receipt'}).click()
  const file = await downloaded
  assert.equal(file.suggestedFilename(), 'FW-217-receipt.json')
  const { receipt } = JSON.parse(await readFile(await file.path(), 'utf8'))
  assert.equal(receipt.tokens, 3382)

  await open('trace-viewer')
  await panel.getByText('Rank results · Failed', {exact:true}).waitFor()
  await panel.getByRole('button', {name:/Extract topics/}).click()
  await panel.getByText('Extract topics · Completed', {exact:true}).waitFor()

  await open('run-log')
  await panel.getByRole('combobox', {name:'Run status', exact:true}).selectOption('Failed')
  await panel.getByText('1 matching run', {exact:true}).waitFor()
  await panel.getByRole('searchbox').fill('No such run')
  await panel.getByText('0 matching runs', {exact:true}).waitFor()

  await open('request-log')
  await panel.getByRole('checkbox', {name:'Errors only'}).check()
  await panel.getByRole('combobox').selectOption('Linden')
  await panel.getByText('1 matching request', {exact:true}).waitFor()
  await panel.getByText('HTTP 429', {exact:true}).click()
  await panel.getByText(/Provider concurrency limit reached/).waitFor()

  await open('rate-limit-status')
  await panel.getByRole('spinbutton').fill('2000')
  const send = panel.getByRole('button',{name:'Send sample request'})
  await send.click()
  await panel.getByText('Request accepted.',{exact:true}).waitFor()
  await send.click()
  await panel.getByText('Request rejected by the current quota.',{exact:true}).waitFor()
  await panel.getByRole('button',{name:'Advance 30 seconds'}).click()
  await panel.getByRole('button',{name:'Advance 30 seconds'}).click()
  await send.click()
  await panel.getByText('Request accepted.',{exact:true}).waitFor()
}
