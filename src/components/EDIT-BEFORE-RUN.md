# Review before running

The edit screen proposes a call to the library’s own `save_review_draft` tool. A requester can change the feedback source, destination, quote permission and multiline body. The form validates input and shows the exact proposal before publication to a shared library. The same source and destination appear in the reviewer’s queue and in the saved document. [Edit screen](https://caovc.github.io/pro-aisdk/#edit-before-run) · [Review queue](https://caovc.github.io/pro-aisdk/#approval-queue)

## Storage and execution

In the Pages demo, accepting the edit creates an IndexedDB request. Open **Edited device requests** on the approval queue to approve or decline. Approval records the decision and document in one transaction. A saved document contains the exact body, source, destination and quote policy. A decline creates a receipt without a document.

With a Commonroom workspace service, enable **Request shared workspace review**, submit the edited values, choose a library and select **Request shared approval**. Open **Shared approvals** on the queue in another signed-in session to review that request. Readers can inspect the proposed arguments and saved documents. Editors and owners can submit or decide. The service checks the finite argument schema, trims source and instructions, and rejects mismatched subjects, invalid destinations, unknown properties, and conflicting request-key reuse. Its SQLite transaction applies the reviewed arguments and records the decision atomically. Existing title-only review requests continue to work.

The source field identifies the origin supplied by the requester. The quote option and routing destination are saved as document metadata. Reading an external feedback system, generating a response from that system or initiating an external financial transaction requires a separate integration.

## Visual and browser verification

Chromium rendered the public catalog thumbnail and the production build at 1360 × 920 and 390 × 844. The reference pairs a compact tool heading with labels and editable values on two columns, a switch, and a decision footer. This edition uses original document fields, a multiline editor, an additional restore action and an optional workspace-review switch. The repository cover is a local browser capture. [Public reference](https://www.aisdkagents.com/ai-components/edit-before-run)

Run `node --test server/tool-confirmations.test.mjs` to verify the shared tool contract and transaction behavior. With a local production preview, set `SMOKE_SITE_URL` to its full base path and `CHROMIUM_PATH` if using system Chromium, then run `node src/components/edited-run.browser.mjs`. The test starts a real SQLite-backed service on an ephemeral port and uses independent owner, editor and reader browser sessions. It also verifies the static device path, route changes, rejection of invalid and replaced arguments, role enforcement, duplicate approvals, and the saved document’s actual text.
