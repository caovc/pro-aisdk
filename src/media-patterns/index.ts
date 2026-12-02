import { createElement } from 'react'
import type { DemoEntry } from '../catalog-types'
import { EditScene, GenerateScene, MergeScenes } from './Demos'

export const mediaPatternEntries: DemoEntry[] = [
  { id: 'ai-elements-image', title: 'Image prompt studio', description: 'Choose an example or write a scene prompt, then generate and download a local illustration.', Demo: () => createElement(GenerateScene, { workbench: 'prompt' }), usage: '<GenerateScene workbench="prompt" />' },
  { id: 'ai-sdk-gemini-flash-image', title: 'Landscape sampler', description: 'Try scene presets and user text to render new colors and landscapes.', Demo: () => createElement(GenerateScene, { workbench: 'preset' }), usage: '<GenerateScene workbench="preset" />' },
  { id: 'ai-sdk-gemini-flash-image-edit', title: 'Image treatment desk', description: 'Replace the source from a local file and apply color changes while inspecting the original.', Demo: EditScene, usage: '<EditScene />' },
  { id: 'gemini-flash-image-merge', title: 'Merge two images', description: 'Generate or upload two local sources and export a blend, split, or inset composition.', Demo: MergeScenes, usage: '<MergeScenes />' },
]
