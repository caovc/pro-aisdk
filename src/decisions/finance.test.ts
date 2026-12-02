import assert from 'node:assert/strict'
import test from 'node:test'
import { financeRows, merchantTotals, queryRegister, sampleRegister, sampleStatement, suggestMerchant } from './finance.ts'
test('merchant totals preserve refunds, repeated vendors and exact cents',()=>{
  const rows=financeRows(sampleStatement)
  const assigned=Object.fromEntries(rows.map(row=>[row.id,suggestMerchant(row.vendor) ?? '']))
  const lantern=merchantTotals(rows,assigned).find(item=>item.name==='Lantern Paper')
  assert.deepEqual(lantern,{name:'Lantern Paper',count:3,cents:5590})
  assert.equal(suggestMerchant('Unknown Merchant'),null)
  assert.throws(()=>financeRows('date,vendor,amount,memo\n2026-02-30,New,2.20,Note'),/valid date/)
  assert.throws(()=>financeRows('date,vendor,amount,memo\n2026-02-12,New,2.201,Note'),/two decimal/)
})
test('vendor requests combine intent, amount and vendor then rank deterministically',()=>{
  const rows=financeRows(sampleRegister)
  assert.deepEqual(queryRegister(rows,'already paid under $40','amount','filter').matches.map(row=>row.vendor),['Riverlight Hosting'])
  assert.deepEqual(queryRegister(rows,'Travel from Bridgehouse','newest','sort').ordered[0].vendor,'Bridgehouse Rail')
  assert.equal(queryRegister(rows,'at most $0','amount','filter').total,0)
  assert.equal(queryRegister(rows,'at most $0','amount','filter').matches.length,1)
})
