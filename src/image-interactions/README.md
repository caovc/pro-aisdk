# Image interactions

Chromium decoded and displayed the six public catalog thumbnails before implementation. Each Fieldwork route was then opened and exercised through the integrated gallery. The lake photograph was generated for Fieldwork and compressed to WebP. The dispatch board and receipt use original local fixtures. No reference images are distributed with these components.

| Route | Public view and verified local behavior | Remaining gaps |
| --- | --- | --- |
| `#edit-region` | The public image shows a masked selection, brush controls and an edit instruction. Fieldwork supports drag and percentage inputs, three brush sizes, selection undo, keyword-based color edits, image undo, and PNG export. Pixel checks confirm the selected area changes while pixels outside it are preserved. | Freehand masks, remote semantic inpainting, and multi-edit history. [Public card](https://www.aisdkagents.com/ai-components/edit-region) |
| `#point-and-ask` | The public panel places numbered positions on a sample checkout before asking a question. Fieldwork places named or pointer-based pins on an original dispatch board, exposes coordinates, removes or clears marks, and answers from the pinned board facts. | Arbitrary screenshots, automatic semantics and hosted vision inference. [Public card](https://www.aisdkagents.com/ai-components/point-and-ask) |
| `#region-overlay` | The public receipt links a highlighted value with a field review list. Fieldwork switches between read and review modes, highlights receipt fields from keyboard controls and confirms an unresolved receipt number. | OCR and confidence values for uploaded documents. [Public card](https://www.aisdkagents.com/ai-components/region-overlay) |
| `#before-after` | The public image shows a split, treatment thumbnails and an apply action. Fieldwork shares the split between a pointer control and a keyboard slider, lets users choose four treatments, and exports the selected grade as PNG. | Hosted image edits and arbitrary image inputs. [Public card](https://www.aisdkagents.com/ai-components/before-after) |
| `#image-results` | The public contact sheet has a two-column grid and regeneration. Fieldwork selects one of four local treatments, refreshes the set from an editable instruction, and downloads the selection as PNG. | Independent model-generated compositions and streaming result sets. [Public card](https://www.aisdkagents.com/ai-components/image-results) |
| `#openai-image-loader` | The public view shows automatic, manual and simulated reveal panels. Fieldwork verifies pause and resume, manual reveal and reset, and cancelling or repeating a local timed reveal. | Provider progress, asynchronous provider errors and network cancellation. [Public card](https://www.aisdkagents.com/ai-components/openai-image-loader) |

```sh
CHROMIUM_PATH=/usr/bin/chromium node src/image-interactions/browser-check.mjs
```

The integrated browser check examines image pixels and exported PNG dimensions, exercises keyboard marking and comparison, checks receipt highlights, selects gallery results, runs the loader controls and verifies the six routes fit a 390-pixel viewport. Set `SMOKE_SITE_URL` to run it against a built site.
