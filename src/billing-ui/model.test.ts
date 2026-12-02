import {test} from 'node:test'
import assert from 'node:assert/strict'
import {allowance,checkout,extra,figures,invoiceTotal,meter} from './model.ts'

test('discount and remaining credit reduce the taxable base in cents',()=>{
  const q=checkout('Add seats','monthly',3,true)
  assert.deepEqual([q.subtotal,q.discount,q.credit,q.tax,q.due,q.recurring],[7200,1080,900,392,5612,7740])
})
test('trial defers the first charge and flat packages ignore extra seats',()=>{
  assert.equal(checkout('Start trial','monthly',4,true).due,0)
  assert.equal(checkout('Flat rate','yearly',4,false).due,25800)
  assert.equal(checkout('Add seats','monthly',70,false).units,50)
})
test('usage rolls into credits exactly at the boundary',()=>{
  assert.equal(meter(allowance-1).status,'Near limit')
  assert.equal(meter(allowance).status,'On credits')
  assert.equal(meter(allowance).remaining,extra)
  assert.equal(meter(allowance+extra).status,'Credits exhausted')
  assert.equal(meter(allowance+extra+1).remaining,0)
})
test('the November invoice deducts included credit from group totals',()=>{
  assert.equal(invoiceTotal(figures[0]),5380)
})

import {emptyLedger,importEvents,monthlyStatement,parseBillingFile,reconcile} from './usage-ledger.ts'

test('SDK and Gateway usage respect UTC boundaries and sum microdollars before rounding',async()=>{
  const raw=[{response:{id:'a',modelId:'Studio',timestamp:'2026-01-31T22:00:00-03:00'},usage:{inputTokens:80,outputTokens:34},providerMetadata:{gateway:{cost:'0.004'}}},
    {id:'b',day:'2026-02-01',model:'Studio',inputTokens:1,outputTokens:0,totalCost:.004}]
  const batch=await parseBillingFile(raw.map(row=>JSON.stringify(row)).join('\n'),'2026-01-01')
  const ledger=importEvents(emptyLedger,batch)
  assert.deepEqual(batch.map(row=>row.day),['2026-02-01','2026-02-01'])
  const report=monthlyStatement(ledger,'2026-02')
  assert.equal(report.micros,8000);assert.equal(report.cents,1);assert.equal(report.groups[0].tokens,115)
  assert.equal(importEvents(ledger,batch).events.length,2)
  assert.equal(monthlyStatement(reconcile(ledger,'2026-02','0.01'),'2026-02').reconciled,true)
  assert.equal(monthlyStatement(reconcile(ledger,'2026-02','0.02'),'2026-02').reconciled,false)
})
test('duplicate rows in a spend report, missing charges, conflicts and invalid records are handled atomically',async()=>{
  const row={day:'2026-03-01',model:'M',inputTokens:1,outputTokens:0,totalCost:2}
  const batch=await parseBillingFile(JSON.stringify({results:[row,row]}),'2026-01-01')
  assert.notEqual(batch[0].id,batch[1].id)
  const [morning]=await parseBillingFile(JSON.stringify({...row,hour:'2026-03-01T09:00:00Z'}),'2026-01-01')
  const [evening]=await parseBillingFile(JSON.stringify({...row,hour:'2026-03-01T18:00:00Z'}),'2026-01-01')
  assert.notEqual(morning.id,evening.id)
  let ledger=importEvents(emptyLedger,batch)
  assert.equal(importEvents(ledger,await parseBillingFile(JSON.stringify([row,row]),'2026-01-01')).events.length,2)
  ledger=importEvents(ledger,[{...batch[0],id:'extra',micros:null}]);assert.equal(monthlyStatement(ledger,'2026-03').unpriced,1)
  assert.equal(reconcile(ledger,'2026-03','4').checked['2026-03'],undefined)
  ledger=importEvents(ledger,[{...batch[0],id:'extra',micros:200}]);assert.equal(monthlyStatement(ledger,'2026-03').unpriced,0)
  assert.equal(importEvents(ledger,[{...batch[0],id:'new'},{...batch[0],micros:44}]).events,ledger.events)
  await assert.rejects(parseBillingFile(JSON.stringify({...row,day:'2026-02-30'}),'2026-01-01'), /Row 1/)
  await assert.rejects(parseBillingFile(JSON.stringify({...row,currency:'EUR'}),'2026-01-01'), /USD/)
})
