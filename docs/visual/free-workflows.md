# Workflow DevKit previews

The five free pattern guides pair their MIT registry download with an independent local preview. The lanes render the topology shown in the public catalog. Visiting an individual stage reveals its recorded output, and the ordered trace shows each transition. The preview uses original fixture data and deterministic browser logic.

| Local route | Public graph | Local interaction and expected output | Public source |
| --- | --- | --- | --- |
| `free-wdk-workflows-evaluator-workflow` | Draft, evaluation, quality gate and an upper optimization loop linked back to evaluation. | The diagram opens above the form and highlights the loop outcome. Run the incomplete glossary sample to see both scores, or include all terms from the start to skip revision. Each node opens its evidence. | [Evaluator Workflow Pattern](https://www.aisdkagents.com/patterns/wdk-workflows-evaluator-workflow) |
| `free-wdk-workflows-orchestrator-worfklow` | A coordinator fans the plan out to create, modify and remove workers and then joins the results. | Follow the separate connections from the coordinator to each worker and the shared handoff. Only assigned workers run, their outputs overlap, and unclassified lines request clarification. Click a worker to inspect its proposals. | [Orchestrator-Worker Workflow Pattern](https://www.aisdkagents.com/patterns/wdk-workflows-orchestrator-worfklow) |
| `free-wdk-workflows-parallel-worfklow` | Independent specialists review the same input before an aggregate summary. | The starting node connects to three reviewers and their outputs converge before the handoff. Edit the snippet to run concurrent local checks and inspect the separate findings. | [Parallel Review Workflow Pattern](https://www.aisdkagents.com/patterns/wdk-workflows-parallel-worfklow) |
| `free-wdk-workflows-routing-worfklow` | A classifier chooses one of three specialized handlers. | The classifier connects to three handlers that lead to the same result node. Ask a general, refund or upload question to see a single active route and two skipped routes. The reply adapts to query length. | [Routing Workflow Pattern](https://www.aisdkagents.com/patterns/wdk-workflows-routing-worfklow) |
| `free-wdk-workflows-sequential-worfklow` | A linear draft and assessment path branches to a correction when the quality gate fails. | The diagram connects the gate to an upper revision path and back to inspection. Run with and without an initial registration instruction to see the loop run or skip. Stop an active run and start over. | [Sequential Workflow Pattern](https://www.aisdkagents.com/patterns/wdk-workflows-sequential-worfklow) |

The browser traces cover topology and transitions. The licensed packages still require separate Workflow DevKit runtime validation with a provider in a compatible project. The current orchestrator package targets `workflows/evaluator-workflow.ts` despite exporting `orchestratorWorkflow`. This target also appears in the evaluator package, so their download metadata should be checked before installing both into one project.

The desktop and 390 px Chromium comparison checked the evaluator loop, coordinator fan-out, three parallel reviews, three conditional routes and sequential revision branch. All five local diagrams open above their editable forms and include zoom, fit and view locking. Zoom scales the nodes while leaving the toolbar and page layout fixed. Drag empty canvas space with a mouse, focus the canvas and use the arrow keys, or swipe on mobile to pan a magnified diagram. Fit returns the full diagram to view. Lock pauses panning, zoom and node selection while the workflow form stays available. Narrow layouts stack node cards, keep the controls in reach and show node descriptions in the inspector. The public designs use a larger canvas and icon-only controls.

Run the focused acceptance test from the repository root.

```sh
CHROMIUM_PATH="$(command -v chromium)" node src/free-blocks/previews/workflows.browser.mjs
```

The test runs on an ephemeral local Vite server by default. To exercise a production build, point `SMOKE_SITE_URL` at the served build. The test checks every workflow's sample execution, pan, zoom, fit, lock and node availability on desktop and its touch controls and overflow at 390 px.

## Self-hosted worker

Each pattern also has a **Self-hosted workflow worker** panel. On a local checkout, start the two processes below in separate terminals. Open the local Vite site, edit the example inputs, expand the panel and choose **Start worker run**.

```sh
node server/workflow-runs.mjs
npm run dev
```

The loopback API runs on port 4319 through Vite’s same-origin proxy. The five examples use the same SQLite job queue as the graph editor. The default database is `~/.local/share/fieldwork/workflow-runs.sqlite`. Set `FIELDWORK_RUN_DB` to choose another persistent file. Static Pages provides the browser runner and local startup instructions.

Each run captures its submitted inputs. Use its link or ID to inspect or control it from another browser connected to that local service. Closing the page leaves the job running. Pause preserves pending work. Cancel stops pending stages and persists that terminal state. SQLite commits each local output with its per-visit stage receipt. Replaying a submitted run ID or retrying a rolled-back stage preserves committed outputs. A revision loop has separate receipts for its first and second checks. Operators can repair a storage failure and select **Retry stage**. The worker resumes eligible jobs when restarted with the same database.

| Example | Verified worker outcomes |
| --- | --- |
| Evaluator | An interrupted HTTP submission was retrieved by the same ID. A French translation paused in a desktop session and resumed from its link in a fresh mobile browser after the desktop tab closed. Both glossary scores and the final translation persisted. |
| Orchestrator | Create and archive workers received assignments, the update worker was skipped, and the final handoff retained the request for clarification. |
| Parallel review | The three local reviewers produced separate receipts before the handoff. A second run was restored by ID in another browser and cancelled. Reloading the first browser retained cancellation and showed no final output. |
| Router | An upload question selected technical support and skipped the refund and general handlers. The default refund route was checked against the browser model separately. |
| Sequential | The initial draft failed the registration check and a revised draft passed. A worker process was killed and restarted on its original database. A deliberately failed SQLite output commit was retried twice and each finished stage still had exactly one output. |

Run the worker tests with Node 24 and Chromium.

```sh
node --test server/wdk-queue.test.mjs server/workflow-runs.test.mjs
npm run build -- --base /pro-aisdk/
CHROMIUM_PATH="$(command -v chromium)" node src/free-blocks/previews/workflows-worker.browser.mjs
```

The comparison used the five public 960 × 600 thumbnails linked from the catalog. The local canvas uses a top-left title, dotted background, compact stage cards with separate title/content/status bands and fit/lock icons. The desktop controls run along the lower edge. Narrow screens stack the stages for touch interaction. The original uses a vertical toolbar, longer curved connections and different labels. Worker controls and receipts appear below the diagram in a separate expandable panel.

Hosted Workflow DevKit execution, distributed scheduling, real model calls and external tool side effects require a separately configured compatible deployment. The tests cover the independent local worker and transactional SQLite outputs. Third-party APIs, provider billing and delivery guarantees have no live acceptance evidence here.
