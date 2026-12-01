# Conversation, operations and writing review

Chromium rendered the publicly displayed light thumbnail image for each of the 36 entries below and captured the corresponding Fieldwork demo at a 1440-pixel viewport. The images were inspected in paired groups. The [public component directory](https://www.aisdkagents.com/ai-components) provides the reference links, and [`inventory.json`](../../inventory.json) records the mapping. The comparison covers visible structure. Source thumbnails do not establish hidden interaction states or paid behavior. The local implementation, copy and styling follow Fieldwork conventions.

This pass added context search, a structured prompt review step, individual prose decisions, quick rewrite choices for an active selection and a saved instruction toggle. The operations demos now include scheduled and manual executions, spend trends, editable tool arguments, focused decision review and multiple connector states. The routes `prompt-input`, `context-window` and `message-queue` have a separate review.

| Fieldwork ID | Public thumbnail and local evidence | Remaining gap |
| --- | --- | --- |
| `chat-thread` | The public card shows a compact prompt and an answer with a metric table. The local thread separates author roles and provides a working follow-up composer. | No embedded structured answer/table in this demo. |
| `model-picker` | The card shows models with capacity, pricing and capability details alongside effort controls. The local model and effort selectors update the selected configuration. | Capacity, price and capability metadata in the choice list. |
| `starter-prompts` | The card groups starter tasks alongside their connected workspaces. The local suggestion buttons populate an editable draft. | Context-specific suggestions and connector categories. |
| `thinking-state` | The card shows a condensed status and an expanded step trail. The local disclosure reveals a three-step timeline that can advance to completion. | Elapsed duration, activity attachments and replay. |
| `knowledge-sources` | The card lists knowledge items alongside indexing progress. Local disclosures show source excerpts and destination links. | Indexing, failing source state and ingest actions in this route. |
| `attachments-tray` | The card shows file tiles with thumbnails and ready/uploading/error states. Local attachments can be added and removed with a count cap. | Thumbnail rendering, upload progress and sent-message tray. |
| `message-actions` | The card places a response action row inside the thread. Locally copy, edit, regenerate and rating actions follow the sample response. | Per-message inline presentation and additional actions. |
| `limit-reached` | The card previews several limit reasons with a pending request and recovery. The local notice shows a countdown and records a capacity request. | Reason-specific recovery and actual billing or credit changes. |
| `spend-breakdown` | The card shows a time-series chart and grouping controls. Fieldwork includes stacked daily totals with selectable period, workload or model grouping and drill-down totals. | Billing data, custom date ranges and user grouping. |
| `decision-inbox` | The card highlights one decision, risk context and structured inputs. The local inbox now focuses a request, shows impact and arguments, and supports navigation, approval, decline and history. | Server-provided requests and durable decisions. |
| `edit-before-run` | The card shows editable structured arguments and accept or deny actions. Fieldwork validates a text field, a select and a boolean alongside instructions, then records the submitted values or a decline. | Arbitrary schemas and actual tool dispatch. |
| `agent-run-tree` | The card shows nested runs with metrics and an expanded detail. Local nested disclosures expose duration, state and notes. | Token metrics, step-specific evidence and replay. |
| `schedule-card` | The card centers the next occurrence, run history, pause and manual run. Fieldwork now computes the next calendar day for the configured zone and shows local history with a manual run entry. | Background execution, persistent history and daylight-saving gap policy. |
| `connector-sync` | The card shows multiple sources with per-source status and reconnect. Fieldwork presents independent retry and sync states and aggregate indexed totals, with an action to sync all. | Account reauthorization and live indexing. |
| `test-run-result` | The card surfaces expected/actual differences and suites. The local list filters failures and discloses details and timings. | Suite grouping, structured assertions and rerun/fix actions. |
| `file-diff` | The card shows several file sections and contextual code. The local single-file view shows insertions/removals with an optional context toggle. | Multi-file summaries, line numbers and per-file copy. |
| `mode-switcher` | The card binds mode choice to a composer and request parameters. Local mode controls update descriptions and declared capabilities. | Composer integration and permission enforcement. |
| `mention-menu` | The card groups file, document, person and tool choices near a draft. Local menu searches names and inserts results by mouse or keyboard. | Grouped sections, additional entity types and connection status. |
| `slash-command-menu` | The card groups recent, agent and chat commands. Local options insert a command and show argument syntax. | Recency, command sections and execution. |
| `context-picker` | The card includes a document and page search with selection and token budgeting. Local search now filters name/type while keeping selection totals. | Host document discovery, paging and inline composer chips. |
| `prompt-enhancer` | The card shows a proposal before applying it to the input. Local preview now allows use, discard or later restoration of the original. | Model-backed rewrite and cancellation of in-flight work. |
| `agent-mention` | The card shows availability and assignments with agent and person choices. The local keyboard menu lists available and disabled busy agents. | Live assignment changes and people suggestions in the same picker. |
| `ai-answer` | The card combines an answer, citation cards and follow-up actions. Local inline citations expose source excerpts. | Stream/error states, standalone source rail and answer action integration. |
| `message-branches` | The card shows nested version choices and provenance. Local previous/next controls change a single response version. | Multi-level tree and model provenance. |
| `code-block` | The card shows file metadata, highlighting, partial folds and marked lines. Local code highlights a TypeScript excerpt with copy and fold. | Filename, marked lines, partial folds and incremental stream. |
| `interrupted-reply` | The card shows interrupted text with multiple stop reasons. The local reply retains its prefix and resumes it as a local example. | Additional stop reasons and resumable remote streaming. |
| `model-unavailable` | The card shows reason-specific model retry and cooldown. The local demo chooses and applies a fallback model. | Reason variants, timed retry and provider error integration. |
| `report-output` | The card pairs response context with reason choices. The local form selects a category, records notes and confirms local submission. | Modal presentation, finer reason hierarchy and review backend. |
| `model-compare` | The card compares parallel outputs with latency and cost. The local demo displays latency and records a response preference. | Cost display, streaming, partial failures and model rerun. |
| `follow-up-suggestions` | The card follows an answer with clickable prompts and a freeform follow-up field. Local suggestions append to the transcript. | Freeform input and generated assistant reply in this route. |
| `document-history` | The card shows a revision rail and diff before restore. Local snapshots support comparison, restore and undo. | Timestamp/author attribution and persisted revision history. |
| `prose-diff` | The card has tracked text and controls to choose a change. Local word-level review now supports previous/next, per-change or whole-passage decisions and undo. | Streamed proposals and rich-text formatting. |
| `selection-actions` | The card shows a floating action strip for a highlighted answer passage. Local selection reveals rule rewrites and supports preview, discard, apply and undo. | Floating toolbar and ask/explain/quote forwarding into chat. |
| `inline-prompt` | The card shows a text instruction with quick rewrite choices for a passage. Local selected text now offers quick rule choices beside the instruction input. | Cursor-anchored rich editor popover and model execution. |
| `ghost-completion` | The card shows muted continuation text and keyboard hints. Local continuation is visible in the editor and accepts Tab or dismisses on Escape. | One-word acceptance and a model-backed suggestion stream. |
| `custom-instructions` | The card shows an enabled toggle, freeform guidance and an example. The local settings now persist an enabled toggle alongside tone, audience, format and guidance. | Account-level preference synchronization and integration with server-side prompts. |

## Reproduce local checks

```sh
CHROMIUM_PATH=/usr/bin/chromium node src/components/operations.browser.mjs
CHROMIUM_PATH=/usr/bin/chromium node src/writing/writing.browser.mjs
```

The operations suite fixes the browser clock, then checks next occurrence across time zones, manual run history, spend grouping, structured submissions, decision navigation and connector retry. The writing suite exercises draft revision and selection behavior. Both verify mobile widths.
