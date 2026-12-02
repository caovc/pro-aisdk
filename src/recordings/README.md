# Run recordings

Request log, trace timeline and run ledger share the latest 30 browser captures in per-tab session storage. **Record gallery request** sends a same-origin GET for the project's small JSON document on both Pages and localhost. The browser records status, selected response headers, normalized JSON body, and elapsed times for receiving headers and reading the body. Reloading the tab preserves captures. The file contains no account or model data. [Gallery document](../../public/recordings/dispatch.json)

On localhost, start `npm run dev:api` and `npm run dev` and use **Record local API** or **Send local HTTP request**. The existing chat server serves a credential-free diagnostic endpoint under its existing proxy. Two requests per five-second window are accepted. The next receives HTTP 429 and a `Retry-After` header. **Retry when ready** runs one additional request after the window expires. The service holds its quota in process memory. [HTTP service](../../server/recording-diagnostics.mjs)

| Route | Browser acceptance | Remaining integration |
| --- | --- | --- |
| `run-receipt` | FW-217 exports 3,382 tokens. Import an AI SDK `usage` result or Gateway spend row. Uncached input, cache reads, cache writes, non-reasoning output and reasoning tokens partition the totals. Export preserves the counts and supplied USD charge. A missing price displays as unreported. | Automatic retrieval from authenticated provider billing and audit against invoices. |
| `trace-viewer` | Open a captured GET, select its nested receive/decode steps and switch input/output. The aligned tracks and lower inspector show actual timings, selected headers and decoded response fields. | Distributed spans across services, OTLP import and media attachments. |
| `run-log` | Search, filter and sort recorded and sample runs. Select a row to open its span details in the adjacent desktop pane. On a phone the inspector follows the list. Reload preserves captured runs in the same tab. | Account-level persistence, pagination and retention across devices. |
| `request-log` | Capture the gallery document, switch Request/Response, filter by provider or HTTP failure, and export the selected exchanges. The diagnostic HTTP 429 includes its retry header. Only approved headers and fields from the two project-owned response schemas enter the record. | Capturing arbitrary provider operations, server audit retention and pagination. |
| `rate-limit-status` | Inspect sample states, advance controlled time or paste headers into a snapshot. Request and token counters accept zero remaining. Actual localhost HTTP 429 locks sending until the retry time and supports a single queued retry. | Account provider headers must be supplied by the user. Multi-instance enforcement needs shared state. |

The five public light previews and five local routes were compared in Chromium at desktop size. The local pages were also checked at 390px. Reference artwork stays out of the repository. [Visual review](../../docs/visual/families/operations.md)

Run `node --test src/recordings/records.test.ts server/recording-diagnostics.test.mjs server/chat.test.mjs`. The standard `tests/browser.mjs` gallery smoke includes the actual file capture, exported receipt, reload, trace tree, header snapshot and localhost 429 → queued retry → 200 workflow. [Browser acceptance](../../tests/recordings.mjs)
