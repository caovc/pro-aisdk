# Workspace interaction previews

The 38 routes below use original Fieldwork examples. Their public counterparts were viewed in Chromium through the catalog thumbnails. Browser-local state persists settings, notes, membership choices, versions and logs where a flow needs to survive reload. Examples use sample records and require no authentication or remote services.

## Screens and shell

| ID | Public structure | Local interaction and remaining scope | Reference |
| --- | --- | --- | --- |
| `agents-screen` | Agent rail, run table and trace detail. | Select an agent and run, inspect ordered steps, then replay a failed sample. Provider runs, timing and live cost collection need integration. | [Public component](https://www.aisdkagents.com/ai-components/agents-screen) |
| `board-screen` | Channel rail, central discussion and work queue. | Switch channels and post a persistent local note. Choose a pending work decision and find it in the Decisions view. Remote threads, agent presence and real task dispatch need integration. | [Public component](https://www.aisdkagents.com/ai-components/board-screen) |
| `panel-dock` | Document tabs with an active content panel and close controls. | Close and reopen sample panels; check an item in the release document. File ingestion and external links need integration. | [Public component](https://www.aisdkagents.com/ai-components/panel-dock) |
| `command-bar` | Search, resource filters, results and keyboard help. | Filter by resource type and open a real local route with Enter or click and start a thread from the matching action. Open the same search in a dialog. External search and command suggestions need integration. | [Public component](https://www.aisdkagents.com/ai-components/command-bar) |
| `channel-tree` | Collapsible groups with channel counts and a selected row. | Search channels, collapse groups, and clear one channel’s unread count. Multi-workspace counts and team presence need integration. | [Public component](https://www.aisdkagents.com/ai-components/channel-tree) |
| `app-sidebar` | Navigation, recent work and a message quota indicator. | Follow navigation, create a local chat and collapse recent work. The quota is illustrative. Server permissions and metering need integration. | [Public component](https://www.aisdkagents.com/ai-components/app-sidebar) |
| `chat-layout` | Navigation, central thread and a resizable notes pane. | Resize notes with a range control, hide or restore the panel and persist note text. Arbitrary split docking and cloud joint editing need integration. | [Public component](https://www.aisdkagents.com/ai-components/chat-layout) |

## Notifications

| ID | Public structure | Local interaction and remaining scope | Reference |
| --- | --- | --- | --- |
| `notification-channels` | Delivery methods, verification actions and a device section. | Toggle local relay and device settings, verify a sample address and display a test status. Email verification, relay OAuth and device push need integration. | [Public component](https://www.aisdkagents.com/ai-components/notification-channels) |
| `email-unsubscribe` | Confirmation card with fresh or expired link variants and frequency choices. | Restore the expired fixture, undo or switch to monthly, and stop all sample mail. Signed links and mailing-list changes need integration. | [Public component](https://www.aisdkagents.com/ai-components/email-unsubscribe) |
| `away-digest` | Compact list of decisions, failures and completed activity. | Select activity, open its related route, reveal completed runs and dismiss or restore the list. Away-time tracking, task aggregation and inbox delivery need integration. | [Public component](https://www.aisdkagents.com/ai-components/away-digest) |
| `notify-when-done` | Run progress alongside an opt-in notification control. | Complete a five-second local run and update the browser tab title when the user opts in. OS push, visibility-based throttling and background workers need integration. | [Public component](https://www.aisdkagents.com/ai-components/notify-when-done) |
| `run-finished-toast` | A stack with completed, failed and review-request outcomes. | Trigger individual or batched notices, open result details and dismiss items. Real run events and swipe dismissal need integration. | [Public component](https://www.aisdkagents.com/ai-components/run-finished-toast) |
| `email-layout` | Inbox preview, message content, metrics and a result action. | Open or collapse a local email, inspect its sample result and follow settings or unsubscribe links. Email delivery and branded templates need a mail service. | [Public component](https://www.aisdkagents.com/ai-components/email-layout) |

## Onboarding

| ID | Public structure | Local interaction and remaining scope | Reference |
| --- | --- | --- | --- |
| `connector-setup` | Source rows with connect states, a question prompt and continuation. | Add or remove sample sources, query an enabled note and continue. OAuth, permission queues and real retrieval need integration. | [Public component](https://www.aisdkagents.com/ai-components/connector-setup) |
| `sign-up-card` | Pending draft, provider buttons and an email code path. | Choose a sample identity or validate a local email code. Real sign-in, token exchange and draft migration need integration. | [Public component](https://www.aisdkagents.com/ai-components/sign-up-card) |
| `role-goal-picker` | A two-step list of roles and next goals. | Select, go back, skip or save a role and first goal. Server onboarding personalization needs integration. | [Public component](https://www.aisdkagents.com/ai-components/role-goal-picker) |
| `setup-checklist` | A progress card with one expanded task and a failure variant. | Choose a scenario, retry a sample failure and advance remaining steps. Actual workspace setup hooks need integration. | [Public component](https://www.aisdkagents.com/ai-components/setup-checklist) |
| `terms-consent` | Policy alternatives, training control, acknowledgement and acceptance. | Acknowledge the age requirement, change the sample training option, and record consent. Versioned legal text, signed records and organization policy need integration. | [Public component](https://www.aisdkagents.com/ai-components/terms-consent) |
| `openai-whats-new-dialog` | A visual release tour with paging and dismissal. | Open the original sample tour as a dialog, page between cards and dismiss it. Real release targeting and media assets need integration. | [Public component](https://www.aisdkagents.com/ai-components/openai-whats-new-dialog) |
| `workspace-create` | Workspace name, address, region and optional logo. | Validate the address, select a region and preview an uploaded logo before local creation. DNS, tenancy and region provisioning need integration. | [Public component](https://www.aisdkagents.com/ai-components/workspace-create) |
| `whats-new` | Compact release card with individually expandable notes and a CTA. | Expand a release note, dismiss or restore the updates and open scheduled tasks. Targeted release feeds and read receipts need integration. | [Public component](https://www.aisdkagents.com/ai-components/whats-new) |

## Personalization and extensions

| ID | Public structure | Local interaction and remaining scope | Reference |
| --- | --- | --- | --- |
| `data-controls` | Training and history switches, export and delete actions, example configuration. | Update displayed configuration, export a JSON sample and confirm fixture deletion. Provider training policies and deleting server data need integration. | [Public component](https://www.aisdkagents.com/ai-components/data-controls) |
| `memory-manager` | A grouped memory list with add and forget controls. | Add, edit or forget a categorized local memory, or confirm clearing the list. External memory retrieval and backend retention need integration. | [Public component](https://www.aisdkagents.com/ai-components/memory-manager) |
| `scheduled-tasks` | Active or paused task rows with cadence controls and failure retry. | Add a recurring example, filter it, pause it and retry a failed task. Cron workers, execution and time zone scheduling need integration. | [Public component](https://www.aisdkagents.com/ai-components/scheduled-tasks) |
| `skill-library` | Searchable library and discovery views with enabled toggles. | Add a discovery item, enable it and open its detail. Package installation and permissions need integration. | [Public component](https://www.aisdkagents.com/ai-components/skill-library) |
| `skill-detail` | A skill profile with a version, tools, files and a state control. | View a sample file, toggle the skill and update the local version. Executing skills, package provenance and migration need integration. | [Public component](https://www.aisdkagents.com/ai-components/skill-detail) |
| `extension-directory` | Search and category controls above connector cards. | Filter and add or remove connectors from local state. OAuth and plugin runtime need integration. | [Public component](https://www.aisdkagents.com/ai-components/extension-directory) |

## Collaboration and account

| ID | Public structure | Local interaction and remaining scope | Reference |
| --- | --- | --- | --- |
| `share-thread` | A message cut-off preview with audience and inclusion switches. | Choose a transcript boundary and export a local share snapshot. Public links, identity checks and revocation across devices need integration. | [Public component](https://www.aisdkagents.com/ai-components/share-thread) |
| `multiplayer-thread` | Attributed conversation and a next-message queue. | Queue and post a message as a named sample participant or remove it from pending. Real-time events and multi-user conflict management need integration. | [Public component](https://www.aisdkagents.com/ai-components/multiplayer-thread) |
| `handoff-card` | Sending and receiving views with completed and blocked work. | Take over a sample handoff, defer it or assign it with a note. Remote ownership and task dispatch need integration. | [Public component](https://www.aisdkagents.com/ai-components/handoff-card) |
| `actor-byline` | Stacked attributions showing people, agents, projects and integrations. | Switch presentation size and inspect an actor’s attribution. Real identities and integrations need account context. | [Public component](https://www.aisdkagents.com/ai-components/actor-byline) |
| `thread-sync` | Mirror destinations, audience counts and public or failed states. | Add or remove local destinations, inspect reported member counts and last sync states, and recover a sample failure. Provider ACLs, mirrored transport and deduplication need integration. | [Public component](https://www.aisdkagents.com/ai-components/thread-sync) |
| `answer-comments` | Highlighted answer with open comments and an action to combine revisions. | Add, resolve or reopen comments and collect the remaining notes into a revision brief. Anchored edit tracking, model revision and multi-user comments need integration. | [Public component](https://www.aisdkagents.com/ai-components/answer-comments) |
| `prompt-library` | Template list, tokenized variables and a filled prompt pane. | Find a template, fill required variables and copy the editable result. Publishing, permissions and organization prompt search need integration. | [Public component](https://www.aisdkagents.com/ai-components/prompt-library) |
| `profile-settings` | Photo, identity, time zone and language settings. | Preview an image and persist fields that generate the assistant preference summary. Email verification and avatar upload need integration. | [Public component](https://www.aisdkagents.com/ai-components/profile-settings) |
| `account-security` | Sign-in methods, two-step status and recovery state variants. | Confirm the sample code, view sample recovery codes and add or remove mock methods. Authentication, real credential management and MFA service need integration. | [Public component](https://www.aisdkagents.com/ai-components/account-security) |
| `device-sessions` | Device list with recognition, current-device mark and sign-out actions. | Recognize a sample device and sign out other fixture sessions while keeping the current one. Sessions, tokens and risk scoring need integration. | [Public component](https://www.aisdkagents.com/ai-components/device-sessions) |
| `leave-workspace` | State variants for sole owner, member and sole member, with ownership and deletion gates. | Transfer or archive the sample before confirming departure and local sample deletion. Backend reconciliation, production deletion and membership authorization need integration. | [Public component](https://www.aisdkagents.com/ai-components/leave-workspace) |

## Browser checks

The public references above show the screen hierarchy, panel grouping and visible control states. The local suite opens all 38 production routes, exercises their principal interactions at 1366 px, and revisits each at 390 px. Both sizes check page overflow and browser errors. Each route uses a fresh browser context.

With a built site running via `npm run preview`, run the suite against its URL. A GitHub Pages project URL with its base path also works.

```sh
CHROMIUM_PATH="$(command -v chromium)" node src/workspace-patterns/browser-check.mjs http://127.0.0.1:4173/
```

Append route IDs such as `command-bar prompt-library thread-sync` to run a subset. `CHROMIUM_PATH` selects a system Chromium binary. Playwright’s installed Chromium is used if the variable is omitted.
