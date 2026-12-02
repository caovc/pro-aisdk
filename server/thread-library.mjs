import {randomUUID} from 'node:crypto'
import {memberRole} from './workspace-members.mjs'
import {validSnapshot,snapshot} from '../src/sessions-ui/thread-snapshot.ts'

const failure=(status,message)=>Object.assign(new Error(message),{status})
export function initThreadLibrary(db){
  db.exec(`CREATE TABLE IF NOT EXISTS saved_threads (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES accounts(name), author TEXT NOT NULL REFERENCES accounts(name),
    title TEXT NOT NULL, saved INTEGER NOT NULL, body TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS saved_threads_owner ON saved_threads(owner,saved);`)
}
export function listThreads(db,principal){
  if(!principal) throw failure(401,'Sign in to Team Chat to open your library.')
  return db.prepare(`SELECT id,owner,author,title,saved FROM saved_threads WHERE owner=? OR EXISTS
    (SELECT 1 FROM members WHERE members.owner=saved_threads.owner AND member=?) ORDER BY saved DESC,id`).all(principal,principal)
}
export function publishThread(db,principal,body){
  if(!principal) throw failure(401,'Sign in to Team Chat to publish a thread.')
  if(principal!==body.name || typeof body.owner!=='string') throw failure(409,'The active account changed. Reconnect the library.')
  if(!validSnapshot(body.thread)) throw failure(400,'Invalid conversation snapshot.')
  const id=randomUUID(),time=Date.now(), data=JSON.stringify(snapshot(body.thread))
  if(Buffer.byteLength(data)>256*1024) throw failure(413,'The saved thread exceeds 256 KiB.')
  db.exec('BEGIN IMMEDIATE')
  try{
    if(memberRole(db,principal,body.owner)==='reader') throw failure(403,'Editing access is required to publish a thread.')
    if(db.prepare('SELECT COUNT(*) AS n FROM saved_threads WHERE owner=?').get(body.owner).n>=200) throw failure(409,'This library contains 200 snapshots. Revoke one before publishing.')
    db.prepare('INSERT INTO saved_threads VALUES (?,?,?,?,?,?)').run(id,body.owner,principal,body.thread.title,time,data)
    db.exec('COMMIT')
    return {id,owner:body.owner,title:body.thread.title}
  }catch(error){db.exec('ROLLBACK');throw error}
}
export function sharedThread(db,principal,id,revoke=false){
  if(!principal) throw failure(401,'Sign in to Team Chat to read a shared thread.')
  db.exec('BEGIN IMMEDIATE')
  try {
    const row=db.prepare('SELECT * FROM saved_threads WHERE id=?').get(id)
    if(!row) throw failure(404,'The thread link was revoked or does not exist.')
    const role=memberRole(db,principal,row.owner)
    if(revoke && role!=='owner' && !(role==='editor' && principal===row.author)) throw failure(403,'Only the library owner or publishing editor can revoke this link.')
    if(revoke) db.prepare('DELETE FROM saved_threads WHERE id=?').run(id)
    db.exec('COMMIT')
    return revoke?{revoked:true}:{owner:row.owner,author:row.author,saved:row.saved,thread:JSON.parse(row.body)}
  }catch(error){db.exec('ROLLBACK');throw error}
}
