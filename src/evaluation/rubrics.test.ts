import test from 'node:test'
import assert from 'node:assert/strict'
import { experimental_evaluate } from 'jev-evaluation-sdk'
import { initialCriteria, newLevels, exportRubric } from './rubrics.ts'

test('the SDK accepts every exported question kind and returns answers on the same scales', async () => {
  const { questions, scales }=exportRubric([...initialCriteria(),{id:'nextstep',kind:'choice',prompt:'How usable is the next step?',threshold:70,levels:newLevels('choice')}])
  const result=await experimental_evaluate({
    model:{specificationVersion:'v4',provider:'fieldwork.test',modelId:'rubric',supportedQuestionTypes:['boolean','score','choice'],async doDecide({questions:received}) {
      assert.deepEqual(received,questions)
      return {answers:{grounding:{type:'boolean',probability:1},coverage:{type:'score',score:1},nextstep:{type:'choice',choice:'actionable'}},warnings:[]}
    }},
    state:[{type:'text',text:'Review the field notes.'}],questions,
  })
  assert.equal(result.answers.coverage.type,'score')
  assert.equal(scales.coverage.points['1'],50)
  assert.equal(scales.nextstep.points.actionable,100)
  assert.equal(scales.grounding.points.true,100)
})

test('rejects incomplete scales, ambiguous keys and descending score order',()=>{
  const [rule]=initialCriteria()
  assert.throws(()=>exportRubric([rule,rule]),/unique/)
  assert.throws(()=>exportRubric([{...rule,prompt:' '}]),/question/)
  assert.throws(()=>exportRubric([{...rule,levels:[...rule.levels].reverse()}]),/ordered/)
})
