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
