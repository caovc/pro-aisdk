# Basic text and object generation

The six free Basics routes share four SDK operations. Atomic text and objects use `generateText`. Streaming text uses `streamText` and text deltas. Streaming menus use `streamText` with `Output.object`, display fields from `partialOutputStream`, and validate the final object before reporting success. The menu schema contains a `cocktails` array. Each item has a string `name`, an array of string `ingredients`, and string `instructions`. All examples, copy and recipe fixtures are independently authored.

**Model settings** selects the browser fixture or, on localhost, the server Gateway. The OpenAI, Claude and Google object pages initially select their corresponding service profiles. Any route can pick another profile explicitly. Only the server reads provider credentials. Set `AI_GATEWAY_API_KEY` before starting `npm run dev:api`, then use `npm run dev` for the site and local proxy. Optional server overrides are `AI_GATEWAY_MODEL`, `BASICS_OPENAI_MODEL`, `BASICS_ANTHROPIC_MODEL` and `BASICS_GOOGLE_MODEL`. The independent HTTPS deployment of a provider proxy requires its own authentication and usage controls. GitHub Pages serves the browser fixture and the licensed registry package.

The local HTTP route posts to `/api/chat/basics`. The envelope contains `mode`, `profile` and a prompt of up to 4,000 characters. It returns UTF-8 newline-delimited JSON frames. Streaming text accumulates deltas, and streaming objects replace the previous field snapshot as more JSON arrives. A validated final object or complete text frame closes each successful request. Invalid fields, missing final frames, credential errors and interrupted streams leave the prompt in place for retry. Cancel aborts the request and retains any partial display. Retrying starts a new generation. These examples operate on single requests.

## Verification

Chromium rendered the public light thumbnail for every route and exercised the prior published implementation at 1360 and 390 px. The text cards retain the centered composition, example buttons, character count and compact composer. The streaming object opens with an editable brief. Atomic object pages lead with five original recipe rows and grouped ingredients and method. Each checked-in cover was generated from the local component.

| Route | Verified behavior |
| --- | --- |
| `free-basics-generate-text` | Atomic local result, Gateway profile override, credential rejection and retry. |
| `free-basics-stream-text` | Partial text, abort signal reaching the HTTP model, retained partial result and successful restart. |
| `free-basics-stream-object` | Incomplete field updates, preserved partial menu on stop, truncated JSON and wrong-field rejection, successful retry. |
| `free-basics-generate-object-openai` | The OpenAI profile receives an SDK JSON-schema request, rejects a wrong field type and returns one complete matching menu on retry. |
| `free-basics-generate-object-claude` | The Anthropic profile receives the prompt and schema, then returns the provider-specific fixture on retry. |
| `free-basics-generate-object-google` | The Google profile receives the prompt and schema, then returns the provider-specific fixture on retry. |

Run `node --test server/basics.test.mjs` for actual AI SDK atomic and partial generation, malformed and truncated final objects, safe failure classification and UTF-8 frame boundaries. With a built site running, use `SMOKE_SITE_URL=http://127.0.0.1:4173/ CHROMIUM_PATH=/path/to/chromium node src/free-blocks/previews/basics.browser.mjs`. The browser suite sends real same-origin HTTP requests to the shared loopback handler backed by injected SDK models. Vendor credentials, paid inference, production quotas and latency were not exercised.

## Registry package compatibility

The downloadable MIT packages are separate Next.js applications. All six passed installation planning and TypeScript source parsing. The independent Fieldwork demos and their loopback route were exercised in Chromium. Full Next.js startup and live provider calls for those six downloadable packages remain unverified. In particular, the two upstream streaming routes import `toUIMessageStream` or `toTextStream` as named exports from `ai`. Neither name exists in the AI SDK 6 build installed in this repository. Recheck the target SDK version or adapt those two route imports before marking package runtime compatibility complete.
