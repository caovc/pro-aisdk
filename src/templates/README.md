# Template implementation notes

The public template directory displayed four products on 2026-12-02. Five mapped browser demos cover parts of the advertised workflows. The public directory, product names and links identify the scope of the comparison. All demo code, example documents, suggested replies and layout are original. [Public directory](https://www.aisdkagents.com/templates)

| Public product | Demo route | Exercised locally | Remaining work |
| --- | --- | --- | --- |
| [Ecommerce Multi-Agent](https://www.aisdkagents.com/templates/ecommerce-sub-agent-template) | `#supply-shop` | Ask about products by activity and budget, inspect original product imagery and details, change quantities and export an estimate | Connect a product service, run agent tools and stream order artifacts |
| [Sub Agent Starter](https://www.aisdkagents.com/templates/sub-agent-starter) | `#dispatch-room` | Run an optional parallel source check, pause, retry a sample interruption, review and export all artifacts | Provider-backed delegation, streamed tool events and error recovery |
| [AI SDK Agent Platform](https://www.aisdkagents.com/templates/ai-agent-platform) | `#knowledge-workbench` | Create and configure agents, index local documents, restrict searchable sources, test answers and open cited sentences | Authenticated administration, background ingestion, embeddings, provider generation, vector retrieval and deployment |
| [Multi Tenant Better Auth Chat](https://www.aisdkagents.com/templates/better-auth-postgres) | `#team-chat` | Create local display profiles, switch workspaces, edit per-reply Markdown or JSON artifacts, copy or download the exact contents, and export conversations | Authenticated tenancy, cross-device storage, resumable generation and hosted artifacts |

Support desk is a second, adjacent example for Sub Agent Starter, with handbook-based replies and case resolution. Two additional original demos provide an editable research brief and an editorial Markdown workflow. [Public visual evidence and gaps](../../docs/visual/families/templates.md) Suggestions come from local fixtures and browser logic. Team chat saves conversations and their attached artifacts together, retaining the original guest storage key and separate keys for additional local profiles. The knowledge workbench saves source documents, agent settings and the selected agent to browser storage. Each agent’s test transcript lasts for the mounted session. The other templates retain state for the lifetime of the mounted demo.

## Acceptance checks for the next change

| Route | Check |
| --- | --- |
| `#supply-shop` | Select drawing supplies, add a field atlas and prepare an estimate. Confirm a total of $18. Reduce the quantity and check that the old estimate clears. |
| `#dispatch-room` | Run the planner, then the writer. Enter a decision, run the reviewer, and export the handoff. |
| `#knowledge-workbench` | Index a three-sentence document. Create an agent that can search it, disable the handbook, select quoted evidence and set a custom fallback. Ask a handbook-only question, then reload at 390 px, switch to Test chat and retrieve a phrase from the uploaded source. Open the highlighted citation, then switch agents and inspect the independent transcript. |
| `#team-chat` | In Print studio, send a message, open the reply attachment, and edit, copy and download its Markdown. Switch workspace and profile, then reload and reopen the edited artifact. At 390 px, close the inspector to return to chat. Send a request mentioning JSON and check that its attachment contains the workspace and request. |
| `#research-notebook` | Select a source, suggest a finding, edit it, add it to the brief and inspect the citation in the download. |
| `#support-desk` | Draft a reply, switch cases and return. Check the draft persists, resolve the case and reopen it. |
| `#editorial-studio` | Select Field report, edit a section title and create a manuscript. Verify the downloaded Markdown contains the edited heading. |

Run `node src/templates/browser-check.mjs http://localhost:4197` against the gallery to reproduce the seven browser workflows. The production-build checks inspect downloaded estimates, branching handoffs and manuscript files, verify original passages and isolated local profile histories, and check the 390 px viewport. Supply artwork is original synthetic product photography generated for this project. The four independent crops share a 30 KB WebP image.
