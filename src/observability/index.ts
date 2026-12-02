import type { DemoEntry } from '../catalog-types'
import { NotificationCenter, NotificationPreferences, QuietHours } from './notifications'
import { EvalDataset, EvalRunHistory, FailureClusters, QualityAlerts, QualityTrend } from './quality'
import { AuditLog, RunEstimate } from './workspace'
import './observability.css'

export { AuditLog, EvalDataset, EvalRunHistory, FailureClusters, NotificationCenter, NotificationPreferences, QualityAlerts, QualityTrend, QuietHours, RunEstimate }

export const telemetryEntries: DemoEntry[] = [
  { id: 'eval-dataset', title: 'Evaluation dataset', description: 'Import JSON Lines, edit exact-match cases, and export a reusable dataset.', Demo: EvalDataset, usage: 'import { EvalDataset } from "./observability"\n\n<EvalDataset />\n\n// Dataset changes persist in IndexedDB and feed the quality run recorder.' },
  { id: 'eval-run-history', title: 'Evaluation run history', description: 'Evaluate editable test answers, save a snapshot, and compare it with earlier runs.', Demo: EvalRunHistory, usage: 'import { EvalRunHistory } from "./observability"\n\n<EvalRunHistory />\n\n// Record or import timestamped snapshots. A shared baseline pairs cases by ID and expected text.' },
  { id: 'failure-clusters', title: 'Failure clusters', description: 'Change observed answers and inspect how mismatches group by category.', Demo: FailureClusters, usage: 'import { FailureClusters } from "./observability"\n\n<FailureClusters />\n\n// Select a recorded run and save a revised snapshot after correcting observed answers.' },
  { id: 'quality-trend', title: 'Quality trend', description: 'Compare measured pass rates across a selected range of evaluation runs.', Demo: QualityTrend, usage: 'import { QualityTrend } from "./observability"\n\n<QualityTrend />\n\n// The date axis uses recorded UTC timestamps. Each point shows the exact-match pass rate.' },
  { id: 'quality-alerts', title: 'Quality alerts', description: 'Set a pass-rate threshold, then acknowledge or reopen each matching alert.', Demo: QualityAlerts, usage: 'import { QualityAlerts } from "./observability"\n\n<QualityAlerts />\n\n// Absolute rate and paired baseline-drop rules share browser storage with run history.' },
  { id: 'audit-log', title: 'Audit log', description: 'Record a sample workspace event, filter the event log, and export the results.', Demo: AuditLog, usage: 'import { AuditLog } from "./observability"\n\n<AuditLog />\n\n// Device-local audit entries persist and can trigger workspace notifications.' },
  { id: 'run-estimate', title: 'Run cost estimate', description: 'Adjust input and output token counts, per-million rates, and run volume to calculate an estimate.', Demo: RunEstimate, usage: 'import { RunEstimate } from "./observability"\n\n<RunEstimate />\n\n// Supply your provider rates and expected token volume. Estimates exclude other charges.' },
  { id: 'notification-center', title: 'Notification center', description: 'Inspect notifications, mark read state, and archive or restore workspace events.', Demo: NotificationCenter, usage: 'import { NotificationCenter } from "./observability"\n\n<NotificationCenter />\n\n// Quality and audit events route through shared preferences and quiet hours. Inbox state persists in IndexedDB.' },
  { id: 'notification-preferences', title: 'Notification preferences', description: 'Choose per-event delivery channels and preview the routing decision.', Demo: NotificationPreferences, usage: 'import { NotificationPreferences } from "./observability"\n\n<NotificationPreferences />\n\n// In-app delivery runs locally. External channel handoffs are retained in the outbox.' },
  { id: 'quiet-hours', title: 'Quiet hours', description: 'Schedule weekday and overnight quiet windows in an IANA timezone and control held events.', Demo: QuietHours, usage: 'import { QuietHours } from "./observability"\n\n<QuietHours />\n\n// Weekly windows and priority overrides use the same persisted queue as the inbox.' },
]
