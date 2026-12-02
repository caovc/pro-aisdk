import type { DemoEntry } from '../catalog-types'
import { BrandImage } from './boards'
import { BrandReport, CommunityValidation, CompetitorReport, DataAnalysis, PageAudit, ReportPdf } from './research'
import { CampaignPlan, FormGenerator, MarketingWorkspace, ProfileEnrichment, PromptImprover } from './writing'
import { PlanningWizard } from './PlanningWizard'
import './styles.css'

export const appliedPatternEntries: DemoEntry[] = [
  { id: 'prompt-ui-improver', title: 'UI prompt workbench', description: 'Expand a short UI request with interaction requirements and acceptance criteria.', Demo: PromptImprover },
  { id: 'ai-sdk-enrich-form', title: 'Profile enrichment', description: 'Edit profile fields and derive a structured introduction and skill suggestions.', Demo: ProfileEnrichment },
  { id: 'examples-form-generator', title: 'Form generator', description: 'Create a usable form from field names and save a filled response.', Demo: FormGenerator },
  { id: 'agent-usecase-marketing-plan-implement', title: 'Campaign plan and handoff', description: 'Review a campaign plan and approve its local preparation steps.', Demo: CampaignPlan },
  { id: 'example-agent-branding', title: 'Brand research report', description: 'Inspect the positioning, palette and voice of sample organizations.', Demo: BrandReport },
  { id: 'example-brand-image-generation', title: 'Product placement study', description: 'Render a local product composition for a selected brand and setting.', Demo: () => <BrandImage mode="placement" /> },
  { id: 'example-brand-mood-image-generation', title: 'Brand mood board', description: 'Render a color and texture board and download the local image.', Demo: () => <BrandImage mode="mood" /> },
  { id: 'example-brand-guidelines-image-generation', title: 'Brand guideline imagery', description: 'Render a palette or type specimen using bundled brand facts.', Demo: () => <BrandImage mode="guidelines" /> },
  { id: 'example-agent-competitor', title: 'Competitor comparison', description: 'Compare sample organizations by positioning, offer and improvement opportunities.', Demo: CompetitorReport },
  { id: 'example-agent-data-analysis', title: 'Data exploration desk', description: 'Inspect a CSV, chart its numeric columns, and calculate a sum or mean.', Demo: DataAnalysis },
  { id: 'example-agent-a11y-audit', title: 'Accessibility page audit', description: 'Measure basic alternative text, labels, button names and headings on local markup.', Demo: () => <PageAudit mode="Accessibility" /> },
  { id: 'example-agent-seo-audit', title: 'SEO page audit', description: 'Calculate a local audit score for metadata, headings and image alternatives.', Demo: () => <PageAudit mode="SEO" /> },
  { id: 'example-agent-just-bash-marketing', title: 'Marketing notes workspace', description: 'List or read bundled marketing notes from a local command surface.', Demo: MarketingWorkspace },
  { id: 'example-agent-reddit-validation', title: 'Community evidence board', description: 'Compare a proposed idea with local discussion collections.', Demo: CommunityValidation },
  { id: 'levee-brand-strategy', title: 'Brand strategy wizard', description: 'Work through identity, audience and positioning to export a strategy brief.', Demo: () => <PlanningWizard mode="brand" /> },
  { id: 'levee-user-research', title: 'User research wizard', description: 'Define research context, recruitment and study method in a guided plan.', Demo: () => <PlanningWizard mode="research" /> },
  { id: 'firecrawl-brand-pdf', title: 'Brand kit report', description: 'Review sample brand facts in a printable report and download PDF.', Demo: ReportPdf },
  { id: 'firecrawl-landing-page-teardown-pdf', title: 'Landing-page report', description: 'Combine a sample page, review focus and action notes into a PDF report.', Demo: () => <ReportPdf teardown /> },
]
