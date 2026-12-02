export const files = ['edition.html', 'binding.html', 'delivery.html'] as const
export type StudioFile = typeof files[number]

export interface Note {
  file: StudioFile
  url: string
  title: string
  date: string
  summary: string
  markdown: string
  sections: {heading: string; lines: string[]}[]
  links: {label: string; url: string}[]
  images: {label: string; url: string}[]
}

function resolveLink(value: string | null, base: string) {
  if (!value) return undefined
  try {
    const url = new URL(value, base)
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.href
  } catch { /* A malformed reference cannot provide a destination. */ }
  return undefined
}

export function extractNote(file: StudioFile, url: string, html: string): Note {
  // A detached template keeps the pasted document inert, including its media and scripts.
  const template = document.createElement('template')
  template.innerHTML = html
  const root = template.content.querySelector('main,article') ?? template.content
  const title = root.querySelector('h1')?.textContent?.trim() || 'Untitled document'
  const date = root.querySelector('time')?.getAttribute('datetime') ?? ''
  const summary = root.querySelector('p')?.textContent?.trim() || ''
  const sections: Note['sections'] = []
  const markdown: string[] = ['# ' + title]
  for (const element of root.querySelectorAll('h2,h3,p,li')) {
    const text = element.textContent?.trim()
    if (!text) continue
    if (element.matches('h2,h3')) {
      sections.push({heading:text, lines:[]})
      markdown.push((element.matches('h2') ? '## ' : '### ') + text)
    } else {
      sections.at(-1)?.lines.push(text)
      markdown.push(element.matches('li') ? '- ' + text : text)
    }
  }
  const links = Array.from(root.querySelectorAll('a[href]')).flatMap(link => {
    const destination = resolveLink(link.getAttribute('href'), url)
    return destination ? [{label:link.textContent?.trim() || destination,url:destination}] : []
  })
  const images = Array.from(root.querySelectorAll('img[src]')).flatMap(image => {
    const destination = resolveLink(image.getAttribute('src'), url)
    return destination ? [{label:image.getAttribute('alt') || 'Image',url:destination}] : []
  })
  return {file,url,title,date,summary,sections,markdown:markdown.join('\n\n'),links,images}
}

export function searchNotes(notes: Note[], query: string) {
  const terms = [...new Set(query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean))]
  return notes.map(note => {
    const title = note.title.toLowerCase()
    const body = note.markdown.toLowerCase()
    const score = terms.reduce((total, term) => total + Number(title.includes(term)) * 3 + Number(body.includes(term)), 0)
    return {note,score}
  }).filter(row => !terms.length || row.score > 0)
    .sort((left,right) => right.score - left.score || right.note.date.localeCompare(left.note.date))
    .map(row => row.note)
}
