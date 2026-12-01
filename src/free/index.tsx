import type { DemoEntry } from '../catalog-types'
import { names, RegistryExample, type Item } from './RegistryExample'

export const freeEntries: DemoEntry[] = (Object.keys(names) as Item[]).map(item => ({
  id: 'free-' + item,
  title: names[item] + ' · MIT source',
  description: 'Browse the licensed registry source, inspect its dependencies and download the package with attribution.',
  Demo: () => <RegistryExample item={item}/>,
  usage: 'npx shadcn@latest add https://www.aisdkagents.com/r/styles/new-york-v4/' + (item === 'starter-prompts' ? item + '-vertical' : item) + '.json',
}))
