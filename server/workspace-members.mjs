import { createHash, randomBytes } from 'node:crypto'
const failure = (status,message) => Object.assign(new Error(message),{status})
const digest = value => createHash('sha256').update(value).digest('hex')
export function initMembers(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS members (
    owner TEXT NOT NULL REFERENCES accounts(name), member TEXT NOT NULL REFERENCES accounts(name),
    role TEXT NOT NULL CHECK (role IN ('reader','editor')), PRIMARY KEY(owner,member)
  );
  CREATE TABLE IF NOT EXISTS space_invites (
    hash TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES accounts(name),
    role TEXT NOT NULL CHECK (role IN ('reader','editor')), expires INTEGER NOT NULL
  );`)
}
export function memberRole(db, member, owner) {
  if (!member) throw failure(401,'Sign in to a server account.')
  if (owner === member) return 'owner'
  const membership = db.prepare('SELECT role FROM members WHERE owner=? AND member=?').get(owner,member)
  if (!membership) throw failure(403,'This library is not available to your account.')
  return membership.role
}
export function directory(db, requester) {
  if (!requester) throw failure(401,'Sign in to a server account.')
  return {
    libraries:[{owner:requester,role:'owner'},...db.prepare('SELECT owner,role FROM members WHERE member=? ORDER BY owner').all(requester)],
    members:db.prepare('SELECT member,role FROM members WHERE owner=? ORDER BY member').all(requester),
  }
}
export function inviteMember(db, owner, role) {
  if (!owner) throw failure(401,'Sign in to invite a member.')
  if (!['editor','reader'].includes(role)) throw failure(400,'Choose Editor or Reader.')
  const token = randomBytes(32).toString('hex')
  const now = Date.now()
  db.prepare('DELETE FROM space_invites WHERE expires<=?').run(now)
  if (db.prepare('SELECT COUNT(*) AS n FROM space_invites WHERE owner=?').get(owner).n >= 20) throw failure(429,'Use or clear your pending invitations first.')
  db.prepare('INSERT INTO space_invites VALUES (?,?,?,?)').run(digest(token),owner,role,now+24*3600*1000)
  return {token,role}
}
export function joinLibrary(db, member, token) {
  if (!member) throw failure(401,'Sign in to accept an invitation.')
  if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) throw failure(400,'Enter a valid library invitation.')
  db.exec('BEGIN IMMEDIATE')
  try {
    const hash = digest(token)
    const invite = db.prepare('SELECT owner,role FROM space_invites WHERE hash=? AND expires>?').get(hash,Date.now())
    if (!invite) throw failure(404,'This invitation has expired or was used.')
    if (invite.owner === member) throw failure(409,'You already own this library.')
    db.prepare('INSERT INTO members VALUES (?,?,?) ON CONFLICT(owner,member) DO UPDATE SET role=excluded.role').run(invite.owner,member,invite.role)
    db.prepare('DELETE FROM space_invites WHERE hash=?').run(hash)
    db.exec('COMMIT')
    return invite
  } catch(error) { db.exec('ROLLBACK'); throw error }
}
export function manageMember(db, owner, body) {
  if (!owner) throw failure(401,'Sign in to manage a library.')
  if (body.clearInvites === true) {
    db.prepare('DELETE FROM space_invites WHERE owner=?').run(owner)
  } else {
    if (typeof body.member !== 'string' || !['reader','editor','remove'].includes(body.role)) throw failure(400,'Invalid membership change.')
    if (body.role === 'remove') db.prepare('DELETE FROM members WHERE owner=? AND member=?').run(owner,body.member)
    else db.prepare('UPDATE members SET role=? WHERE owner=? AND member=?').run(body.role,owner,body.member)
  }
  return directory(db,owner)
}
