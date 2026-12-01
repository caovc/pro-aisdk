import type { DemoEntry } from '../catalog-types'
import { names, RegistryExample, type Item } from './RegistryExample'

export const freeEntries: DemoEntry[] = (Object.keys(names) as Item[]).map(item => ({
  id: 'free-' + item,
  title: names[item] + ' · MIT',
  description: 'Try the component, inspect its licensed source and download the package.',
  Demo: () => <RegistryExample item={item}/>,
  usage: 'npx shadcn@latest add https://www.aisdkagents.com/r/styles/new-york-v4/' + (item === 'starter-prompts' ? item + '-vertical' : item) + '.json',
}))
