import { createServer } from 'node:http'
import { mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { homedir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { createWdkQueue } from './wdk-queue.mjs'
import { advanceWorkflow, isWorkflow, startWorkflow } from '../src/agent-workspace/graph-runtime.ts'

const prefix = '/api/workflow-runs'
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i
const local = new Set(['127.0.0.1', 'localhost', '[::1]'])

function fail(status, message) { throw Object.assign(new Error(message), { status }) }
async function jsonBody(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) fail(415, 'Use a JSON request.')
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > 64 * 1024) fail(413, 'Graph exceeds 64 KiB.')
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) }
  catch { fail(400, 'Invalid JSON.') }
}

export function createWorkflowServer({ filename, interval = 400 }) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(filename)
  db.exec("PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS workflow_runs (id TEXT PRIMARY KEY, graph TEXT NOT NULL, checkpoint TEXT NOT NULL, state TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0)")
  db.exec('CREATE TABLE IF NOT EXISTS workflow_drafts (id TEXT PRIMARY KEY, graph TEXT NOT NULL, revision INTEGER NOT NULL)')
  db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; BEGIN IMMEDIATE')
  try {
    if (!db.prepare('PRAGMA table_info(workflow_runs)').all().some(column => column.name === 'kind'))
      db.exec("ALTER TABLE workflow_runs ADD COLUMN kind TEXT NOT NULL DEFAULT 'graph'")
    db.exec('COMMIT')
  } catch(error) { db.exec('ROLLBACK'); throw error }
  const wdk=createWdkQueue(db)
  const createDraft = db.prepare('INSERT OR IGNORE INTO workflow_drafts(id, graph, revision) VALUES(?,?,1)')
  const updateDraft = db.prepare('UPDATE workflow_drafts SET graph = ?, revision = revision + 1 WHERE id = ? AND revision = ?')
  const getDraft = db.prepare('SELECT * FROM workflow_drafts WHERE id = ?')
  const insert = db.prepare('INSERT OR IGNORE INTO workflow_runs(id, graph, checkpoint, state) VALUES(?,?,?,?)')
  const get = db.prepare("SELECT * FROM workflow_runs WHERE id = ? AND kind='graph'")
  const active = db.prepare("SELECT * FROM workflow_runs WHERE state = 'running'")
  const update = db.prepare('UPDATE workflow_runs SET checkpoint = ?, state = ?, revision = revision + 1 WHERE id = ? AND revision = ?')
  const save = (row, run) => update.run(JSON.stringify(run), run.state, row.id, row.revision)
  const timer = setInterval(() => {
    for (const row of active.all()) {
      if (row.kind === 'wdk') void wdk.tick(row)
      else save(row, advanceWorkflow(JSON.parse(row.graph), JSON.parse(row.checkpoint)))
    }
  }, interval)
  timer.unref()
  const server = createServer(async (req, res) => {
    const respond = (status, value) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
      res.end(JSON.stringify(value))
    }
    try {
      let host, origin
      try {
        host = new URL('http://' + req.headers.host).hostname
        origin = req.headers.origin && new URL(req.headers.origin).hostname
      } catch { fail(403, 'Local requests only.') }
      if (!local.has(host) || (origin && !local.has(origin))) fail(403, 'Local requests only.')
      const id = req.url?.startsWith(prefix + '/') ? req.url.slice(prefix.length + 1) : ''
      if(id === 'wdk' && req.method === 'POST') return respond(200,wdk.start(await jsonBody(req)))
      if(id.startsWith('wdk/') && uuid.test(id.slice(4))) {
        if(req.method === 'GET') return respond(200,wdk.view(id.slice(4)))
        if(req.method === 'POST') return respond(200,wdk.command(id.slice(4),(await jsonBody(req))?.action))
      }
      const draftId = id.startsWith('drafts/') ? id.slice(7) : ''
      if (uuid.test(draftId) && ['GET', 'POST'].includes(req.method)) {
        if (req.method === 'POST') {
          const body = await jsonBody(req)
          if (!body || !isWorkflow(body.graph) || body.graph.nodes.length > 256 || !Number.isSafeInteger(body.revision) || body.revision < 0) fail(400, 'Invalid draft or revision.')
          const graph = JSON.stringify(body.graph)
          const result = body.revision === 0 ? createDraft.run(draftId, graph) : updateDraft.run(graph, draftId, body.revision)
          if (!result.changes) fail(409, 'A newer revision exists. Load the current draft before publishing.')
        }
        const draft = getDraft.get(draftId)
        if (!draft) fail(404, 'Shared draft not found.')
        return respond(200, {id:draft.id, graph:JSON.parse(draft.graph), revision:draft.revision})
      }
      let row
      if (req.url === prefix && req.method === 'POST') {
        const body = await jsonBody(req)
        if (!body || typeof body.id !== 'string' || !uuid.test(body.id) || !isWorkflow(body.graph) || body.graph.nodes.length > 256) fail(400, 'Send a valid run ID and graph with up to 256 nodes.')
        const graph = JSON.stringify(body.graph)
        const run = startWorkflow(body.graph)
        if (run.state === 'error') fail(422, run.trace[0].detail)
        insert.run(body.id, graph, JSON.stringify(run), run.state)
        row = get.get(body.id)
        if (!row || row.graph !== graph) fail(409, 'This run ID belongs to a different graph.')
      } else if (uuid.test(id) && ['POST', 'GET'].includes(req.method)) {
        row = get.get(id)
        if (!row) fail(404, 'Run not found.')
        if (req.method === 'POST') {
          const body = await jsonBody(req)
          if (!['resume', 'pause', 'step'].includes(body?.action)) fail(400, 'Choose pause, resume, or step.')
          row = get.get(id)
          if (['running', 'paused'].includes(row.state)) {
            let run = JSON.parse(row.checkpoint)
            if (body.action === 'step') {
              if (run.state !== 'paused') fail(409, 'Pause the run before advancing a single node.')
              run = advanceWorkflow(JSON.parse(row.graph), { ...run, state: 'running' })
              if (run.state === 'running') run.state = 'paused'
            } else run.state = body.action === 'pause' ? 'paused' : 'running'
            save(row, run)
            row = get.get(id)
          }
        }
      } else fail(404, 'Unknown workflow route.')
      respond(200, { id: row.id, graph: JSON.parse(row.graph), run: JSON.parse(row.checkpoint) })
    } catch (e) { respond(e.status || 500, { error: e.status ? e.message : 'Workflow service unavailable.' }) }
  })
  server.once('close', () => { clearInterval(timer); wdk.close(); db.close() })
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const filename = process.env.FIELDWORK_RUN_DB || resolve(homedir(), '.local', 'share', 'fieldwork', 'workflow-runs.sqlite')
  createWorkflowServer({ filename }).listen(4319, '127.0.0.1', () => console.log('Workflow runs listening on http://127.0.0.1:4319'))
}
