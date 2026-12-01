import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { createChatServer } from './chat.mjs'

async function run(t, model) {
  const server = createChatServer(model)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections() }))
  return 'http://127.0.0.1:' + server.address().port + '/api/chat'
}

function post(url, body, headers = {}) {
  return fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
}

const message = { messages: [{ role: 'user', text: 'List three stones.' }] }
const model = {
  specificationVersion: 'v3', supportedUrls: {}, provider: 'test.local', modelId: 'fixture',
  async doStream({prompt}) {
    assert.equal(prompt.at(-1).content[0].text, message.messages[0].text)
    return {stream: new ReadableStream({start(controller) {
      for (const chunk of [
        {type:'stream-start',warnings:[]}, {type:'text-start',id:'0'},
        {type:'text-delta',id:'0',delta:'Slate, chalk and marble.'}, {type:'text-end',id:'0'},
        {type:'finish',finishReason:{unified:'stop',raw:'stop'},usage:{
          inputTokens:{total:4,noCache:4,cacheRead:0,cacheWrite:0},
          outputTokens:{total:6,text:6,reasoning:0},
        }},
      ]) controller.enqueue(chunk)
      controller.close()
    }})}
  },
}

test('a model stream is returned as a complete AI SDK UI message event stream', async t => {
  const url = await run(t, model)
  const response = await post(url, message)
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type'), /text\/event-stream/)
  const text = await response.text()
  assert.match(text, /"type":"text-delta","id":"0","delta":"Slate, chalk and marble\."/)
  assert.match(text, /\[DONE\]/)
})

test('missing gateway configuration returns an actionable response', async t => {
  const response = await post(await run(t), message)
  assert.equal(response.status, 503)
  assert.match(await response.text(), /AI_GATEWAY_API_KEY/)
})

test('invalid messages, origins, methods and oversized payloads are rejected', async t => {
  const url = await run(t, model)
  for (const item of [{role:'system',text:'hi'},{role:'user',text:''},{role:'user',text:'x'.repeat(4001)}]) {
    assert.equal((await post(url, {messages:[item]})).status, 400)
  }
  assert.equal((await post(url, message, {Origin:'https://other.example'})).status, 403)
  assert.equal((await post(url, message, {'Content-Type':'text/plain'})).status, 415)
  assert.equal((await fetch(url)).status, 405)
  assert.equal((await post(url, {text:'x'.repeat(35000)})).status, 413)
})

test('provider errors yield a sanitized SDK error event', async t => {
  const url = await run(t, {...model, doStream: async () => { throw new Error('test-private-value') }})
  const response = await post(url, message)
  const text = await response.text()
  assert.match(text, /The provider could not complete this reply/)
  assert.doesNotMatch(text, /test-private-value/)
})
