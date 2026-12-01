import assert from 'node:assert/strict'

export async function verifyLicensed(page, base) {
  const stage = page.locator('.registry-stage')
  await page.goto(new URL('#free-starter-prompts', base).href)
  await stage.getByRole('button', { name: 'Offline' }).click()
  assert.equal(await stage.getByRole('button', { name: /Find the delivery record/ }).count(), 0)
  await page.getByRole('combobox', { name: 'Layout' }).selectOption('horizontal')
  await stage.getByRole('button', { name: /Summarize the last proof review/ }).click()
  await stage.locator('output').getByText('Summarize the last proof review.').waitFor()
  await stage.getByRole('button', { name: 'New session' }).click()
  await stage.getByText('No suggestions for this session yet.').waitFor()

  await page.goto(new URL('#free-markdown', base).href)
  await stage.getByRole('button', { name: 'Replay writing' }).click()
  await stage.getByRole('button', { name: 'Finish now' }).click()
  await stage.getByRole('cell', { name: 'Paper samples', exact: true }).waitFor()
  assert.match(await stage.locator('pre').innerText(), /"proofs": 12/)

  await page.goto(new URL('#free-chat-thread', base).href)
  const question = 'Is there paper for another test?'
  await stage.getByRole('textbox', { name: 'Ask about the shipment' }).fill(question)
  await stage.getByRole('button', { name: 'Send' }).click()
  await stage.getByText(question, {exact:true}).waitFor()
  await stage.getByText(/Two spare samples are reserved/).waitFor()

  await page.goto(new URL('#free-tool-call-card', base).href)
  await stage.getByRole('button', { name: 'Review', exact: true }).click()
  await stage.getByRole('button', { name: /approve|allow/i }).last().click()
  await stage.getByText('Finished', {exact:true}).first().waitFor({state:'attached'})
  await page.getByText('Licensed source files', {exact:true}).click()
  await page.getByText('Read tool-call-card.tsx', {exact:true}).waitFor()
}
