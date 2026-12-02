# Image Media blocks

Chromium displayed the four public Media cards before implementation. The local blocks use the Fieldwork lake photograph and browser-generated Canvas illustrations. Both stock and uploaded images stay in the browser.

| Route | Public structure and verified local behavior | Remaining gap |
| --- | --- | --- |
| `#ai-elements-image` | A prompt-led generation panel with example prompts. Fieldwork selects example text or accepts custom text, renders a procedural landscape and downloads a 1024 × 1024 PNG. | Open generated images full-size and regenerate a distinct candidate from the same prompt. The route currently uses a local illustrator instead of a DALL‑E 3 generation operation. [Public card](https://www.aisdkagents.com/patterns/ai-elements-image) |
| `#ai-sdk-gemini-flash-image` | An image preview above preset prompts and a text composer. Fieldwork switches presets, renders distinct content from prompt changes, and exports the result. | Gemini image results, prompt optimization, style adaptation and user-adjustable generation parameters. [Public card](https://www.aisdkagents.com/patterns/ai-sdk-gemini-flash-image) |
| `#ai-sdk-gemini-flash-image-edit` | An original/current comparison and treatment input. Fieldwork loads a real PNG, JPEG or WebP from disk, applies deterministic grades, exports the changed image and reverts. | Model-based generation of an initial image and prompt-based image editing with the documented image model. [Public card](https://www.aisdkagents.com/patterns/ai-sdk-gemini-flash-image-edit) |
| `#gemini-flash-image-merge` | Two source slots with upload/generate controls. Fieldwork accepts both, swaps or clears sources, renders a blend, split or inset on Canvas and exports the composed PNG. | Generation, semantic editing and synthesis from two images with the documented image model. [Public card](https://www.aisdkagents.com/patterns/gemini-flash-image-merge) |

```sh
CHROMIUM_PATH=/usr/bin/chromium node src/media-patterns/browser-check.mjs
```

The check also accepts `SMOKE_SITE_URL`. It passed against a static build, exercised local uploads and decoded the downloaded PNG sizes at a mobile viewport.
