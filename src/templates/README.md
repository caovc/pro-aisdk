# Template implementation notes

The public template directory displayed four products on 2026-12-02. Five mapped browser demos cover parts of the advertised workflows. The public directory, product names and links identify the scope of the comparison. All demo code, example documents, suggested replies and layout are original. [Public directory](https://www.aisdkagents.com/templates)

| Public product | Demo route | Exercised locally | Remaining work |
| --- | --- | --- | --- |
| [Ecommerce Multi-Agent](https://www.aisdkagents.com/templates/ecommerce-sub-agent-template) | `#supply-shop` | Filter a catalog, add and remove quantities, prepare and export a supply estimate | Connect a product service, run agent tools and stream order artifacts |
| [Sub Agent Starter](https://www.aisdkagents.com/templates/sub-agent-starter) | `#dispatch-room` | Send a brief through three stages, review the draft and export the handoff | Provider-backed delegation, streamed tool events and error recovery |
| [AI SDK Agent Platform](https://www.aisdkagents.com/templates/ai-agent-platform) | `#knowledge-workbench` | Import text, index named documents and retrieve sentence-level matches with source attribution | Account and agent management, durable ingestion, embeddings, vector retrieval and deployment |
| [Multi Tenant Better Auth Chat](https://www.aisdkagents.com/templates/better-auth-postgres) | `#team-chat` | Create conversations, switch local workspaces, restore browser history and export a transcript | Authenticated tenancy, role enforcement, server persistence, resumable generation and managed artifacts |

Support desk is a second, adjacent example for Sub Agent Starter, with handbook-based replies and case resolution. Two additional original demos provide an editable research brief and an editorial Markdown workflow. [Public visual evidence and gaps](../../docs/visual/families/templates.md) Suggestions come from local fixtures and browser logic. Team chat persists to a versioned localStorage key. Other templates retain state for the lifetime of the mounted demo.

## Acceptance checks for the next change

| Route | Check |
| --- | --- |
| `#supply-shop` | Select drawing supplies, add a field atlas and prepare an estimate. Confirm a total of $18. Reduce the quantity and check that the old estimate clears. |
| `#dispatch-room` | Run the planner, then the writer. Enter a decision, run the reviewer, and export the handoff. |
| `#knowledge-workbench` | Index a named document with a distinctive sentence. Query a word from that sentence and check the source label. |
| `#team-chat` | Send a message in Print studio, switch to Reading room and verify the separate list. Reload and check the original conversation. |
| `#research-notebook` | Select a source, suggest a finding, edit it, add it to the brief and inspect the citation in the download. |
| `#support-desk` | Draft a reply, switch cases and return. Check the draft persists, resolve the case and reopen it. |
| `#editorial-studio` | Select Field report, edit a section title and create a manuscript. Verify the downloaded Markdown contains the edited heading. |

Playwright with Chromium exercised all seven workflows in an isolated React harness on 2026-12-02. The check read the contents of two downloaded Markdown files and verified a 360 px viewport with no horizontal overflow. Hosted Pages and complete production backend behavior require separate checks.
