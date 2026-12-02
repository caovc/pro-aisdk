# Approval, research and context workflows

Compared the public Chromium detail descriptions and visible catalog thumbnails. The public detail previews displayed loading placeholders or interaction gates during capture. The thumbnails supplied the visible workflow anatomy. All four local examples use original fixtures and copy.

| Local ID | Observed preview and local behavior | Remaining integration work | Public reference |
| --- | --- | --- | --- |
| `ai-workflow-basic` | URL field and start action. The local form accepts bundled URL samples and exposes a load, page-structure and summary stage with pause, resume and cancel. | Live scrape and model analysis, authenticated data access and durable workflow execution. | [Workflow - URL Analysis](https://www.aisdkagents.com/patterns/ai-workflow-basic) |
| `agent-agent-workflow` | Distinct input, research, expansion, synthesis and result regions. The local chain ranks sample sources and respects the configured source cap before passing findings through each stage. | Configurable model/tool settings, real retrieval, production traces and persisted outputs. | [Research Agent Chain](https://www.aisdkagents.com/patterns/agent-agent-workflow) |
| `eve-approval-operations-agent` | Policy list and one exact pending operation with approve and deny. The local demo persists approval across reload in its browser tab and implements always, first approval, threshold and workspace checks. | Authenticated tenant boundary, authoritative session state, durable execution, retries and audit storage. | [Eve Approval-Gated Operations Agent](https://www.aisdkagents.com/patterns/eve-approval-operations-agent) |
| `ai-human-in-the-loop-agentic-context-builder` | Project request, website analysis receipt and context continuation. The local demo prefills the sample facts, pauses for missing input, preserves edits when paused and builds an editable profile. | Website research, model-generated questions, persistent context and multi-agent reuse. | [HIL Agentic Context Builder](https://www.aisdkagents.com/patterns/ai-human-in-the-loop-agentic-context-builder) |

To verify the routes, run `CHROMIUM_PATH=/usr/bin/chromium node src/approval-workflows/approval-workflows.browser.mjs`. Set `SMOKE_SITE_URL` to a served production build to exercise its compiled assets.
