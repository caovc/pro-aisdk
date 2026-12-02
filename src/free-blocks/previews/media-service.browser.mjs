import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { mediaHandler } from '../../../server/media.mjs'

const recording = await readFile(new URL('./audio-fixtures/cedar-s0.mp3',import.meta.url))
const image = await readFile(new URL('../../../public/previews/free-basics-generate-image-openai.webp',import.meta.url))
const requests = []
const api = createServer(mediaHandler(async input => {
  requests.push(input)
  if (input.text === 'Fail this request') throw Error('Test provider refused the prompt')
  if (input.kind === 'transcribe') {
    assert.deepEqual(input.audio, recording)
    return { transcript: 'The print studio is open.', language: 'en' }
  }
  return input.kind === 'image' ? { mediaType: 'image/webp', uint8Array: image } : { mediaType: 'audio/mpeg', uint8Array: recording }
}))
api.listen(0, '127.0.0.1')
await once(api, 'listening')
const server = process.env.SMOKE_SITE_URL ? null : await preview({base:process.env.SMOKE_BASE_PATH || '/',preview:{host:'127.0.0.1',port:0}})
const site = process.env.SMOKE_SITE_URL ?? server.resolvedUrls.local[0]
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
try {
  const page = await browser.newPage({viewport:{width:390,height:844}})
  await page.route('**/api/media/**', async route => {
    const request = route.request()
    const url = new URL(request.url())
    url.port = String(api.address().port)
    const result = await page.request.fetch(url.href,{method:'POST',headers:{'Content-Type':request.headers()['content-type']},data:request.postDataBuffer()})
    await route.fulfill({response:result})
  })
  for (const [operation, providers] of [['generate-image',['openai','google','grok','fal']],['generate-speech',['openai','elevenlabs']],['transcribe',['openai','elevenlabs']]]) {
    for (const provider of providers) {
      const id = 'free-basics-' + operation + '-' + provider
      await page.goto(new URL('#' + id, site).href)
      await page.locator('aside.index a[aria-current="page"][href="#' + id + '"]').waitFor({state:'attached'})
      const panel = page.locator('.fw-media-provider').filter({hasText:'through AI Gateway'})
      await panel.locator('summary').click()
      if (operation === 'transcribe') await panel.locator('input[type=file]').setInputFiles({name:'studio.mp3',mimeType:'audio/mpeg',buffer:recording})
      else await panel.locator('textarea').fill('A riverside studio')
      await panel.getByRole('button',{name:/^Send to /}).click()
      await panel.getByText('Provider response received.',{exact:true}).waitFor()
      assert.equal(requests.at(-1).provider, provider)
      if (operation === 'transcribe') await panel.getByText('The print studio is open.',{exact:true}).waitFor()
      else {
        const file = await Promise.all([page.waitForEvent('download'),panel.getByRole('link',{name:'Download result'}).click()]).then(([d])=>d)
        assert.deepEqual(await readFile(await file.path()),operation === 'generate-image' ? image : recording)
      }
      if (operation === 'generate-image' && provider === 'openai') {
        await panel.locator('textarea').fill('Fail this request')
        await panel.getByRole('button',{name:/^Send to /}).click()
        await panel.getByText(/The provider could not process this request/).waitFor()
        assert.equal(await panel.getByRole('link',{name:'Download result'}).count(),0)
      }
    }
  }
  console.log('Eight media demos exercised through HTTP with a controlled inference provider.')
} finally {
  await browser.close()
  await server?.close()
  await new Promise(resolve=>{api.close(resolve);api.closeAllConnections()})
}
