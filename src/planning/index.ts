import type { DemoEntry } from '../catalog-types'
import { ChoiceInquiry, ReviewPlan, TextInquiry } from './inquiries'
import { JobQueue, PlanOutline, TaskBoard } from './worklist'
import './planning.css'

export { ChoiceInquiry, JobQueue, PlanOutline, ReviewPlan, TaskBoard, TextInquiry }

export const planningEntries: DemoEntry[] = [
  {
    id: 'ai-elements-plan',
    title: 'Plan notebook',
    description: 'Edit, reorder, and complete a plan’s steps, then download the checklist as Markdown.',
    Demo: PlanOutline,
    usage: 'import { PlanOutline } from "./planning"\n\n<PlanOutline />\n\n// The editor keeps changes in the browser. Download Markdown to retain the plan.',
  },
  {
    id: 'ai-elements-task-demo',
    title: 'Dependency task board',
    description: 'Add tasks, filter by status, and unblock dependents by completing their prerequisites.',
    Demo: TaskBoard,
    usage: 'import { TaskBoard } from "./planning"\n\n<TaskBoard />\n\n// transitionTask guards prerequisite relationships in the sample board.',
  },
  {
    id: 'ai-elements-queue',
    title: 'Local job queue',
    description: 'Queue jobs, pause processing, cancel a job, or retry a deterministic failure.',
    Demo: JobQueue,
    usage: 'import { JobQueue } from "./planning"\n\n<JobQueue />\n\n// Open tabs advance the persisted queue on a shared clock. External jobs require a worker transport.',
  },
  {
    id: 'ai-human-in-the-loop-inquire-multiple-choice',
    title: 'Location choice inquiry',
    description: 'Pause a plan to select one or more locations, then continue with instructions for each.',
    Demo: ChoiceInquiry,
    usage: 'import { ChoiceInquiry } from "./planning"\n\n<ChoiceInquiry />\n\n// Each persisted request requires a valid selection and accepts one decision across tabs.',
  },
  {
    id: 'ai-human-in-the-loop-inquire-text',
    title: 'Pickup instructions inquiry',
    description: 'Capture a short human response, then use it to assemble a pickup notice.',
    Demo: TextInquiry,
    usage: 'import { TextInquiry } from "./planning"\n\n<TextInquiry />\n\n// Blank or very short answers stay pending. Skipping uses a fallback notice.',
  },
  {
    id: 'agent-hil-plan',
    title: 'Human-reviewed plan builder',
    description: 'Generate a draft from an objective, edit before approval, and resume after cancelling a local step run.',
    Demo: ReviewPlan,
    usage: 'import { ReviewPlan } from "./planning"\n\n<ReviewPlan />\n\n// Drafting and execution use local fixture rules. A connected agent can persist the review and execute approved steps.',
  },
]
