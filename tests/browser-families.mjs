import { spawn } from 'node:child_process'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const extended = process.env.FAMILY_SCOPE === 'all'
const suites = [
  ['Shared ReUI inside every demo', 'scripts/check-composition.mjs'],
  ['Artifact editing and downloads', 'src/artifact-patterns/artifacts.browser.mjs'],
  ['Approval decisions and recovery', 'src/approval-workflows/approval-workflows.browser.mjs'],
  ['Writing revisions and mobile selections', 'src/writing/writing.browser.mjs'],
  ['SDK tools, citations and prompt editing', 'src/chat-patterns/browser-check.mjs'],
  ['Agent and utility workflows', 'src/agent-utilities/browser-check.mjs', ...(extended ? [] : ['ai-pdf-ingest', 'xlsx-csv-export', 'local-image-ingest', 'local-image-search'])],
  ...(extended ? [
    ['Download native workbook and Markdown exports', 'src/agent-utilities/exports.browser.mjs'],
    ['Jev decision thresholds and registry packages', 'src/free-blocks/jev/jev.browser.mjs'],
    ['Public web search and source extraction', 'src/free-blocks/previews/web-service.browser.mjs'],
    ['Basics generation and streamed structured outputs', 'src/free-blocks/previews/basics.browser.mjs'],
    ['Free chat controls, attachments and source delivery', 'src/free-blocks/previews/chat.browser.mjs'],
    ['Licensed component behavior and source packages', 'src/free/licensed.browser.mjs'],
    ['Notification delivery and quiet hours', 'src/observability/notifications.browser.mjs'],
    ['Receipt-based batch estimates and credit reservations', 'src/observability/estimate.browser.mjs'],
    ['Metered usage, invoice reconciliation and checkout estimates', 'src/billing-ui/billing.browser.mjs'],
    ['Subscription renewals and resource limits', 'src/subscriptions/subscriptions.browser.mjs'],
    ['Quality history, datasets and alerts', 'src/observability/quality.browser.mjs'],
    ['Evaluation datasets, judges, and paired runs', 'src/evaluation/browser-check.mjs'],
    ['File imports and derived columns', 'src/imports/browser-check.mjs'],
    ['Tool lifecycle callbacks over HTTP', 'src/tool-lifecycle/browser-check.mjs'],
    ['SDK agent controls over HTTP', 'src/agent-controls/browser-check.mjs'],
    ['Editable approvals across accounts', 'src/components/edited-run.browser.mjs'],
    ['Queued messages, real token counts and context budgets', 'src/components/message-queue.browser.mjs'],
    ['Citations and resumable answer streams', 'src/components/answer-evidence.browser.mjs'],
    ['Reading authenticated document indexes', 'src/templates/knowledge-index.browser.mjs'],
    ['Resuming and exporting passage embeddings', 'src/templates/embedding-builder.browser.mjs'],
    ['Answer surfaces', 'src/components/answers.browser.mjs'],
    ['Conversation and operations composition', 'src/components/components.browser.mjs'],
    ['Isolated workspace accounts and recovery', 'src/templates/server-account.browser.mjs'],
    ['First-release conversational Blocks', 'src/blocks/browser-check.mjs'],
    ['Planning and persistent inboxes', 'src/planning/planning.browser.mjs'],
    ['Early decision engines', 'src/decisions/decisions.browser.mjs'],
    ['Model-backed decision panels', 'src/decisions/jev-panels.browser.mjs'],
    ['Background workflow recovery across browsers', 'src/free-blocks/previews/workflows-worker.browser.mjs'],
    ['Workflow diagram playback', 'src/free-blocks/previews/workflows.browser.mjs'],
    ['Early data artifacts', 'src/artifacts/browser-check.mjs'],
    ['Model media HTTP operations', 'src/free-blocks/previews/media-service.browser.mjs'],
    ['Waveform playback and transcription', 'src/free-blocks/previews/audio.browser.mjs'],
    ['Application templates', 'src/templates/browser-check.mjs'],
    ['Workspace memberships and shared thread permissions', 'src/workspace-members/members-and-threads.browser.mjs'],
    ['Workspace administration', 'src/admin-patterns/browser-check.mjs'],
    ['Workspace screens and settings', 'src/workspace-patterns/browser-check.mjs'],
    ['Workflow connections and execution', 'src/agent-workspace/flow-diagram.browser.mjs'],
    ['Agent setup, evaluation and deployment', 'src/agent-workspace/browser-check.mjs'],
    ['Applied agent examples', 'src/applied-patterns/applied.browser.mjs'],
    ['Display and marketing components', 'src/display-patterns/browser-check.mjs'],
    ['Image uploads, OCR and region editing', 'src/image-interactions/browser-check.mjs'],
    ['Image generation and editing', 'src/media-patterns/browser-check.mjs'],
  ] : []),
]

const shard = process.env.FAMILY_SHARD || '1/1'
const match = /^(\d+)\/(\d+)$/.exec(shard)
if (!match || +match[1] < 1 || +match[1] > +match[2]) throw new Error('FAMILY_SHARD must be a one-based index and total such as 2/3.')
const selectedSuites = suites.filter((_, index) => index % Number(match[2]) === Number(match[1]) - 1)

const base = process.env.SMOKE_BASE_PATH ?? '/'
const server = process.env.SMOKE_SITE_URL ? null : await preview({ base, preview: { host: '127.0.0.1', port: 0 } })
try {
  const site = process.env.SMOKE_SITE_URL || server.resolvedUrls.local[0]
  const env = {
    ...process.env,
    CHROMIUM_PATH: process.env.CHROMIUM_PATH || chromium.executablePath(),
    SMOKE_SITE_URL: site,
  }

  const failures = []
  for (const [name, script, ...routeIds] of selectedSuites) {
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
    }).catch(error => {
      console.error(error)
      failures.push(name)
    })
  }
  if (failures.length) throw new Error('Failed browser workflows: ' + failures.join(', '))
} finally {
  await server?.close()
}
