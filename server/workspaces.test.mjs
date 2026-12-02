import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createInvite, createWorkspaceServer, openWorkspaces } from './workspaces.mjs'
import { emptyThreads } from '../src/templates/chat-data.ts'

test('Commonroom isolates accounts, persists published edits, and detects concurrent updates', async t => {
  const dir = await mkdtemp(join(tmpdir(),'fieldwork-accounts-'))
  const file = join(dir,'accounts.sqlite')
  let db, server, base
  async function start() {
    db = openWorkspaces(file)
    server = createWorkspaceServer(db, {secure:false})
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    base = 'http://127.0.0.1:' + server.address().port + '/api/workspaces/'
  }
  async function stop() {
    await new Promise(resolve => server.close(resolve))
    db.close()
  }
  await start()
  t.after(async () => { await stop(); await rm(dir,{recursive:true}) })
  const call = (path, method, body, cookie = '') => fetch(base + path,{method,headers:{
    'x-commonroom-client':'1', 'content-type':'application/json', cookie,
  },body:body === undefined ? undefined : JSON.stringify(body)})
  const access = async (name, invite, signup = true) => {
    const response = await call(signup ? 'register' : 'login','POST',{ name,password:'River-and-hill-0619',invite })
    assert.equal(response.status,200)
    const cookie = response.headers.get('set-cookie')
    assert.match(cookie,/HttpOnly; SameSite=Strict/)
    return cookie.split(';')[0]
  }
  assert.equal((await fetch(base + 'session')).status,403)
  assert.equal(await (await call('session','GET')).json(),null)
  const invite = createInvite(db)
  const first = await access('Alice',invite)
  const invalidInvite = await call('register','POST',{name:'bob',password:'twelve-char-password',invite})
  assert.equal(invalidInvite.status,403)
  const bob = await access('bob',createInvite(db))
  const second = await access('Alice',null,false)
  const threads = emptyThreads()
  threads['Reading room'][0].turns.push({question:'Which shelf?',answer:'East.',artifact:{kind:'brief',filename:'shelf.md',body:'Edited directions'}})
  assert.equal((await call('threads','PUT',{name:'alice',revision:0,threads},first)).status,200)
  assert.equal((await call('threads','PUT',{name:'alice',revision:0,threads:emptyThreads()},second)).status,409)
  assert.equal((await call('threads','PUT',{name:'alice',revision:1,threads},bob)).status,409)
  assert.deepEqual((await (await call('session','GET',undefined,bob)).json()).threads,emptyThreads())
  assert.equal((await call('threads','PUT',{name:'alice',revision:1,threads:{}},second)).status,400)
  assert.equal((await call('threads','PUT',{name:'alice',revision:1,threads})).status,401)
  await stop()
  await start()
  const reloaded = await (await call('session','GET',undefined,second)).json()
  assert.deepEqual(reloaded,{name:'alice',revision:1,threads})
  assert.equal((await call('logout','POST',undefined,first)).status,200)
  assert.equal(await (await call('session','GET',undefined,first)).json(),null)
  assert.equal((await (await call('session','GET',undefined,second)).json()).name,'alice')
})
