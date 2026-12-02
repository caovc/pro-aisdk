import type { DemoEntry } from '../catalog-types'
import { BeforeAfter, RegionOverlay } from './comparison'
import { ImageLoader, ImageResults } from './gallery'
import { EditRegion, PointAndAsk } from './selection'

export const imageInteractionEntries: DemoEntry[] = [
  { id: 'edit-region', title: 'Edit region', description: 'Brush or box a photo, undo local edits and export the retouched image.', Demo: EditRegion, usage: '<EditRegion />' },
  { id: 'point-and-ask', title: 'Point and ask', description: 'Pin a screenshot and inspect the recognized text and coordinates at each mark.', Demo: PointAndAsk, usage: '<PointAndAsk />' },
  { id: 'region-overlay', title: 'Region overlay', description: 'Scan receipt images, verify detected text and export confidence and source bounds.', Demo: RegionOverlay, usage: '<RegionOverlay />' },
  { id: 'before-after', title: 'Before and after', description: 'Compare original and edited images, save split views and download a comparison.', Demo: BeforeAfter, usage: '<BeforeAfter />' },
  { id: 'image-results', title: 'Image results', description: 'Compare an uploaded contact sheet or local grades and download the selected result.', Demo: ImageResults, usage: '<ImageResults />' },
  { id: 'openai-image-loader', title: 'Image loader', description: 'Inspect progressive reveals and measure or cancel a real gallery image transfer.', Demo: ImageLoader, usage: '<ImageLoader />' },
]
