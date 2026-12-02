import { memberRole } from './workspace-members.mjs'

const fail = (status, message) => Object.assign(new Error(message), { status })
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function initConfirmations(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS tool_confirmations (
    owner TEXT NOT NULL REFERENCES accounts(name), id TEXT NOT NULL,
    tool TEXT NOT NULL, subject TEXT NOT NULL, requester TEXT NOT NULL,
    created INTEGER NOT NULL, deadline INTEGER, outcome TEXT NOT NULL DEFAULT 'pending',
    reviewer TEXT, reason TEXT NOT NULL DEFAULT '', decided INTEGER, PRIMARY KEY(owner,id)
  );
  CREATE TABLE IF NOT EXISTS confirmed_documents (
    owner TEXT NOT NULL REFERENCES accounts(name), id TEXT NOT NULL, title TEXT NOT NULL,
    archived INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(owner,id)
  );`)
}

function expire(db, owner, now) {
  db.prepare("UPDATE tool_confirmations SET outcome='expired', decided=deadline WHERE owner=? AND outcome='pending' AND deadline IS NOT NULL AND deadline<=?").run(owner, now)
}

function snapshot(db, name, owner, role) {
  return { name, owner, role,
    requests: db.prepare('SELECT id,tool,subject,requester,created,deadline,outcome,reviewer,reason,decided FROM tool_confirmations WHERE owner=? ORDER BY created DESC,rowid DESC').all(owner),
    documents: db.prepare('SELECT id,title,archived FROM confirmed_documents WHERE owner=? ORDER BY rowid DESC').all(owner),
  }
}

// Read, expire and decide under the same lock. The local tool effect and its
// receipt must survive (or roll back) together, even across independent servers.
export function toolConfirmations(db, name, owner, action, now = Date.now()) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const role = memberRole(db, name, owner)
    expire(db, owner, now)
    if (action !== undefined) {
      if (role === 'reader') throw fail(403, 'An editor must review this request.')
      if (action.name !== name) throw fail(409, 'The signed-in account changed. Reopen shared approvals.')
      if (typeof action.id !== 'string' || !uuid.test(action.id)) throw fail(400, 'Invalid request key.')
      const existing = db.prepare('SELECT * FROM tool_confirmations WHERE owner=? AND id=?').get(owner, action.id)
      if (action.type === 'request') {
        const { tool, timed } = action
        const subject = typeof action.subject === 'string' ? action.subject.trim() : ''
        if (!subject || subject.length > 100 || !['save_review_draft','archive_sample_draft'].includes(tool) || typeof timed !== 'boolean')
          throw fail(400, 'Provide a valid tool and a draft subject of up to 100 characters.')
        if (existing) {
          if (existing.requester !== name || existing.subject !== subject || existing.tool !== tool || (existing.deadline !== null) !== timed)
            throw fail(409, 'This request key already has different arguments.')
        } else {
          db.prepare('INSERT INTO tool_confirmations (owner,id,tool,subject,requester,created,deadline) VALUES (?,?,?,?,?,?,?)')
            .run(owner, action.id, tool, subject, name, now, timed ? now + 15_000 : null)
        }
      } else if (action.type === 'approved' || action.type === 'denied') {
        if (!existing) throw fail(404, 'The request could not be found.')
        if (existing.outcome === 'pending') {
          const reason = typeof action.reason === 'string' ? action.reason.trim() : ''
          if (action.type === 'denied' && (!reason || reason.length > 160)) throw fail(400, 'Enter a decline reason of up to 160 characters.')
          if (action.type === 'approved') {
            if (existing.tool === 'archive_sample_draft') {
              if (action.acknowledged !== true) throw fail(400, 'Confirm the sample archive operation first.')
              db.prepare("INSERT INTO confirmed_documents VALUES (?,'north-dock','North Dock sample draft',1) ON CONFLICT(owner,id) DO UPDATE SET archived=1").run(owner)
            } else {
              db.prepare('INSERT INTO confirmed_documents(owner,id,title) VALUES (?,?,?)').run(owner, existing.id, existing.subject)
            }
          }
          db.prepare('UPDATE tool_confirmations SET outcome=?,reviewer=?,reason=?,decided=? WHERE owner=? AND id=?')
            .run(action.type, name, action.type === 'denied' ? reason : '', now, owner, existing.id)
        } else if (existing.outcome !== action.type && existing.outcome !== 'expired') {
          throw fail(409, 'A reviewer already decided this request. Refresh to see the receipt.')
        }
      } else throw fail(400, 'Choose a request or review action.')
    }
    const data = snapshot(db, name, owner, role)
    db.exec('COMMIT')
    return data
  } catch (error) { db.exec('ROLLBACK'); throw error }
}
