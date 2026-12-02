import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import test from 'node:test'
import { mediaHandler } from './media.mjs'

async function serve(t, infer) {
  const server = createServer(mediaHandler(infer))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections() }))
  return 'http://127.0.0.1:' + server.address().port + '/api/media/'
}
const post = (url, body, headers) => fetch(url, { method: 'POST', body, headers })
const json = { 'Content-Type': 'application/json' }

test('the four image and two speech routes bind the model on the server and return binary bytes', async t => {
  const calls = []
  const url = await serve(t, async input => {
    calls.push(input)
    return { mediaType: input.kind === 'image' ? 'image/png' : 'audio/mpeg', uint8Array: Uint8Array.of(1, 4, 7) }
  })
  for (const route of ['image/google', 'image/openai', 'image/fal', 'image/grok', 'speech/openai', 'speech/elevenlabs']) {
    const response = await post(url + route, JSON.stringify({ text: '  山上的工作室  ', model: 'unlisted' }), json)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), Uint8Array.of(1, 4, 7))
    assert.equal(calls.at(-1).text, '山上的工作室')
    assert.notEqual(calls.at(-1).model, 'unlisted')
  }
})
test('transcription forwards the original bytes and returns recognized language and text', async t => {
  const input = Uint8Array.of(73, 68, 51, 2)
  const url = await serve(t, async ({audio, kind}) => {
    assert.deepEqual([...audio], [...input])
    assert.equal(kind, 'transcribe')
    return {transcript: 'Meet by the gate.', language: 'en', duration: 1.6}
  })
  for (const provider of ['openai', 'elevenlabs']) {
    const result = await post(url + 'transcribe/' + provider, input, {'Content-Type':'audio/mpeg'})
    assert.deepEqual(await result.json(), {text: 'Meet by the gate.', language: 'en', duration: 1.6})
  }
})
test('unconfigured server, unsupported formats, origins, limits and provider errors are actionable', async t => {
  const empty = await serve(t)
  assert.equal((await post(empty + 'speech/openai', '{}', json)).status, 503)
  const url = await serve(t, () => { throw Error('upstream private detail') })
  for (const [path, body, headers, code] of [
    ['image/openai', '{"text":""}', json, 400],
    ['image/other', '{}', json, 404],
    ['image/fal', '{}', {...json, Origin:'https://foreign.example'}, 403],
    ['transcribe/openai', 'https://example.com/file.mp3', json, 415],
    ['transcribe/openai', '', {'Content-Type':'audio/wav'}, 400],
    ['speech/openai', 'a'.repeat(32769), json, 413],
  ]) assert.equal((await post(url+path, body, headers)).status, code)
  const error = await post(url+'image/google', '{"text":"a river"}', json)
  assert.equal(error.status, 502)
  assert.doesNotMatch(await error.text(), /private detail/)
})
test('the third concurrent request is rejected and completed requests return capacity', async t => {
  const requests = []
  const url = await serve(t, () => new Promise(resolve => requests.push(resolve)))
  const send = () => post(url+'speech/openai','{"text":"hello"}',json)
  const first = send(), second = send()
  while(requests.length < 2) await new Promise(resolve=>setTimeout(resolve,5))
  assert.equal((await send()).status,429)
  const result = {mediaType:'audio/mpeg',uint8Array:Uint8Array.of(1,2)}
  requests.forEach(resolve=>resolve(result))
  assert.deepEqual(await Promise.all([first,second].map(async response=>(await response).status)),[200,200])
})
