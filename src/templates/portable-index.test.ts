import assert from 'node:assert/strict'
import test from 'node:test'
import { indexSources, initialWorkspace, rankPassages } from './knowledge-model.ts'
import { openIndex, packIndex } from './portable-index.ts'

const sources = [{name:'Desk',body:'Amber pass.\nPaper badge.',locations:['Page 1','Page 3']}]
const create = () => packIndex('Desk guide', sources, indexSources(sources))
test('transport preserves exact ranking, dimensions and original locations', () => {
  const encoded = create()
  const result = openIndex(JSON.parse(JSON.stringify(encoded)))
  assert.equal(result.rebuilt,false)
  assert.deepEqual(rankPassages(result.index,'badge'), rankPassages(indexSources(sources),'badge'))
  const label = encoded.vocabulary.findIndex(([term]) => term === 'amber')
  encoded.chunks[0].coordinates = []
  encoded.chunks[1].coordinates = [[label,1]]
  assert.equal(rankPassages(openIndex(encoded).index,'amber')[0].location,'Page 3')
})
test('incompatible versions, sparse coordinates, locations and incomplete chunks fail before lookup', () => {
  for (const alter of [
    (a:ReturnType<typeof create>)=>{a.encoder='other'},
    (a:ReturnType<typeof create>)=>{a.chunking='other'},
    (a:ReturnType<typeof create>)=>{a.dimensions++},
    (a:ReturnType<typeof create>)=>{a.vocabulary[0][1]=Infinity},
    (a:ReturnType<typeof create>)=>{a.chunks[0].coordinates=[[a.dimensions,1]]},
    (a:ReturnType<typeof create>)=>{a.chunks[0].coordinates=[[0,1],[0,2]]},
    (a:ReturnType<typeof create>)=>{a.chunks[0].location='Page 8'},
    (a:ReturnType<typeof create>)=>{a.chunks[1]=a.chunks[0]},
    (a:ReturnType<typeof create>)=>{a.chunks.pop()},
  ]) {
    const encoded=create()
    alter(encoded)
    assert.throws(()=>openIndex(encoded))
  }
})
test('legacy source snapshots rebuild once and omit sources outside the active agent', () => {
  const legacy = {...initialWorkspace,sources:[...initialWorkspace.sources,...sources]}
  const result = openIndex({format:'fieldwork-notebook/1',kind:'source-index',data:legacy})
  assert.equal(result.rebuilt,true)
  assert.deepEqual(result.archive.sources,initialWorkspace.sources)
  const reopened=openIndex(result.archive)
  assert.equal(reopened.rebuilt,false)
  assert.ok(rankPassages(reopened.index,'aprons').length)
})
