# Quality and evaluation records

The five quality demos share a browser-local IndexedDB record. Recording a run freezes its cases, results and UTC time. Replacing a dataset changes the editable draft used for future runs. Selecting a baseline or saving a revision updates other tabs through BroadcastChannel. The two starter runs use original pickup-desk examples and fixed illustrative dates.

## File formats

The dataset editor imports JSON Lines, a JSON array, a quality snapshot, or a named JSON export from the evaluation suite. Run history accepts the same formats. Dataset import replaces the draft only after all rows validate. Run import appends a snapshot and selects it. Exporting and reimporting the same snapshot selects the existing record. A different snapshot with a colliding run ID receives its own ID.

A JSONL file contains one case per line. Blank lines and a UTF-8 BOM are supported.

```jsonl
{"id":"dispatch","label":"Dispatch hours","group":"Hours","expected":"Open","actual":"open"}
{"id":"pickup","label":"Pickup hours","group":"Hours","expected":"Closed","actual":"Open"}
```

A quality snapshot contains `id`, `label`, `at` and an array named `cases`. A named evaluation-suite export contains `name`, `policy` and `rows`. Its case keys and tags become labels and groups. An optional `at`, `recordedAt` or `createdAt` must include a timezone. Runs without a supplied timestamp receive their import time. Files accept up to 500 cases and 1 MB. Repeated IDs and malformed records reject the whole import.

## Measurements

A case passes when the expected and observed answers match after trimming and lowercasing. Each chart uses the number of passing cases divided by all cases in its snapshot. The UTC time axis uses elapsed time between recorded runs. Failure share divides the category's mismatches by every mismatch in the selected run. The category change compares raw counts with the selected baseline.

For baseline comparisons, case IDs and normalized expected answers must agree. Added, removed and changed-target cases appear separately. A paired delta measures the change in pass rate over comparable cases. The drop rule applies only to runs at or after the baseline time and needs at least one comparable case. A run can trigger both the absolute floor and drop rule. An acknowledgment is tied to the run and triggered criteria.

## Browser verification and visual handoff

On December 2, 2026, Chromium opened each of the five light previews listed in the public component directory. The local cards were compared at 1360 px and 390 px. The five WebP covers in `public/previews` were generated exclusively from the local components. Every example, date fixture and label in this module is independently authored.

| Route | Public visual details and local implementation | Scope still open |
| --- | --- | --- |
| `eval-dataset` | Search precedes compact rows with name, category and result. Rows expand for actual and expected text. Import and export controls open below. | Hosted shared datasets and model execution. |
| `eval-run-history` | A large score sits above a dated sparkline and selectable prior-run rows. Selected case details and recording controls expand below. | Provider-run collection, account history and release identifiers. |
| `failure-clusters` | Ranked rows show failure share, compact orange bars and count change. A selected row reveals examples and supports a revised snapshot. | Semantic or model-generated topics and server-side aggregation. |
| `quality-trend` | Score and range precede the dated plot. Run rows contain UTC time, mismatches and pass rate. | Latency, cost and judge-score time series from live telemetry. |
| `quality-alerts` | Open count precedes editable threshold and baseline-drop rules, reasons and acknowledgments. | Recipient management, outbound notifications and background evaluation. |

Run `node --test src/observability/quality-data.test.ts` for parser and scoring coverage. Run `CHROMIUM_PATH=/path/to/chromium node src/observability/quality.browser.mjs` for the five real hash routes. Set `SMOKE_SITE_URL` to use a built site. The browser test uploads a malformed JSONL and a valid one, downloads JSONL, imports a named suite with a timezone offset, verifies snapshot deduplication, edits a revision in a second tab, checks original results, filters a timeline, persists an acknowledgment and reopens it. It also checks the card width on mobile.

## Public quality workflow checks

The public detail pages describe these remaining interactions alongside the verified behavior.

- JSONL import and export, editing and durable drafts work. The public grid also describes paste/drop/CSV input, a pinned new-case row, accepting a run answer, filtered execution and helpers for AI SDK evaluation and review-queue data. [Public eval-dataset description](https://www.aisdkagents.com/ai-components/eval-dataset)
- Selectable dated runs, baselines, regressions and changed targets already work. The public chart also supports pointer scrubbing and a run-specific scorecard drilldown. [Public eval-run-history description](https://www.aisdkagents.com/ai-components/eval-run-history)
- The current ranking shows the share of all mismatches and the count difference from baseline. The public view orders topics by historical change in failure share, exposes judge explanations and converts a topic into an evaluation set. [Public failure-clusters description](https://www.aisdkagents.com/ai-components/failure-clusters)
- The current chart shows timestamped exact-match results. The public trend also consumes sampled judge scores, buckets by day, shows retries and negative feedback, and relates score movements to deployment or prompt markers. [Public quality-trend description](https://www.aisdkagents.com/ai-components/quality-trend)
- The floor, paired drop and inbox acknowledgement flow are covered. Metric/window/recipient rules, replay over past days and the same rule check on a server remain open. [Public quality-alerts description](https://www.aisdkagents.com/ai-components/quality-alerts)
