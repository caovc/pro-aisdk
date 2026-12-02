import {randomUUID} from 'node:crypto'
const fail=(status,message)=>Object.assign(new Error(message),{status})
export function initLibraryRequests(db){
  db.exec(`CREATE TABLE IF NOT EXISTS library_requests(
    id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES accounts(name), requester TEXT NOT NULL REFERENCES accounts(name),
    note TEXT NOT NULL, decision TEXT NOT NULL DEFAULT 'pending', reply TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL, decided INTEGER
  ); CREATE UNIQUE INDEX IF NOT EXISTS library_pending_request ON library_requests(owner,requester) WHERE decision='pending';`)
}
export function accessRequests(db,name){
  if(!name)throw fail(401,'Sign in to manage access requests.')
  return db.prepare('SELECT * FROM library_requests WHERE owner=? OR requester=? ORDER BY created DESC LIMIT 100').all(name,name)
}
export function changeAccessRequest(db,name,body){
  if(!name)throw fail(401,'Sign in to request access.')
  if(body.name!==name)throw fail(409,'Your account changed. Reconnect the library.')
  db.exec('BEGIN IMMEDIATE')
  try{
    if(body.action==='request'){
      if(typeof body.owner!=='string' || !body.owner || body.owner===name || typeof body.note!=='string' || body.note.length>600)throw fail(400,'Choose another library owner and a note of up to 600 characters.')
      if(!db.prepare('SELECT 1 FROM accounts WHERE name=?').get(body.owner))throw fail(404,'Library unavailable.')
      if(db.prepare('SELECT 1 FROM library_requests WHERE owner=? AND requester=? AND decision=?').get(body.owner,name,'pending')) throw fail(409,'A request is already pending.')
      if(db.prepare("SELECT 1 FROM members WHERE owner=? AND member=? AND role='editor'").get(body.owner,name))throw fail(409,'You already have editing access.')
      db.prepare('INSERT INTO library_requests(id,owner,requester,note,created) VALUES (?,?,?,?,?)').run(randomUUID(),body.owner,name,body.note.trim(),Date.now())
    } else {
      if(!['approved','declined'].includes(body.action)||typeof body.id!=='string'||typeof body.reply!=='string'||body.reply.length>600||(body.action==='declined'&&!body.reply.trim()))throw fail(400,'Provide a valid decision and reason for a decline.')
      const row=db.prepare('SELECT requester FROM library_requests WHERE id=? AND owner=? AND decision=?').get(body.id,name,'pending')
      if(!row)throw fail(409,'This pending request is unavailable.')
      if(body.action==='approved')db.prepare("INSERT INTO members VALUES (?,?,'editor') ON CONFLICT(owner,member) DO UPDATE SET role='editor'").run(name,row.requester)
      db.prepare('UPDATE library_requests SET decision=?,reply=?,decided=? WHERE id=?').run(body.action,body.reply.trim(),Date.now(),body.id)
    }
    const rows=accessRequests(db,name)
    db.exec('COMMIT')
    return rows
  }catch(error){db.exec('ROLLBACK');throw error}
}
