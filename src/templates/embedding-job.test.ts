import assert from 'node:assert/strict'
import test from 'node:test'
import { jobArchive, newJob, nextBatch } from './embedding-job.ts'
import { localEncoder, encodeValues, rankEncoded } from './passage-embeddings.ts'
import { openIndex } from './portable-index.ts'
const sources=[{name:'Memo',body:'Press.\nSaffron.\nDry rack.',locations:['Page 1','Page 2','Page 3']}]
const signal=new AbortController().signal
test('batches retain previous coordinates across serialization and query with the same SDK model',async()=>{
  const first=await nextBatch(newJob('Ink',sources,localEncoder,2),signal)
  assert.equal(first.completed.length,2)
  assert.throws(()=>jobArchive(first))
  const next=await nextBatch(JSON.parse(JSON.stringify(first)),signal)
  const encoded=jobArchive(next)
  const file=openIndex(encoded)
  const [query]=await encodeValues(localEncoder,['saffron'],signal)
  assert.equal(rankEncoded(file.index,query,'')[0].location,'Page 2')
  assert.deepEqual(next.completed.slice(0,2),first.completed)
  assert.throws(()=>openIndex({...encoded,dimensions:3}),/dimensions/)
  assert.throws(()=>openIndex({...encoded,encoder:'test/different'}),/encoder/)
})
test('failed, aborted and mismatched batches leave the durable prefix intact',async()=>{
  const gateway='gateway:fixture/mock'
  const initial=newJob('Ink',sources,gateway,2)
  const first=await nextBatch(initial,signal,async()=>[[0,-1],[1,0]])
  await assert.rejects(nextBatch(first,signal,async()=>[[1,0,1]]),/dimensions/)
  await assert.rejects(nextBatch(first,signal,async()=>{throw new Error('offline')}),/offline/)
  await assert.rejects(nextBatch(first,AbortSignal.abort(),async()=>[[1,0]]))
  assert.equal(first.completed.length,2)
  const last=await nextBatch(first,signal,async()=>[[2,0]])
  assert.equal(rankEncoded(openIndex(jobArchive(last)).index,[0,-1],'Memo')[0].location,'Page 1')
})
