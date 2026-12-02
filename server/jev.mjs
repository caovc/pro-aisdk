import { createGateway, experimental_evaluate as evaluate } from 'jev-evaluation-sdk'
import { GATE_QUESTIONS, JEV_MODEL } from '../src/free-blocks/jev/gate-questions.ts'
import { ROUTER_QUESTIONS } from '../src/free-blocks/jev/router-questions.ts'
import { buildFilterQuestions } from '../src/free-blocks/jev/filter-questions.ts'
import { CATALOG } from '../src/free-blocks/jev/catalog.ts'
import { validText, gateDecision, routeDecision, filterDecision } from '../src/free-blocks/jev/decisions.ts'

const specs={gate:{key:'action',questions:GATE_QUESTIONS},router:{key:'message',questions:ROUTER_QUESTIONS},filter:{key:'query',questions:buildFilterQuestions(CATALOG)}}
export function configuredJev() {
  return process.env.AI_GATEWAY_API_KEY ? createGateway({apiKey:process.env.AI_GATEWAY_API_KEY}).evaluationModel(JEV_MODEL):undefined
}
export async function runJev(body,model,signal) {
  const spec=Object.hasOwn(specs,body?.kind)?specs[body.kind]:undefined
  if(!spec || !validText(body.kind,body.text)) throw Object.assign(Error('Enter a valid action, message, or 3–200 character search.'),{status:400})
  if(!model)throw Object.assign(Error('Configure AI_GATEWAY_API_KEY on the local server to use Jev.'),{status:503})
  let result
  try { result=await evaluate({model,questions:spec.questions,state:{[spec.key]:body.text.trim()},providerOptions:{gateway:{zeroDataRetention:true}},abortSignal:signal,maxRetries:0}) }
  catch (error) {
    signal?.throwIfAborted()
    throw Object.assign(Error(error.statusCode===429?'Jev is rate limited. Retry shortly.':'Jev could not evaluate this input. Check Gateway access and retry.'),{status:error.statusCode===429?429:502})
  }
  if(body.kind==='gate')return gateDecision(result.answers.safeToRun?.probability)
  if(body.kind==='router'){
    const answer=result.answers.department
    return routeDecision(answer?.choice,answer?.probabilities,result.providerMetadata?.typesafe?.confidence?.department)
  }
  return filterDecision(result.answers)
}
