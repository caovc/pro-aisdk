# Run recordings

The recording views accept an array of RunRecord objects (see records.ts). Prices and provider names are illustrative. Each route works on Pages using local records. The quota demo uses a controlled clock measured in seconds.

| Route | Acceptance check | Remaining integration |
| --- | --- | --- |
| run-receipt | Select FW-217 and download its JSON receipt. It accounts for 3,382 tokens over two calls. | Provider billing, cache/reasoning token categories and provider-reported costs. |
| trace-viewer | The first failed span is initially selected. Select another step to inspect its timestamps and outcome. | Live tracing and hierarchy from a tracing backend. |
| run-log | Filter by outcome and task, sort by duration, and expand a run to inspect its steps. | Server pagination, retention and a durable authenticated log source. |
| request-log | Select Linden and filter to errors to reveal the HTTP 429 call and export matching requests. | Live provider request metadata, pagination and server-side redaction. |
| rate-limit-status | Exhaust a token or request limit and advance the clock 60 seconds to free the window. Quotas are independent by provider. | Provider header ingestion and distributed enforcement. |

Three Node tests exercise receipt math and quota boundaries. The site's Playwright suite includes these five browser flows in tests/recordings.mjs.
