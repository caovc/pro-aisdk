export type SiteBrief = { url:string; title:string; audience:string; heading:string; action:string; headings?:string[]; description?:string }
const maxBytes = 600 * 1024
const clean = (value:string|undefined|null) => (value || '').replace(/\s+/g,' ').trim().slice(0,300)

export function webAddress(input:string) {
  const url=new URL(input)
  if (!['https:','http:'].includes(url.protocol) || url.username || url.password) throw new Error('Enter a public HTTP or HTTPS page URL without credentials.')
  url.hash=''
  return url.href
}

export function readMarkup(markup:string, address:string):SiteBrief {
  if (new Blob([markup]).size>maxBytes) throw new Error('Use an HTML document under 600 KiB.')
  const doc=document.createElement('template')
  doc.innerHTML=markup
  const html=doc.content
  const headings=Array.from(html.querySelectorAll('h1,h2,h3'),el=>clean(el.textContent)).filter(Boolean).slice(0,12)
  const title=clean(html.querySelector('title')?.textContent) || headings[0]
  if(!title)throw new Error('No title or heading could be found in the HTML document.')
  const description=clean(html.querySelector('meta[name="description" i]')?.getAttribute('content'))
  const action=Array.from(html.querySelectorAll('main button,main a[href],button,a[href]'),el=>clean(el.textContent)).find(Boolean)||''
  return {url:address,title,heading:headings[0]||title,headings,description,action,audience:''}
}

export async function fetchBrief(address:string,signal:AbortSignal) {
  const url=webAddress(address)
  const response=await fetch(url,{ signal, credentials:'omit', referrerPolicy:'no-referrer' })
  if(!response.ok)throw new Error('Page returned HTTP '+response.status+'.')
  if (!/text\/html|application\/xhtml\+xml/i.test(response.headers.get('content-type')||'')) throw new Error('The URL must return an HTML page.')
  if (Number(response.headers.get('content-length'))>maxBytes) throw new Error('Use an HTML document under 600 KiB.')
  const reader=response.body?.getReader()
  if(!reader)throw new Error('Page content is unavailable.')
  const chunks:Uint8Array<ArrayBuffer>[]=[]
  let length=0
  for(;;){
    const {done,value}=await reader.read()
    if(done)break
    length+=value.byteLength
    if(length>maxBytes){await reader.cancel();throw new Error('Use an HTML document under 600 KiB.')}
    chunks.push(new Uint8Array(value))
  }
  return readMarkup(await new Blob(chunks).text(),response.url||url)
}

export function rememberSite(brief:SiteBrief) {
  try {
    const raw=JSON.parse(localStorage.getItem('fieldwork.workflow.web-briefs.v1') || '[]')
    const list:SiteBrief[]=Array.isArray(raw)?raw.filter(item=>item && item.url!==brief.url):[]
    localStorage.setItem('fieldwork.workflow.web-briefs.v1',JSON.stringify([...list.slice(-7),brief]))
  } catch { /* Results remain visible in the analysis. */ }
}
export function rememberedSite(url:string):SiteBrief|undefined {
  try {
    const list=JSON.parse(localStorage.getItem('fieldwork.workflow.web-briefs.v1')||'[]')
    if(!Array.isArray(list))return
    return list.find(item=>item && item.url===webAddress(url) && ['title','audience','heading','action'].every(k=>typeof item[k]==='string'))
  } catch { return }
}
