import test from 'node:test'
import assert from 'node:assert/strict'
import { basicFailure, generateBasics, isMenu,partialRecipes } from '../src/free-blocks/previews/basic-generation.ts'
import { basicsTestModel } from '../src/free-blocks/previews/basics-test-model.mjs'
const run=async(mode,prompt,profile='openai')=>{
  const log=[],frames=[]
  for await(const frame of generateBasics(mode,basicsTestModel(profile,log),prompt,new AbortController().signal))frames.push(frame)
  return {frames,log}
}
test('atomic returns one final value; streaming preserves separate typed frames',async()=>{
  const text=await run('generate-text','field review')
  assert.deepEqual(text.frames,[{type:'text',text:'First openai · second portion.'}])
  const streamed=await run('stream-text','field review')
  assert.equal(streamed.frames[0].type,'delta')
  assert.deepEqual(streamed.frames.at(-1),text.frames[0])
  const menu=await run('generate-object','new menu','google')
  assert.equal(menu.frames.length,1);assert.ok(isMenu(menu.frames[0].menu));assert.equal(menu.log[0].structured,true)
  const fields=await run('stream-object','new menu','anthropic')
  assert.ok(fields.frames.some(f=>f.type==='partial'&&f.rows.some(row=>typeof row.name==='string'&&!row.instructions)))
  assert.equal(fields.frames.at(-1).menu.cocktails[0].name,'anthropic citrus')
})
test('truncated and invalid object finals fail SDK validation and preserve safe error messages',async()=>{
  for(const mode of ['generate-object','stream-object']){
    for(const prompt of ['truncated','wrong type']){
      await assert.rejects(run(mode,prompt),error=>basicFailure(error).includes('schema validation'))
    }
  }
  await assert.rejects(run('generate-text','unauthorized'),error=>basicFailure(error).includes('server credential'))
  assert.deepEqual(partialRecipes({cocktails:[{name:'Cup',ingredients:'wrong'},{instructions:null}]}),[{name:'Cup'},{}])
})

test('HTTP decoder preserves split UTF-8 text and rejects a missing or malformed final frame',async t=>{
  const {gatewayBasics}=await import('../src/free-blocks/previews/basic-generation.ts')
  const mock=t.mock.method(globalThis,'fetch')
  async function decode(data) {
    const bytes=new TextEncoder().encode(data)
    mock.mock.mockImplementation(async()=>new Response(new ReadableStream({start(c){
      for(const byte of bytes)c.enqueue(Uint8Array.of(byte));c.close()
    }}),{headers:{'content-type':'application/x-ndjson'}}))
    const frames=[]
    for await(const event of gatewayBasics('stream-text','default','hello',new AbortController().signal))frames.push(event)
    return frames
  }
  const delta='{"type":"delta","text":"柚"}\n'
  assert.deepEqual(await decode(delta+'{"type":"text","text":"柚"}\n'),[{type:'delta',text:'柚'},{type:'text',text:'柚'}])
  await assert.rejects(decode(delta),/before the final result/)
  await assert.rejects(decode(delta+'{}\n'),/invalid result/)
})
