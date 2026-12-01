# Planning and review blocks

These six blocks are independent implementations of the capabilities described by the public catalog. The examples use an original neighborhood seed exchange workflow and local state. See [the coverage ledger](../../docs/COVERAGE.md) for the project-wide inventory.

## Acceptance and remaining work

| Demo ID | Desktop Chromium acceptance | Remaining integration work |
| --- | --- | --- |
| `ai-elements-plan` | Blocked a whitespace-only step. Added a step, moved it earlier, marked it done and removed another step. Cleared a required title, restored it and inspected the downloaded Markdown for the latest order and completion state. | Store and reload plans, connect steps to agent output, and support shared editing. |
| `ai-elements-task-demo` | Kept the map task blocked until the venue task was complete. Started the map, kept reopening the venue disabled, filtered completed tasks, and added a new dependent that unlocked after the map was marked done. | Persist the task graph, enforce transitions server-side and add assignment and concurrent updates. |
| `ai-elements-queue` | Observed one job running. Paused across a timer interval and saw no progress. Enqueued and cancelled a second task, resumed the queue, retried a seeded first-attempt failure through completion, and cleared completed and cancelled jobs. | Connect to a durable worker, handle multi-client execution and distinguish pending cancellation from accepted cancellation on the server. |
| `ai-human-in-the-loop-inquire-multiple-choice` | Submitted with no answer and saw validation. Cancelled, reopened, and selected the community hall. A separate check selected two locations and verified that the follow-up used both. | Bind selected options to a persisted request ID, verify the responder, and resume a connected agent once. |
| `ai-human-in-the-loop-inquire-text` | Rejected short text after trimming. Skipped to show a fallback notice, then reopened, submitted new directions and verified the trimmed result and retained draft for revision. | Bind the text to a persisted request ID, verify the responder and return the result to a connected agent. |
| `agent-hil-plan` | Rejected a short objective and a blank proposed step. Edited the draft, approved it, cancelled after step one, confirmed progress was retained and resumed to completion. The downloaded handoff included the edited step. Reopened editing and discarded the revised draft. | Add model-backed planning, persist the approved revision and use a resumable server-side step runner with approval and cancellation events. |

## Checks

Run `node --test src/planning/model.test.ts` for plan order, task prerequisites, serial processing, retry order, cancellation, inquiry resolution and approved-run transitions.

The six demo routes were exercised in Chromium at 1440 × 1000. At 390 × 844 every route fit the viewport without horizontal scrolling. The browser run inspected the actual downloaded Markdown from both plan demos, and recorded no uncaught page errors.
