# Billing UI

The four components share the subscription module's USD prices and UTC calendar. Invoice history and usage meter read the same transactional IndexedDB record across tabs. The paywall shows usage from the latest imported month. Estimates and feature previews stay on this browser. With IndexedDB unavailable, updates stay in tab memory. All workflows run on static Pages. [Visual review](../../docs/visual/families/billing.md)

## Import a usage statement

Open **Import usage records** in Invoice history or Usage meter. Choose AI SDK results, Gateway spend reports with `results`, a JSON array, or JSONL. A saved usage receipt from the Run receipt component is also supported. A timestamp with an offset is grouped by its UTC month. Undated rows use the date shown in the import form.

```json
{"response":{"id":"studio-007","modelId":"Studio","timestamp":"2026-04-19T10:20:00Z"},"usage":{"inputTokens":800,"outputTokens":120},"providerMetadata":{"gateway":{"cost":"0.004"}}}
```

The browser retains up to 2,000 records. The upload limit is 1 MiB. Imports use `response.id` or `id` when present. Re-importing the same data counts it once. Matching rows can supply a previously missing cost. Conflicting measures for an existing ID reject the entire batch. Anonymous report rows use a digest of their fields and their occurrence within a file. Supply stable IDs to distinguish separate identical anonymous rows across different files. [Usage parser and ledger](usage-ledger.ts)

Charges are stored in millionths of a US dollar and summed before rounding once to cents for the monthly total. An unpriced event still counts toward token usage. Its month shows the known subtotal and cannot be reconciled until all its charges are supplied. Compare a statement total to mark the month reconciled. Additional events invalidate a previous comparison. Download the monthly JSON for record-level data and re-import, or expand **Printable statement** for a PDF with model totals and reconciliation status.

## Acceptance

| Route | Verified workflow | Remaining service integration |
| --- | --- | --- |
| `#checkout-summary` | Three monthly seats with STUDIO15 produced $56.12 after credit and the sample tax. Reviewed estimates survive reload. The downloaded quote retains cadence, applied adjustments and integer-cent totals. | Tax jurisdictions, validated promotions and payment collection. |
| `#upgrade-paywall` | An imported November total replaces the sample usage. The preview keeps the research brief, cadence, seat count, feature access and completed review across reload. Restoring the gate requires preview access again. | Account entitlements, model execution and payment authorization. |
| `#invoice-history` | Settled a failed sample invoice and reloaded with one invoice still due. Concurrent imports from two tabs combined into two April records. Re-import, conflict handling, reconciliation and PDF/JSON readback were verified. | Direct provider billing feeds, multi-device journals and official invoices. |
| `#usage-meter` | April’s 83,000 actual imported tokens used 3,000 credits. November’s 110,001 tokens exceeded the base allowance plus credits by 10,001. Both months restored after reload. Sample scenarios and the local upgrade preview remain available. | Real-time provider event delivery, monetary credits and server-enforced quotas. |

Run `node --test src/billing-ui/model.test.ts` for six accounting and parser tests. With a production gallery available, run `CHROMIUM_PATH=/usr/bin/chromium node src/billing-ui/billing.browser.mjs http://localhost:4173/` for two-tab workflows and 390px layout checks. [Browser tests](billing.browser.mjs)
