# Writing components

Open the hash links from the Fieldwork library. These standalone demos use browser state and original trail-briefing examples. All edits operate on plain text. Draft fields accept up to 4,000 UTF-16 code units. The links to the reference catalog identify the mapped feature, while the verification column describes the behavior tested in Fieldwork.

| Local route | Workflow verified in Chromium | Remaining limits | Public catalog entry |
| --- | --- | --- | --- |
| `#document-history` | Save an empty draft as a named snapshot, restore an earlier revision, undo the restore and inspect the saved snapshot, author label and UTC timestamp. | Revisions are kept in memory for the current demo. No server persistence, multi-user attribution or conflict resolution. | [Document history](https://www.aisdkagents.com/ai-components/document-history) |
| `#prose-diff` | Navigate two changes and accept or reject one at a time. Remove or accept a whole revision, undo the last decision and reach the empty state. | The diff switches to a single replacement range for very large unmatched passages. Live model output and rich text are outside this demo. | [Prose diff](https://www.aisdkagents.com/ai-components/prose-diff) |
| `#selection-actions` | Select one sentence, use the floating selection toolbar, preview and discard a rewrite, then apply and undo it. The rest of the draft is preserved and actions disable when no passage is selected. | Three deterministic rewrite actions. Formatting and AI-generated rewrites are outside the plain-text demo. | [Selection actions](https://www.aisdkagents.com/ai-components/selection-actions) |
| `#inline-prompt` | Insert text into an empty draft, undo it and use the anchored instruction panel to revise only the keyboard-selected passage. | Three named commands and literal `Insert:` instructions. Arbitrary prompts and collaborative edits are unavailable. | [Inline prompt](https://www.aisdkagents.com/ai-components/inline-prompt) |
| `#ghost-completion` | Accept one word using Alt+Right or the one-word control, accept the remainder with Tab, undo, dismiss with Escape and hide the suggestion when the cursor leaves the end. A button provides a second way to accept. | Suggestions use three local suffix matches. No model calls or mid-draft suggestions. | [Ghost completion](https://www.aisdkagents.com/ai-components/ghost-completion) |
| `#custom-instructions` | Save tone, format and guidance, reload, confirm fields persist and inspect the compiled instruction text. Pause instructions while preserving saved settings. | Settings are scoped to this browser origin. The local sample reflects tone and format, while guidance is compiled for an integration to use. | [Custom instructions](https://www.aisdkagents.com/ai-components/custom-instructions) |

## Verification

```sh
node --test src/writing/text.test.ts
CHROMIUM_PATH=/usr/bin/chromium node src/writing/writing.browser.mjs
```

The unit suite checks diff round trips, bounded fallback, stale and oversized edit handling, instruction parsing, completion rules and malformed saved settings. The browser suite starts a Vite dev server unless `SMOKE_SITE_URL` is set. It opens each registered route at desktop width, exercises the workflows above and checks for page errors and horizontal overflow at 375 pixels. Set `SMOKE_SITE_URL` to a deployed site URL to repeat those checks against a published build.
