import assert from 'node:assert/strict'
import test from 'node:test'
import { advanceWorkflow, makeNode, starter, startWorkflow, type Workflow } from './graph-runtime.ts'

function finish(graph: Workflow) {
  let run = startWorkflow(graph)
  while (run.state === 'running') run = advanceWorkflow(graph, run)
  return run
}
test('custom fields select either edge and converge on the same output', () => {
  for (const [copies, queue] of [[300, 'print'], [550, 'editorial']] as const) {
    const run = finish({...starter, input: JSON.stringify({ copies })})
    assert.deepEqual(run.fields, {copies,queue})
    assert.equal(run.trace.at(-1)?.node, 'receipt')
  }
})
test('deleted destinations and invalid input produce actionable validation events', () => {
  assert.match(startWorkflow({...starter, nodes: starter.nodes.slice(0,-1)}).trace[0].detail, /unconnected/)
  assert.match(startWorkflow({...starter, input:'['}).trace[0].detail, /valid JSON/)
})
test('cyclic and paused graphs preserve the last checkpoint without extra edits', () => {
  const graph = {...starter, start:'again', nodes:[makeNode('again','Log loop','note','again')]}
  const run = finish(graph)
  assert.equal(run.state,'error')
  assert.equal(run.trace.length,257)
  const paused = {...startWorkflow(graph),state:'paused' as const}
  assert.equal(advanceWorkflow(graph,paused),paused)
})
test('conditions only match own fields and preserve scalar types', () => {
  const condition={...starter.nodes[1],field:'toString',operator:'exists' as const}
  const graph={...starter,nodes:[starter.nodes[0],condition,...starter.nodes.slice(2)]}
  assert.equal(finish(graph).fields.queue,'editorial')
  assert.equal(finish({...graph,input:'{"toString":null}'}).fields.queue,'print')
})
