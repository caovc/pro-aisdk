const studio = 'https://caovc.github.io/pro-aisdk/studio-notes/'
export const webSources = [
  {id:'edition',title:'Edition handoff',url:studio+'edition.html'},
  {id:'binding',title:'Paper and binding',url:studio+'binding.html'},
  {id:'delivery',title:'Dispatch checklist',url:studio+'delivery.html'},
  {id:'example',title:'Example Domain',url:'https://example.com/'},
  {id:'iana',title:'IANA example domains',url:'https://www.iana.org/help/example-domains'},
] as const
export type WebService = 'exa' | 'firecrawl' | 'cheerio' | 'jina' | 'markdown-new'
