# Workflow DevKit previews

The five free pattern guides pair their MIT registry download with an independent local preview. The lanes render the topology shown in the public catalog. Visiting an individual stage reveals its recorded output, and the ordered trace shows each transition. The preview uses original fixture data and deterministic browser logic.

| Local route | Public graph | Local interaction and expected output | Public source |
| --- | --- | --- | --- |
| `free-wdk-workflows-evaluator-workflow` | Draft, evaluation, quality gate and an upper optimization loop linked back to evaluation. | The diagram opens above the controls and highlights the loop outcome. Run the incomplete glossary sample to see both scores, or include all terms from the start to skip revision. Each diagram node opens its evidence. | [Evaluator Workflow Pattern](https://www.aisdkagents.com/patterns/wdk-workflows-evaluator-workflow) |
| `free-wdk-workflows-orchestrator-worfklow` | A coordinator fans the plan out to create, modify and remove workers and then joins the results. | The diagram opens above the work request with separate wires to each worker and a shared handoff. Only assigned workers run, their outputs overlap, and unclassified lines request clarification. Click a worker to inspect its proposals. | [Orchestrator-Worker Workflow Pattern](https://www.aisdkagents.com/patterns/wdk-workflows-orchestrator-worfklow) |
| `free-wdk-workflows-parallel-worfklow` | Independent specialists review the same input before an aggregate summary. | Edit the snippet. Three local checks run concurrently, report separate findings, and finish before the summary stage. | [Parallel Review Workflow Pattern](https://www.aisdkagents.com/patterns/wdk-workflows-parallel-worfklow) |
| `free-wdk-workflows-routing-worfklow` | A classifier chooses one of three specialized handlers. | Ask a general question or include refund or upload language. The classification routes to one handler, marks other handlers skipped and adapts the response to query length. | [Routing Workflow Pattern](https://www.aisdkagents.com/patterns/wdk-workflows-routing-worfklow) |
| `free-wdk-workflows-sequential-worfklow` | A linear draft and assessment path branches to a correction when the quality gate fails. | Run the event brief with and without an initial registration instruction. The gate either triggers revision followed by a second check or skips revision. Stop an active run and start over. | [Sequential Workflow Pattern](https://www.aisdkagents.com/patterns/wdk-workflows-sequential-worfklow) |

The browser traces cover topology and transitions. The licensed packages still require separate Workflow DevKit runtime validation with a provider in a compatible project. The current orchestrator package targets `workflows/evaluator-workflow.ts` despite exporting `orchestratorWorkflow`. This target also appears in the evaluator package, so their download metadata should be checked before installing both into one project.

The desktop and 390 px Chromium comparison checked the evaluator loop, coordinator fan-out, three parallel reviews, three conditional routes and sequential revision branch. The public previews show zoom, fit and interaction lock controls. Fieldwork uses a responsive static canvas, with node inspection, an editable fixture and a live browser trace. The parallel, routing and sequential diagrams retain form-first layouts.

Run the focused acceptance test from the repository root.

```sh
CHROMIUM_PATH="$(command -v chromium)" node src/free-blocks/previews/workflows.browser.mjs
```

The test runs on an ephemeral local Vite server by default. To exercise a production build, point `SMOKE_SITE_URL` at the served build. The test checks all five sample workflows and mobile layout overflow.
