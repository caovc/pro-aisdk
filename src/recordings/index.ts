import type { DemoEntry } from '../catalog-types'
import { RunLog, RequestLog, TraceViewer, RunReceipt } from './RunViews'
import { RateLimit } from './RateLimit'
export { RunLog, RequestLog, TraceViewer, RunReceipt, RateLimit }
export type { RunRecord, Span } from './records'

export const recordingEntries: DemoEntry[] = [
  {id:'run-receipt',title:'Run receipt',description:'Inspect per-call costs and export a receipt for a recorded run.',Demo:RunReceipt,usage:"import { RunReceipt } from './recordings'\n\n<RunReceipt runs={recordings} />"},
  {id:'trace-viewer',title:'Trace timeline',description:'Inspect individual span timings and locate the first failed request.',Demo:TraceViewer,usage:"import { TraceViewer } from './recordings'\n\n<TraceViewer runs={recordings} />"},
  {id:'run-log',title:'Run ledger',description:'Find runs by task or outcome, compare their durations and inspect the executed steps.',Demo:RunLog,usage:"import { RunLog } from './recordings'\n\n<RunLog runs={recordings} />"},
  {id:'request-log',title:'Provider requests',description:'Filter captured calls by provider or error and export the matching requests.',Demo:RequestLog,usage:"import { RequestLog } from './recordings'\n\n<RequestLog runs={recordings} />"},
  {id:'rate-limit-status',title:'Provider quotas',description:'Exercise request and token limits with a controllable rolling-window clock.',Demo:RateLimit,usage:"import { RateLimit } from './recordings'\n\n<RateLimit />"},
]
