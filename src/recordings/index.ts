import type { DemoEntry } from '../catalog-types'
import { RunLog, RequestLog, TraceViewer, RunReceipt } from './RunViews'
import { RateLimit } from './RateLimit'
export { RunLog, RequestLog, TraceViewer, RunReceipt, RateLimit }
export {StepReceipt} from './StepReceipt'
export {ProviderWindowTable} from './ProviderWindows'
export {sdkProviderWindows} from './provider-windows'
export type { RunRecord, Span } from './records'

export const recordingEntries: DemoEntry[] = [
  {id:'run-receipt',title:'Run receipt',description:'Price SDK steps, group expenses by tool and see how much caching saved.',Demo:RunReceipt,usage:"import { StepReceipt } from './recordings'\n\n<StepReceipt data={{steps: result.steps, rates}} />"},
  {id:'trace-viewer',title:'Trace timeline',description:'Inspect the waterfall, nested browser timings and selected span payloads.',Demo:TraceViewer,usage:"import { TraceViewer } from './recordings'\n\n<TraceViewer runs={recordings} />"},
  {id:'run-log',title:'Run ledger',description:'Filter recorded runs and inspect their waterfall alongside the results.',Demo:RunLog,usage:"import { RunLog } from './recordings'\n\n<RunLog runs={recordings} />"},
  {id:'request-log',title:'Provider requests',description:'Capture a browser request, inspect its HTTP exchange and export matching calls.',Demo:RequestLog,usage:"import { RequestLog } from './recordings'\n\n<RequestLog runs={recordings} />"},
  {id:'rate-limit-status',title:'Provider quotas',description:'Inspect request and token quotas, import response headers and follow retry windows.',Demo:RateLimit,usage:"import { ProviderWindowTable, sdkProviderWindows } from './recordings'\n\n<ProviderWindowTable windows={sdkProviderWindows(result, observedAt)} now={now} />"},
]
