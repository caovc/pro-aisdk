import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import test from 'node:test'
import {openWorkspaces} from './workspaces.mjs'
import {changeReservation,supplyStatus} from './supply-reservations.mjs'

test('supply reservations price on the server, commit all lines together, and release exactly once',t=>{
  const db=openWorkspaces(':memory:')
  t.after(()=>db.close())
  for (const name of ['reader','writer']) db.prepare('INSERT INTO accounts(name,salt,password,threads) VALUES (?,?,?,?)').run(name,'test','test','{}')
  const before=supplyStatus(db,'reader').inventory
  const body={name:'reader',id:randomUUID(),items:{atlas:3,pencil:2}}
  const first=changeReservation(db,'reader',body,false)
  assert.equal(first.reservations[0].total,70)
  assert.equal(first.inventory.atlas,before.atlas-3)
  assert.deepEqual(changeReservation(db,'reader',body,false),first)
  assert.throws(()=>changeReservation(db,'reader',{...body,items:{folio:1}},false),{status:409})
  assert.throws(()=>changeReservation(db,'reader',{name:'reader',id:randomUUID(),items:{folio:2,atlas:50}},false),{status:409})
  assert.equal(supplyStatus(db,'reader').inventory.folio,before.folio)
  assert.deepEqual(supplyStatus(db,'writer').reservations,[])
  assert.throws(()=>changeReservation(db,'writer',{name:'writer',id:body.id},true),{status:404})
  assert.deepEqual(changeReservation(db,'reader',body,true).inventory,before)
  assert.deepEqual(changeReservation(db,'reader',body,true).inventory,before)
  assert.equal(supplyStatus(db,'reader').reservations[0].status,'Released')
})
