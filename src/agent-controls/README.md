# Agent controls

Six independently designed local demonstrations exercise the installed AI SDK 6 `ToolLoopAgent.generate` API. Each uses a V3 fixture model implementing `doGenerate`. Controls change the actual agent run. The provider responses are deterministic, and the SDK manages step orchestration, tool execution and structured output validation. No credentials are required. The public reference is the pattern with the same slug under [AI SDK Agents](https://www.aisdkagents.com/patterns).

| Pattern and local ID | Operation to verify | Remaining scope |
| --- | --- | --- |
| `agent-api-loop-control-stop-when` | Increase the budget to four, then toggle the review mark. The optional custom condition stops at the ink swatch after two steps. Other actual tool executions stop after three or four steps using `hasToolCall` and `stepCountIs`. | The local production queue has four cards and two tools. Provider choice and latency are untested. |
| `agent-api-prepare-step-trim-messages` | Retain one to four complete turns. Inspect both calls and the assistant/tool pair after the proof inspection. The display uses the messages delivered to the model. | Window size uses turns. Token-count policies and external message stores are outside this example. |
| `agent-api-call-options-customer-context` | Switch accounts with the same request. `callOptionsSchema` and `prepareCall` select account instructions and the urgency policy and deliver them alongside the request. | The two accounts are local fixtures. Account authentication, CRM integrations and live provider interpretation require separate work. |
| `agent-api-structured-agent-output-choice` | Edit the intake note. `Output.choice` validates a destination. Test an invalid reply to observe SDK rejection. | Classification uses explicit local keywords. Provider accuracy and open-ended classification are unverified. |
| `agent-api-structured-agent-output-array` | Edit one task per line. `Output.array` validates every numbered record. Test an invalid numeric task to reject the result. | Extraction uses the supplied lines. This example does not measure a hosted model's extraction quality. |
| `tool-api-context` | Change the workspace. Identical empty tool arguments return a different schedule because the SDK supplies `experimental_context` during execution. | The room is selected locally. Production access control and scheduling service integration are outside the example. |

Run `node --test src/agent-controls/controls.test.ts` from the repository root for the six SDK behavior tests. Against a running development server or static build, run `node src/agent-controls/browser-check.mjs http://127.0.0.1:5173/` for the six interactive paths. Set `CHROMIUM_PATH` if Chromium is installed elsewhere.
