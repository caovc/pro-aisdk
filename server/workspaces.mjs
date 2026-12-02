import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { initConfirmations, toolConfirmations } from './tool-confirmations.mjs'
import { createServer } from 'node:http'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { initWritingCopies, readWritingCopy, writeWritingCopy } from './writing-copies.mjs'
import { initLibraryRequests, accessRequests, changeAccessRequest } from './library-requests.mjs'
import { initThreadLibrary, listThreads, publishThread, sharedThread } from './thread-library.mjs'
import { initNotebooks, readNotebook, writeNotebook } from './account-notebooks.mjs'
import { initMembers, directory, inviteMember, joinLibrary, manageMember, memberRole } from './workspace-members.mjs'
import { changeReservation, initSupplies, supplyStatus } from './supply-reservations.mjs'
import { archiveLimit, emptyThreads, isThreads } from '../src/templates/chat-data.ts'

const derive = promisify(scrypt)
const digest = value => createHash('sha256').update(value).digest('hex')
const random = () => randomBytes(32).toString('hex')
const week = 7 * 24 * 3600 * 1000
const prefix = '/api/workspaces/'
const failure = (status, message) => Object.assign(new Error(message), { status })
const cookieName = 'commonroom_session'
export function openWorkspaces(path) {
  const db = new DatabaseSync(path)
  db.exec(`PRAGMA journal_mode=WAL;
    PRAGMA busy_timeout=5000;
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS accounts (
      name TEXT PRIMARY KEY, salt TEXT NOT NULL, password TEXT NOT NULL,
      revision INTEGER NOT NULL DEFAULT 0, threads TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS invites (hash TEXT PRIMARY KEY, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, name TEXT NOT NULL REFERENCES accounts(name), expires INTEGER NOT NULL);`)
  initMembers(db)
  initSupplies(db)
  initNotebooks(db)
  initThreadLibrary(db)
  initLibraryRequests(db)
  initWritingCopies(db)
  initConfirmations(db)
  return db
}
export function createInvite(db) {
  const token = random()
  db.prepare('DELETE FROM invites WHERE expires <= ?').run(Date.now())
  db.prepare('INSERT INTO invites VALUES (?,?)').run(digest(token), Date.now() + 24 * 3600 * 1000)
  return token
}
async function readBody(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') throw failure(415, 'Send JSON.')
  const parts = []
  let size = 0
  for await (const part of req) {
    size += part.length
    if (size > archiveLimit) throw failure(413, 'A saved workspace can contain up to 1 MiB.')
    parts.push(part)
  }
  let value
  try { value = JSON.parse(Buffer.concat(parts).toString()) } catch { throw failure(400, 'Invalid JSON.') }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw failure(400, 'Invalid request.')
  return value
}
export function createWorkspaceServer(db, { secure = true } = {}) {
  let deriving = 0
  const attempts = new Map()
  const privateCookie = '; Path=/api/workspaces/; HttpOnly; SameSite=Strict' + (secure ? '; Secure' : '')
  function issue(res, name) {
    const token = random()
    db.prepare('DELETE FROM sessions WHERE expires <= ?').run(Date.now())
    db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(token), name, Date.now() + week)
    res.setHeader('Set-Cookie', cookieName + '=' + token + privateCookie + '; Max-Age=604800')
  }
  function snapshot(name) {
    const row = db.prepare('SELECT revision, threads FROM accounts WHERE name=?').get(name)
    return { name, revision: row.revision, threads: JSON.parse(row.threads) }
  }
  async function auth(req, res, body, signup) {
    const name = typeof body.name === 'string' ? body.name.trim().toLowerCase() : ''
    if (!/^[a-z0-9][a-z0-9_.-]{2,39}$/.test(name) || typeof body.password !== 'string' ||
      body.password.length < 12 || body.password.length > 128) throw failure(400, 'Use a 3–40 character account name and a 12–128 character password.')
    const key = req.socket.remoteAddress || 'local'
    const now = Date.now()
    for (const [ip, rate] of attempts) if (rate.until <= now) attempts.delete(ip)
    const rate = attempts.get(key) || { count: 0, until: now + 60000 }
    if (deriving >= 4 || rate.count >= 16) throw failure(429, 'Please wait a minute before trying again.')
    rate.count++
    attempts.set(key, rate)
    const invite = signup && typeof body.invite === 'string' ? digest(body.invite.trim()) : ''
    if (signup && !db.prepare('SELECT 1 FROM invites WHERE hash=? AND expires>?').get(invite, now)) {
      throw failure(403, 'A current unused invitation is required.')
    }
    const existing = db.prepare('SELECT salt, password FROM accounts WHERE name=?').get(name)
    if (signup && existing) throw failure(409, 'Choose another account name.')
    const salt = signup ? random() : (existing?.salt ?? '0'.repeat(64))
    deriving++
    let password
    try { password = await derive(body.password, salt, 64) } finally { deriving-- }
    if (signup) {
      db.exec('BEGIN IMMEDIATE')
      try {
        if (!db.prepare('DELETE FROM invites WHERE hash=? AND expires>?').run(invite, Date.now()).changes) {
          throw failure(403, 'The invitation has already been used or expired.')
        }
        if (db.prepare('SELECT 1 FROM accounts WHERE name=?').get(name)) throw failure(409, 'Choose another account name.')
        db.prepare('INSERT INTO accounts (name,salt,password,threads) VALUES (?,?,?,?)')
          .run(name, salt, password.toString('hex'), JSON.stringify(emptyThreads()))
        issue(res, name)
        db.exec('COMMIT')
      } catch (error) { db.exec('ROLLBACK'); throw error }
    } else {
      if (!existing || !timingSafeEqual(password, Buffer.from(existing.password, 'hex'))) throw failure(401, 'Account name or password did not match.')
      issue(res, name)
    }
    return snapshot(name)
  }
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Type','application/json; charset=utf-8')
    try {
      if (!req.url?.startsWith(prefix)) throw failure(404, 'Unknown route.')
      const route = req.url.slice(prefix.length)
      // Browsers require a successful CORS preflight before cross-origin pages
      // can send this header. This service only accepts same-origin clients.
      if (req.headers['x-commonroom-client'] !== '1' || req.headers['sec-fetch-site'] === 'cross-site') throw failure(403, 'Use the workspace application.')
      const token = (req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith(cookieName + '='))?.slice(cookieName.length + 1) || ''
      const session = /^[0-9a-f]{64}$/.test(token) && db.prepare('SELECT name FROM sessions WHERE hash=? AND expires>?').get(digest(token), Date.now())
      let result
      if (req.method === 'POST' && ['register','login'].includes(route)) {
        result = await auth(req, res, await readBody(req), route === 'register')
      } else if (route === 'libraries' && req.method === 'GET') {
        result = directory(db,session?.name)
      } else if (route.startsWith('library/') && req.method === 'GET') {
        const owner = route.slice('library/'.length)
        const role = memberRole(db,session?.name,owner)
        result = {...snapshot(owner),name:session.name,owner,role}
      } else if (['member-invite','accept-invite','members'].includes(route) && req.method === 'POST') {
        if (!session) throw failure(401,'Sign in to a server account.')
        const body = await readBody(req)
        if (body.name !== session.name) throw failure(409,'The signed-in account changed. Reopen the workspace.')
        if (route === 'member-invite') result = inviteMember(db,session.name,body.role)
        if (route === 'accept-invite') result = joinLibrary(db,session.name,body.invite)
        if (route === 'members') result = manageMember(db,session.name,body)
      } else if (['notebooks/branch','notebooks/retrieval','notebooks/knowledge','notebooks/source-index'].includes(route) && ['GET','PUT'].includes(req.method)) {
        const kind = route.slice('notebooks/'.length)
        result = req.method === 'GET' ? readNotebook(db,session?.name,kind) : writeNotebook(db,session?.name,kind,await readBody(req))
      } else if (route === 'access-requests' && ['GET','POST'].includes(req.method)) {
        result = req.method==='GET' ? accessRequests(db,session?.name) : changeAccessRequest(db,session?.name,await readBody(req))
      } else if (route === 'thread-library' && req.method === 'GET') {
        result = listThreads(db,session?.name)
      } else if (route === 'thread-library' && req.method === 'POST') {
        result = publishThread(db,session?.name,await readBody(req))
      } else if (/^thread-library\/[0-9a-f-]{36}$/.test(route) && ['GET','DELETE'].includes(req.method)) {
        result = sharedThread(db,session?.name,route.slice('thread-library/'.length),req.method==='DELETE')
      } else if (/^tool-confirmations\/[a-z0-9][a-z0-9_.-]{2,39}$/.test(route) && ['GET','POST'].includes(req.method)) {
        result = toolConfirmations(db, session?.name, route.slice('tool-confirmations/'.length), req.method === 'POST' ? await readBody(req) : undefined)
      } else if (['writing/history','writing/preferences'].includes(route) && ['GET','PUT'].includes(req.method)) {
        const kind = route.slice('writing/'.length)
        result = req.method === 'GET' ? readWritingCopy(db,session?.name,kind) : writeWritingCopy(db,session?.name,kind,await readBody(req))
      } else if (route === 'supplies' && req.method === 'GET') {
        result = supplyStatus(db,session?.name)
      } else if (route === 'reservations' && ['POST','DELETE'].includes(req.method)) {
        result = changeReservation(db,session?.name,await readBody(req),req.method === 'DELETE')
      } else if (route === 'session' && req.method === 'GET') {
        result = session ? snapshot(session.name) : null
      } else if (route === 'logout' && req.method === 'POST') {
        if (session) db.prepare('DELETE FROM sessions WHERE hash=?').run(digest(token))
        res.setHeader('Set-Cookie', cookieName + '=' + privateCookie + '; Max-Age=0')
        result = { ok: true }
      } else if (route === 'threads' && req.method === 'PUT') {
        if (!session) throw failure(401, 'Sign in again to save this workspace.')
        const { name, owner = session.name, revision, threads } = await readBody(req)
        if (name !== session.name) throw failure(409, 'The signed-in account changed. Reopen the workspace.')
        if (typeof owner !== 'string' || memberRole(db, session.name, owner) === 'reader') throw failure(403, 'Your library access is read-only.')
        if (!Number.isSafeInteger(revision) || revision < 0 || !isThreads(threads)) throw failure(400, 'Invalid workspace document.')
        const write = db.prepare(`UPDATE accounts SET threads=?, revision=revision+1
          WHERE name=? AND revision=? AND (name=? OR EXISTS (
            SELECT 1 FROM members WHERE members.owner=accounts.name AND member=? AND role='editor'
          ))`).run(JSON.stringify(threads), owner, revision, session.name, session.name)
        if (!write.changes) throw failure(409, 'A newer version exists. Download your edits before loading the server version.')
        result = { revision: revision + 1 }
      } else throw failure(404, 'Unknown route.')
      res.end(JSON.stringify(result))
    } catch (error) {
      res.statusCode = error.status || 500
      res.end(JSON.stringify({ error: error.status ? error.message : 'Workspace request failed.' }))
    }
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const path = process.env.WORKSPACE_DB || join(homedir(), '.local/share/fieldwork/commonroom.sqlite')
  process.umask(0o077)
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  const db = openWorkspaces(path)
  if (process.argv[2] === 'invite') {
    console.log(createInvite(db))
    db.close()
  } else {
    const port = Number(process.env.WORKSPACE_PORT || 4318)
    createWorkspaceServer(db, { secure: process.env.WORKSPACE_HTTPS === '1' }).listen(port, '127.0.0.1',
      () => console.log('Workspace API listening on 127.0.0.1:' + port))
  }
}
