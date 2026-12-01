# Tool lifecycle

The four local IDs match the public reference pattern slugs under [AI SDK Agents](https://www.aisdkagents.com/patterns). Original fixtures run through AI SDK 6 using a local V3 model adapter. The SDK invokes the real hooks and tool implementations. The fixtures emit scripted calls and have no remote side effects.

| Pattern and local ID | Verification | Remaining scope |
| --- | --- | --- |
| `tool-api-input-lifecycle-hooks` | Edit the label and delta size. The model emits a tool input stream. `onInputStart`, `onInputDelta`, `onInputAvailable` and `execute` record SDK callbacks in order. The test reconstructs the original escaped JSON and verifies the shared call ID. | The trace updates live as scripted chunks arrive. Network timing and provider-specific chunking are untested. |
| `tool-api-preliminary-tool-results` | Change the number of proofs or replay. An async-generator tool yields results while the demo consumes `streamText.fullStream` live. The test distinguishes three preliminary results and one final result emitted for the last value. | Local delays demonstrate progressive rendering. Remote job queues and durable checkpoints are outside the example. |
| `tool-api-tool-call-repair` | Toggle repair, then enter an integer string or an unsupported value. The SDK's `experimental_repairToolCall` normalizes one safe case, revalidates the new input and tracks actual tool executions. The test also verifies refusal. | The only accepted repair is a string encoding a base-10 integer from 1 to 99. Reservations are local values. |
| `tool-api-dynamic-tool` | Choose initials or word count. The selected operation and its distinct required input field are registered by name with `dynamicTool`. Both results are retrieved through `dynamicToolResults`. | The allowlist has two local handlers. External registries and arbitrary executable code are outside this example. |

Run `node --test src/tool-lifecycle/operations.test.ts` from the repository root. Each usage sample in the library runs with functions from `operations.ts`.

Run `node src/tool-lifecycle/browser-check.mjs http://127.0.0.1:5173/` to verify the four interactive routes against a running site. Set `CHROMIUM_PATH` to override the system browser location.
