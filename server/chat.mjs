import { createServer } from 'node:http'
import { configuredJev, runJev } from './jev.mjs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { recordingDiagnostics } from './recording-diagnostics.mjs'
import { configuredEmbedding, sendEmbeddings } from './passage-embeddings.mjs'
import { sendBasics } from './basics.mjs'
import { mediaHandler } from './media.mjs'
import { streamText } from 'ai'
import { sendLifecycle } from './tool-lifecycle.mjs'
import { createWebTools } from './web-tools.mjs'
import { executeControl } from './agent-controls.mjs'

const maxBytes = 32768
const localHost = /^127\.0\.0\.1$|^localhost$|^\[::1\]$/

function reject(res, status, text) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(text)
}

function textMessages(body) {
  if (!Array.isArray(body?.messages) || !body.messages.length || body.messages.length > 24) return
  const result = []
  for (const message of body.messages) {
    if (!message || !['user', 'assistant'].includes(message.role) || typeof message.text !== 'string'
      || !message.text.trim() || message.text.length > 4000) return
    result.push({ role: message.role, content: message.text })
  }
  if (result.at(-1).role === 'user') return result
}

export function createChatServer(model, inferMedia, basicsModels = {default:model}, webOptions, jevModel = configuredJev(), embedding = configuredEmbedding()) {
  const handleMedia = mediaHandler(inferMedia)
  const runWebTool = createWebTools(webOptions)
  const diagnose = recordingDiagnostics()
  let active = 0
  return createServer(async (req, res) => {
    if (req.url?.startsWith('/api/media/')) return handleMedia(req, res)
    const jev = req.url === '/api/chat/jev'
    const webTool = req.url === '/api/chat/web-tools'
    const control = req.url?.match(/^\/api\/chat\/controls\/([a-z]+)$/)?.[1]
    const embeddings = req.url === '/api/chat/embeddings'
    const basics = req.url === '/api/chat/basics'
    const lifecycle = req.url === '/api/chat/tool-lifecycle'
    const diagnostics = req.url === '/api/chat/diagnostics'
    if (req.url !== '/api/chat' && !diagnostics && !control && !lifecycle && !basics && !webTool && !jev && !embeddings) return reject(res, 404, 'Unknown route.')
    if (!diagnostics && req.method !== 'POST') return reject(res, 405, 'POST a chat request.')
    try {
      if (!localHost.test(new URL('http://' + req.headers.host).hostname) ||
        (req.headers.origin && !localHost.test(new URL(req.headers.origin).hostname))) {
        return reject(res, 403, 'Use the local development server.')
      }
    } catch { return reject(res, 403, 'Invalid request origin.') }
    if (diagnostics) return diagnose(req, res)
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') return reject(res, 415, 'Expected JSON.')
    if (!model && !control && !lifecycle && !basics && !webTool && !jev && !embeddings) return reject(res, 503, 'Configure AI_GATEWAY_API_KEY and restart the local API.')
    if (active >= 2) return reject(res, 429, 'Two replies are running. Try again shortly.')
    active++
    const abort = new AbortController()
    const timer = setTimeout(() => abort.abort(), 60_000)
    res.once('close', () => abort.abort())
    try {
      let length = 0
      const chunks = []
      for await (const chunk of req) {
        length += chunk.length
        if (length > maxBytes) return reject(res, 413, 'Request exceeds 32 KiB.')
        chunks.push(chunk)
      }
      let body
      try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')) }
      catch { return reject(res, 400, 'Could not parse the JSON request.') }
      if (embeddings) return await sendEmbeddings(body,embedding,res,abort.signal)
      if (basics) return await sendBasics(body,basicsModels,res,abort.signal)
      if (lifecycle) return await sendLifecycle(body,res,abort.signal)
      if (control || webTool || jev) {
        try {
          let result
          if (jev) result = await runJev(body, jevModel, abort.signal)
          else if (webTool) result = await runWebTool(body, abort.signal)
          else result = await executeControl(control, body, model, abort.signal)
          if (res.destroyed) return
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
          return res.end(JSON.stringify(jev ? result : {result}))
        } catch (issue) { if (!res.destroyed) return reject(res, issue.status || 502, issue.message) }
        return
      }
      const messages = textMessages(body)
      if (!messages) return reject(res, 400, 'Send 1–24 nonempty text messages, each under 4,001 characters, ending in a user message.')
      const result = streamText({
        model, messages, abortSignal: abort.signal, maxOutputTokens: 600, maxRetries: 0,
        onError() { /* Provider diagnostics can include private request data. */ },
      })
      const response = result.toUIMessageStreamResponse({
        onError: () => 'The provider could not complete this reply. Check the server credential and model.',
      })
      res.writeHead(response.status, Object.fromEntries(response.headers))
      await pipeline(Readable.fromWeb(response.body), res)
    } catch {
      if (!res.headersSent && !res.destroyed) reject(res, 502, 'Unable to stream the reply.')
      else res.destroy()
    } finally {
      clearTimeout(timer)
      active--
    }
  })
}
