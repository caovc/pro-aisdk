import { APICallError, NoObjectGeneratedError } from 'ai'
import { compareHistory, runArray, runChoice, runCustomerHandoff, runStopReport, runToolContext } from '../src/agent-controls/controls.ts'

const fail = (status, message) => Object.assign(new Error(message), {status})
const select = (value, allowed) => {
  if (!allowed.includes(value)) throw fail(400, 'Select a supported control value.')
  return value
}
const flag = value => select(value,[true,false])
const text = (value, max, optional = false) => {
  if (typeof value !== 'string' || value.length > max || (!optional && !value.trim())) throw fail(400, 'Enter valid text within the field limit.')
  return value.trim()
}
const handlers = {
  stop: (v, env) => runStopReport(select(v.steps,[1,2,3,4]), flag(v.early), flag(v.swatches), text(v.prompt,240), env),
  history: (v, env) => compareHistory(select(v.turns,[1,2,3,4]), text(v.followUp,240,true), flag(v.compare), env),
  customer: (v, env) => runCustomerHandoff(select(v.customer,['studio','archive']), text(v.request,240), select(v.priority,['routine','urgent']), env),
  choice: (v, env) => runChoice(text(v.request,240), flag(v.invalid), env),
  array: (v, env) => runArray(text(v.brief,640), flag(v.invalid), env),
  schedule: (v, env) => runToolContext(select(v.room,['press','bindery']), select(v.explicit,['','press','bindery']) || undefined, env),
}

export async function executeControl(scenario, body, gateway, signal) {
  if (!Object.hasOwn(handlers,scenario)) throw fail(404, 'Unknown agent control.')
  if (!body || typeof body !== 'object' || !body.values || typeof body.values !== 'object') throw fail(400,'Supply control values.')
  select(body.source,['service','gateway'])
  if (body.source === 'gateway' && !gateway) throw fail(503,'Set AI_GATEWAY_API_KEY on the local server, then restart it.')
  if (body.source === 'gateway' && body.values.invalid) throw fail(400,'Invalid sample responses use the fixture model.')
  try {
    return await handlers[scenario](body.values,{model:body.source==='gateway' ? gateway : undefined,signal})
  } catch (issue) {
    if (issue.status) throw issue
    if (signal.aborted) throw fail(504,'This run was interrupted or timed out.')
    if (NoObjectGeneratedError.isInstance(issue)) throw fail(422,'The SDK rejected the structured response. Adjust the request or fixture and retry.')
    if (APICallError.isInstance(issue) && issue.statusCode===429) throw fail(429,'The model rate limit was reached. Try again later.')
    throw fail(502,'The model could not complete this run. Check its tool and structured-output support, then retry.')
  }
}
