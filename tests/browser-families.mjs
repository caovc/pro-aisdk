import { spawn } from 'node:child_process'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const extended = process.env.FAMILY_SCOPE === 'all'
const suites = [
  ['Artifact editing and downloads', 'src/artifact-patterns/artifacts.browser.mjs'],
  ['Approval decisions and recovery', 'src/approval-workflows/approval-workflows.browser.mjs'],
  ['Writing revisions and mobile selections', 'src/writing/writing.browser.mjs'],
  ['SDK tools, citations and prompt editing', 'src/chat-patterns/browser-check.mjs'],
  ['Agent and utility workflows', 'src/agent-utilities/browser-check.mjs', ...(extended ? [] : ['ai-pdf-ingest', 'xlsx-csv-export', 'local-image-ingest', 'local-image-search'])],
  ...(extended ? [
    ['Shared ReUI inside every demo', 'scripts/check-composition.mjs'],
    ['Answer surfaces', 'src/components/answers.browser.mjs'],
    ['Conversation and operations composition', 'src/components/components.browser.mjs'],
    ['Isolated workspace accounts and recovery', 'src/templates/server-account.browser.mjs'],
    ['First-release conversational Blocks', 'src/blocks/browser-check.mjs'],
    ['Early decision engines', 'src/decisions/decisions.browser.mjs'],
    ['Workflow diagram playback', 'src/free-blocks/previews/workflows.browser.mjs'],
    ['Early data artifacts', 'src/artifacts/browser-check.mjs'],
    ['Model media HTTP operations', 'src/free-blocks/previews/media-service.browser.mjs'],
    ['Waveform playback and transcription', 'src/free-blocks/previews/audio.browser.mjs'],
    ['Application templates', 'src/templates/browser-check.mjs'],
    ['Workspace administration', 'src/admin-patterns/browser-check.mjs'],
    ['Workspace screens and settings', 'src/workspace-patterns/browser-check.mjs'],
    ['Workflow connections and execution', 'src/agent-workspace/flow-diagram.browser.mjs'],
    ['Agent setup, evaluation and deployment', 'src/agent-workspace/browser-check.mjs'],
    ['Applied agent examples', 'src/applied-patterns/applied.browser.mjs'],
    ['Display and marketing components', 'src/display-patterns/browser-check.mjs'],
    ['Image generation and editing', 'src/media-patterns/browser-check.mjs'],
  ] : []),
]

const base = process.env.SMOKE_BASE_PATH ?? '/'
const server = process.env.SMOKE_SITE_URL ? null : await preview({ base, preview: { host: '127.0.0.1', port: 0 } })
try {
  const site = process.env.SMOKE_SITE_URL || server.resolvedUrls.local[0]
  const env = {
    ...process.env,
    CHROMIUM_PATH: process.env.CHROMIUM_PATH || chromium.executablePath(),
    SMOKE_SITE_URL: site,
  }

  for (const [name, script, ...routeIds] of suites) {
    console.log(`Running ${name} against ${site}`)
    await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [script, site, ...routeIds], {
        env, stdio: 'inherit', timeout: extended ? 240_000 : 90_000,
      })
      child.once('error', error => reject(new Error(`${name} could not start`, { cause: error })))
      child.once('close', (code, signal) => {
        if (code === 0) resolve()
        else reject(new Error(`${name} failed (${signal || 'exit ' + code})`))
      })
    })
  }
} finally {
  await server?.close()
}
