# Session and thread previews

The five routes share browser-local conversations, selection, metadata, open tabs, and approval state. A fresh browser starts with six original sample threads. Opening a result selects that thread in the chat workspace. The workspace builds deterministic follow-ups from the sample context.

| Route | Public visual reference | Fieldwork behavior and remaining scope |
| --- | --- | --- |
| `thread-search` | A search line, filter strip, ranked conversation list and an adjacent thread preview. | Search titles, model names, workspaces, artifacts and messages. Filter by model, age, workspace and artifacts. Use arrow keys and Enter to open the selected result. Search across accounts, fuzzy ranking and cloud history require integration. [Public component](https://www.aisdkagents.com/ai-components/thread-search) |
| `session-list` | A narrow rail groups pinned threads and recent activity. | Group by recency, find a thread, pin or unpin it, rename it and create a blank thread. Selection clears its unread indicator. Server-side pagination and cross-device storage require integration. [Public component](https://www.aisdkagents.com/ai-components/session-list) |
| `session-tabs` | A compact row shows the active conversation and selected panel, with add and close controls. | Open and close local tabs, switch by arrow keys and reorder using the drag grip or move buttons. Tabs are stored on the current browser origin. Remote tab sync and tear-off windows require integration. [Public component](https://www.aisdkagents.com/ai-components/session-tabs) |
| `thread-header` | The top line combines title, model and share or inspector actions above a thread excerpt. | Change the stored sample model label, inspect artifact names and copy the full local transcript. The share view exposes plain text. Public links, access controls and provider switching require integration. [Public component](https://www.aisdkagents.com/ai-components/thread-header) |
| `chat-screen` | A session sidebar surrounds an active conversation with tool results, approvals, and a bottom composer. | Select or create a local thread, view the sample tool result, approve or decline the review and send follow-ups. On mobile, the sidebar has its own disclosure control. Live provider calls, external tools and durable approval receipts require a backend. [Public component](https://www.aisdkagents.com/ai-components/chat-screen) |

The review used Chromium renders of the public thumbnails linked above and of the local routes on desktop and mobile. The comparison covered panel hierarchy, label placement, status cues and available actions. Fieldwork renders original UI and content.

The production build passed interaction tests for all five routes in Chromium. The 1366 px and 390 px rendering checks found no page overflow. Tests exercised native tab dragging and keyboard movement, browser reload, clipboard contents, thread selection, and approval persistence.
