import type { DemoEntry } from '../catalog-types'
import { BeforeAfter, RegionOverlay } from './comparison'
import { ImageLoader, ImageResults } from './gallery'
import { EditRegion, PointAndAsk } from './selection'

export const imageInteractionEntries: DemoEntry[] = [
  { id: 'edit-region', title: 'Edit region', description: 'Select part of a photo, apply a local color edit and export the changed image.', Demo: EditRegion, usage: '<EditRegion />' },
  { id: 'point-and-ask', title: 'Point and ask', description: 'Pin details on a dispatch board and inspect the facts linked to each mark.', Demo: PointAndAsk, usage: '<PointAndAsk />' },
  { id: 'region-overlay', title: 'Region overlay', description: 'Review extracted receipt fields and locate their values on the source.', Demo: RegionOverlay, usage: '<RegionOverlay />' },
  { id: 'before-after', title: 'Before and after', description: 'Drag or use the keyboard to compare the original photo with a color treatment.', Demo: BeforeAfter, usage: '<BeforeAfter />' },
  { id: 'image-results', title: 'Image results', description: 'Review a local contact sheet, choose a treatment and download the selected result.', Demo: ImageResults, usage: '<ImageResults />' },
  { id: 'openai-image-loader', title: 'Image loader', description: 'Inspect automatic, manual and cancellable progressive image reveals.', Demo: ImageLoader, usage: '<ImageLoader />' },
]
