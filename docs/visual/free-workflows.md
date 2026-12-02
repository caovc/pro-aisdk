# Workflow DevKit previews

The five free pattern guides pair their MIT registry download with an independent local preview. The lanes render the topology shown in the public catalog. Visiting an individual stage reveals its recorded output, and the ordered trace shows each transition. The preview uses original fixture data and deterministic browser logic.

| Local route | Public graph | Local interaction and expected output | Public source |
| --- | --- | --- | --- |
| `free-wdk-workflows-evaluator-workflow` | Draft, evaluation, quality gate and optimization loop. | Select a sentence and language. The first fixture translation misses glossary terms, the revised translation adds them, and the evaluation records both scores before handoff. | [Evaluator Workflow Pattern](https://www.aisdkagents.com/patterns/wdk-workflows-evaluator-workflow) |
| `free-wdk-workflows-orchestrator-worfklow` | A coordinator fans the plan out to create, modify and remove workers and then joins the results. | Type separate Create, Update or Archive lines. Only assigned workers run, their outputs overlap, and unclassified lines request clarification. | [Orchestrator-Worker Workflow Pattern](https://www.aisdkagents.com/patterns/wdk-workflows-orchestrator-worfklow) |
| `free-wdk-workflows-parallel-worfklow` | Independent specialists review the same input before an aggregate summary. | Edit the snippet. Three local checks run concurrently, report separate findings, and finish before the summary stage. | [Parallel Review Workflow Pattern](https://www.aisdkagents.com/patterns/wdk-workflows-parallel-worfklow) |
| `free-wdk-workflows-routing-worfklow` | A classifier chooses one of three specialized handlers. | Ask a general question or include refund or upload language. The classification routes to one handler, marks other handlers skipped and adapts the response to query length. | [Routing Workflow Pattern](https://www.aisdkagents.com/patterns/wdk-workflows-routing-worfklow) |
| `free-wdk-workflows-sequential-worfklow` | A linear draft and assessment path branches to a correction when the quality gate fails. | Run the event brief with and without an initial registration instruction. The gate either triggers revision followed by a second check or skips revision. Stop an active run and start over. | [Sequential Workflow Pattern](https://www.aisdkagents.com/patterns/wdk-workflows-sequential-worfklow) |

The browser traces cover topology and transitions. The licensed packages still require separate Workflow DevKit runtime validation with a provider in a compatible project. The current orchestrator package targets `workflows/evaluator-workflow.ts` despite exporting `orchestratorWorkflow`. This target also appears in the evaluator package, so their download metadata should be checked before installing both into one project.

Run the focused acceptance test from the repository root.

```sh
CHROMIUM_PATH=/usr/bin/chromium node src/free-blocks/previews/workflows.browser.mjs
```

The test runs on an ephemeral local Vite server by default. To exercise a production build, point `SMOKE_SITE_URL` at the served build. The test checks all five sample workflows and mobile layout overflow.
