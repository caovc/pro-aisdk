# Agent controls

Six independent previews use AI SDK 6 `ToolLoopAgent.generate`. In the static site, **Browser fixture** runs the SDK in the current tab. To use either HTTP mode, start `npm run dev:api` and `npm run dev` in separate terminals, then open the local Vite site. **Local HTTP fixture** sends the submitted values to the server, which runs the same tools and SDK with an original V3 fixture model. **Configured Gateway model** uses the server's `AI_GATEWAY_API_KEY` and optional `AI_GATEWAY_MODEL`. Choose **Generate result** to submit to either HTTP mode. Editing controls sends no provider requests. Cancelling closes the request and forwards its abort signal to the model.

| Local route | Reproduce the behavior | Provider-dependent scope |
| --- | --- | --- |
| `agent-api-loop-control-stop-when` | Edit the review request and combine the step budget with the review mark or swatch predicate. Inspect real executed tools and the reason for stopping. The HTTP test also runs a provider that returns text before any tool is called. | Hosted tool selection, latency and end-to-end cost depend on the configured model. |
| `agent-api-prepare-step-trim-messages` | Add a follow-up, retain one turn, enable the untrimmed comparison and inspect both calls. The complete baseline actually runs a second agent. The follow-up replaces earlier turns in the trimmed provider input while the tool call/result pair stays together. | The policy uses whole turns. Provider-specific token use and persistent external histories need independent measurement and storage. |
| `agent-api-call-options-customer-context` | Submit the same request from the studio account and an urgent archive account. The model actually receives different allowed tools, and the rendered tool result identifies the desk or simulated coordinator action. | The account records and escalation are local. CRM identity, real notifications and provider reasoning settings need separate services. |
| `agent-api-structured-agent-output-choice` | Choose an example, edit it and generate. Inspect/copy the SDK example for the current prompt. Test an invalid fixture response and submit again after disabling it. The SDK accepts only Design, Production or Dispatch. | A configured provider must support the choice schema. Open-ended classification quality requires evaluation against real examples. |
| `agent-api-structured-agent-output-array` | Choose a checklist and submit. Every numbered task is validated. A deliberately malformed task rejects the whole result. Correct the input and generate again. | Live extraction quality and provider-specific schema support require a compatible model. |
| `tool-api-context` | Select a workspace, run with an inherited room, then provide the other room explicitly. Compare model arguments, SDK context and actual schedule output. | The schedules are local records. An authenticated scheduling service must supply authorized rooms in a production application. |

The local API accepts `POST /api/chat/controls/{stop,history,customer,choice,array,schedule}` using `{source,values}`. Choose `service` for the server fixture or `gateway` for the configured model. Invalid structured results return HTTP 422. The two-slot service shares the chat API's request limits and 60-second abort timer. Each generation caps output at 600 tokens with SDK transport retries disabled. The stop demo allows up to four steps. The optional history comparison submits two distinct agent runs.

Run the local acceptance checks from the repository root.

```sh
node --test src/agent-controls/controls.test.ts server/agent-controls.test.mjs server/chat.test.mjs
CHROMIUM_PATH="$(command -v chromium)" node src/agent-controls/browser-check.mjs http://127.0.0.1:5173/
```

The HTTP tests inject a V3 model at the real server entry point. They verify the provider prompt and tool allowlist, rejection and recovery, and a client disconnect reaching the provider. The desktop and 390 px browser checks exercise all six forms through HTTP with a fixture and additionally submit an injected model's rejected and corrected choices. Both suites run without credentials. Hosted model access, response quality, provider timeouts and actual billing remain unverified.
