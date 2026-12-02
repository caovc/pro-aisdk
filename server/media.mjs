import {
  APICallError, experimental_generateSpeech as generateSpeech,
  experimental_transcribe as transcribe, generateImage, generateText,
} from 'ai'

const models = {
  image: { openai: 'openai/gpt-image-2.5-sunburst', fal: 'bfl/flux-2-klein-4b', grok: 'xai/grok-imagine-image', google: 'google/gemini-3.1-flash-lite-image' },
  speech: { openai: 'openai/tts-1', elevenlabs: 'elevenlabs/eleven-multilingual-v2' },
  transcribe: { openai: 'openai/whisper-1', elevenlabs: 'elevenlabs/scribe-v2' },
}
const maxRecording = 8 * 1024 * 1024
const localHosts = new Set(['127.0.0.1', 'localhost', '[::1]'])
const audioTypes = new Set(['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/webm', 'audio/mp4', 'audio/flac', 'audio/x-m4a'])

function message(res, status, text) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(text)
}

function isLocal(req) {
  try {
    return localHosts.has(new URL('http://' + req.headers.host).hostname) &&
      (!req.headers.origin || localHosts.has(new URL(req.headers.origin).hostname))
  } catch { return false }
}

export function gatewayMedia(gateway) {
  if (!gateway) return
  return async ({ kind, provider, model, text, audio, signal }) => {
    const options = { abortSignal: signal, maxRetries: 0 }
    if (kind === 'transcribe') {
      const result = await transcribe({ ...options, model: gateway.transcriptionModel(model), audio })
      return { transcript: result.text, language: result.language, duration: result.durationInSeconds }
    }
    if (kind === 'speech') {
      const voice = provider === 'openai' ? 'alloy' : '21m00Tcm4TlvDq8ikWAM'
      const { audio: file } = await generateSpeech({ ...options, model: gateway.speechModel(model), text, voice })
      return file
    }
    if (provider === 'google') {
      const { files } = await generateText({ ...options, model: gateway(model), prompt: text,
        providerOptions: { google: { responseModalities: ['TEXT', 'IMAGE'] } } })
      const image = files.find(file => file.mediaType.startsWith('image/'))
      if (!image) throw new Error('No image in reply')
      return image
    }
    const { image } = await generateImage({ ...options, model: gateway.imageModel(model), prompt: text, n: 1 })
    return image
  }
}

export function mediaHandler(infer) {
  let active = 0
  return async (req, res) => {
    const route = /^\/api\/media\/(image|speech|transcribe)\/([a-z]+)$/.exec(req.url)
    if (!route || !Object.hasOwn(models[route[1]], route[2])) return message(res, 404, 'Unknown media model.')
    if (!isLocal(req)) return message(res, 403, 'Open the local development site to use its media service.')
    if (req.method !== 'POST') return message(res, 405, 'Use POST.')
    const [, kind, provider] = route
    const upload = kind === 'transcribe'
    const type = req.headers['content-type']?.split(';')[0].toLowerCase()
    if (upload ? !audioTypes.has(type) : type !== 'application/json') return message(res, 415, upload ? 'Choose a supported audio recording.' : 'Expected a JSON prompt.')
    if (!infer) return message(res, 503, 'Set AI_GATEWAY_API_KEY on your local server and restart npm run dev:api.')
    if (active >= 2) return message(res, 429, 'Two media requests are running. Try again shortly.')
    active++
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 120_000)
    res.once('close', () => controller.abort())
    try {
      let length = 0
      const chunks = []
      for await (const chunk of req) {
        length += chunk.length
        if (length > (upload ? maxRecording : 32768)) return message(res, 413, 'The submitted file or prompt is too large.')
        chunks.push(chunk)
      }
      const body = Buffer.concat(chunks)
      let text
      if (upload) {
        if (!length) return message(res, 400, 'Choose an audio file with content.')
      } else {
        try { text = JSON.parse(body.toString('utf8'))?.text } catch { return message(res, 400, 'Invalid JSON.') }
        if (typeof text !== 'string' || !text.trim() || text.length > 4000) return message(res, 400, 'Enter a prompt of 1–4,000 characters.')
      }
      const result = await infer({ kind, provider, model: models[kind][provider], audio: upload ? body : undefined, text: text?.trim(), signal: controller.signal })
      if (res.destroyed) return
      if (upload) {
        if (typeof result.transcript !== 'string') throw new Error('Missing transcript')
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        res.end(JSON.stringify({ text: result.transcript, language: result.language, duration: result.duration }))
      } else {
        if (!(result.uint8Array instanceof Uint8Array) || !result.uint8Array.length ||
          !(kind === 'image' ? /^image\/(png|jpeg|webp)$/ : /^audio\/(mpeg|mp3|wav|ogg|mp4|flac|x-wav)$/).test(result.mediaType)) throw new Error('Invalid media result')
        res.writeHead(200, { 'Content-Type': result.mediaType, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
        res.end(result.uint8Array)
      }
    } catch (error) {
      if (res.destroyed) return
      if (controller.signal.aborted) return message(res, 504, 'The media request timed out. Try again.')
      if (APICallError.isInstance(error) && error.statusCode === 429) return message(res, 429, 'The provider rate limit was reached. Try again later.')
      message(res, 502, 'The provider could not process this request. Check the server model and credential.')
    } finally {
      clearTimeout(timer)
      active--
    }
  }
}
