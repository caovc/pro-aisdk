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
