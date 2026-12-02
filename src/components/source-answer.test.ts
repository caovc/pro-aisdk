import assert from 'node:assert/strict'
import { test } from 'node:test'
import { citeSources, locateMatches, validSourceList } from './source-passages.ts'
import { consumeAnswer, emptyCursor, recording, restoreCursor, type AnswerCursor } from './answer-stream.ts'
import { createServer } from 'node:http'
import { once } from 'node:events'

test('imported evidence preserves offsets for repeated text, Unicode and mixed line endings', () => {
  const source = {id:'file:crew.md',name:'crew.md',body:'North dock.\r\n\r\nThe café opens.\nThe café opens.'}
  assert.ok(validSourceList([source]))
  assert.equal(validSourceList([source,source]),false)
  assert.equal(validSourceList([{...source,body:'x\0x'}]),false)
  const hits = citeSources([source],'café opens')
  assert.deepEqual(hits.map(p=>p.source.location.line),[3,4])
  for (const item of hits) assert.equal(source.body.slice(item.source.location.start,item.source.location.end),item.text)
  assert.deepEqual(citeSources([source],'sailing'),[])
  assert.deepEqual(locateMatches('a.b (?!) and A.B','a.b'),[0,13])
})

test('the HTTP cursor resumes UTF-8 byte ranges and rejects changed or missing events', async t => {
  const lines = ['Café 紙. ','Next part.'].map((text, i) => JSON.stringify({stream:recording,seq:i+1,text,last:i===1}))
  const data = Buffer.from(lines.join('\n')+'\n')
  let mode = 'range'
  const server = createServer((req,res) => {
    const start = Number(req.headers.range?.match(/\d+/)?.[0] ?? 0)
    if (mode==='fallback') { res.end(data); return }
    if (mode==='changed') { res.end(Buffer.from(data.toString().replace('Café','Cave'))); return }
    if (mode==='gap') { res.end(lines[1]+'\n'); return }
    if (mode==='incomplete') { res.end(lines[0]+'\n{'); return }
    if (start) res.writeHead(206,{'content-range':'bytes '+start+'-'+(data.length-1)+'/'+data.length})
    res.write(data.subarray(start,start+3)); res.end(data.subarray(start+3))
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>new Promise<void>(resolve=>{server.close(()=>resolve());server.closeAllConnections()}))
  const url='http://127.0.0.1:'+ (server.address() as {port:number}).port
  const next = (saved:AnswerCursor,one=false) => consumeAnswer(url,saved,one,new AbortController().signal,()=>{})
  const first = await next(emptyCursor,true)
  assert.equal(first.offset,Buffer.byteLength(lines[0]+'\n'))
  assert.deepEqual(restoreCursor(JSON.stringify(first.rows)),first)
  const final = await next(first)
  assert.equal(final.text,'Café 紙. Next part.')
  assert.equal(final.done,true)
  mode='fallback'; assert.deepEqual(await next(first),final)
  mode='changed'; await assert.rejects(next(first),/source changed/)
  mode='gap'; await assert.rejects(next(emptyCursor),/sequence changed/)
  mode='incomplete'; await assert.rejects(next(emptyCursor),/before the final part/)
})
