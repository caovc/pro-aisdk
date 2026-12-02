import { Agent, request as httpsRequest } from 'node:https'
import { Readable } from 'node:stream'
import { readFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { load } from 'cheerio'
import { webSources } from '../src/free-blocks/previews/web-sources.ts'

const studio=webSources.slice(0,3)
const documents=new Map(webSources.map(source=>[source.url,source]))
const operations={exa:['searchUrls','searchForUrlsContent','searchWikipedia','searchReddit','searchNews','searchWeb'],firecrawl:['searchWeb','scrapeUrl','crawlWebsite','mapWebsite','trackChanges'],cheerio:['scrapeUrl','crawlWebsite'],jina:['scrapeUrl','crawlWebsite'],'markdown-new':['scrapeUrl']}
const fail=(status,message)=>Object.assign(new Error(message),{status})
function link(value,base) {
  if (!value || value.startsWith('#')) return
  try {
    const url=new URL(value,base)
    if (['https:','http:'].includes(url.protocol) && !url.username && !url.password) return url.href
  } catch { /* Ignore unusable document references. */ }
}
function pageUrl(value) {
  const url=new URL(value)
  url.hash=''
  return url.href
}
function targets(values,base,limit) {
  return [...new Set(values.map(value=>link(value,base)).filter(Boolean))].slice(0,limit)
}
function extractPage(html,url) {
  const $=load(html)
  $('script,style,iframe,noscript,template').remove()
  const main=$('main,article,#content,.content,.main,#main').first()
  const root=main.length?main:$('body')
  const title=$('title').first().text().trim() || root.find('h1').first().text().trim()
  const content=root.text().trim().replace(/\s+/g,' ').slice(0,5000)
  const description=$('meta[name="description"]').first().attr('content') ?? ''
  const links=targets($('a[href]').toArray().map(el=>$(el).attr('href')),url,20)
  const images=targets($('img[src]').toArray().map(el=>$(el).attr('src')),url,10)
  const clone=root.clone()
  clone.find('a,img').each((_,el)=>{
    const item=$(el),image=el.tagName==='img',text=image?item.attr('alt')||'Image':item.text()
    const href=link(item.attr(image?'src':'href'),url)
    item.replaceWith($('<span>').text(href?(image?'!':'')+'['+text+']('+href+')':text))
  })
  const blocks=clone.find('h1,h2,h3,h4,h5,h6,p,li,figure').toArray().filter(el=>!$(el).parents('li,figure').length)
  const markdown=blocks.map(el=>{
    const text=$(el).text().trim().replace(/\s+/g,' ')
    if (/^h[1-6]$/.test(el.tagName)) return '#'.repeat(Number(el.tagName[1]))+' '+text
    return el.tagName==='li' ? '- '+text : text
  }).filter(Boolean).join('\n\n') || content
  return {title,content,metaDescription:description,links,images,markdown,date:$('time[datetime]').first().attr('datetime')??''}
}
function reader(text,url) {
  const header=text.indexOf('Markdown Content:')
  return {title:text.match(/^Title:[ \t]*(.*)$/m)?.[1].trim()??'',
    url:link(text.match(/^URL Source:[ \t]*(.*)$/m)?.[1].trim(),url)??url,
    markdown:(header===-1?text:text.slice(header+'Markdown Content:'.length)).trim()}
}
function jinaFields(result,url) {
  const matches=pattern=>[...result.markdown.matchAll(pattern)].map(group=>group[1])
  return {title:result.title,content:result.markdown.slice(0,5000),metaDescription:'',
    links:targets(matches(/(?<!!)\[[^\]]*\]\(\s*([^)\s]+)[^)]*\)/g),url,20),
    images:targets(matches(/!\[[^\]]*\]\(\s*([^)\s]+)[^)]*\)/g),url,10)}
}
async function readResponse(response,signal) {
  if (!response.ok) {
    const status=[403,404,429].includes(response.status)?response.status:502
    await response.body?.cancel()
    throw Object.assign(fail(status, status===429?'The upstream service is rate limited. Try again later.':status===403?'The upstream service denied access.':status===404?'The source page was not found.':'The upstream service failed.'),{upstreamStatus:response.status})
  }
  const reader=response.body?.getReader()
  if(!reader) throw fail(502,'The source returned no response body.')
  let bytes=0
  const chunks=[]
  try {
    while(true){
      signal.throwIfAborted()
      const {done,value}=await reader.read()
      if(done)break
      bytes+=value.length
      if(bytes>1200000){await reader.cancel();throw fail(413,'The source exceeds the 1.2 MB limit.')}
      chunks.push(Buffer.from(value))
    }
  } finally {reader.releaseLock()}
  return Buffer.concat(chunks).toString('utf8')
}
const pick=(value,allowed)=>{if(!allowed.includes(value))throw fail(400,'Choose a supported operation or source.');return value}
const number=(value,min,max)=>{if(!Number.isInteger(value)||value<min||value>max)throw fail(400,'Select a limit within the displayed range.');return value}
function searchHit(row) {
  const data=row.metadata??{}
  return {title:row.title||data.title||'',url:link(row.url||data.sourceURL)||'',description:row.description||data.description||'',
    content:String(row.markdown||row.text||'').slice(0,5000),publishedDate:row.publishedDate??'',metadata:row.metadata}
}

const proxyAgent = new Agent({keepAlive:true,proxyEnv:process.env})
function publicRequest(url,options) {
  if (!process.env.HTTPS_PROXY && !process.env.https_proxy && !process.env.HTTP_PROXY && !process.env.http_proxy) return fetch(url,options)
  // Node 24's per-agent proxy settings let the tool honor managed HTTPS
  // egress without changing the global dispatcher used by the AI providers.
  return new Promise((resolve,reject)=>{
    const req=httpsRequest(url,{agent:proxyAgent,method:options.method,headers:{...options.headers,'accept-encoding':'identity'},signal:options.signal},res=>{
      const status=res.statusCode??502
      resolve(new Response([204,205,304].includes(status)?null:Readable.toWeb(res),{status}))
    })
    req.once('error',reject)
    req.end(options.body)
  })
}

function selection(values,source) {
  const ids=values.sourceIds??[source.id]
  if(!Array.isArray(ids)||!ids.length||ids.length>webSources.length)throw fail(400,'Choose at least one listed document.')
  return [...new Set(ids)].map(id=>{
    const selected=webSources.find(item=>item.id===id)
    if(!selected)throw fail(400,'Choose a listed public document.')
    return selected
  })
}

export function createWebTools({request=publicRequest,keys=process.env,readSource}={}) {
  async function get(url,signal,options={}) {
    let response
    try{response=await request(url,{...options,redirect:'error',signal})}
    catch{throw fail(signal.aborted?504:502,signal.aborted?'The request was interrupted.':'The public source could not be reached.')}
    return readResponse(response,signal)
  }
  async function sourcePage(url,signal) {
    const source=documents.get(url)
    if(!source)throw fail(400,'Choose a listed public document.')
    let body
    if(readSource)body=await readSource(source,signal)
    else if(studio.includes(source))body=await readFile(new URL('../public/studio-notes/'+source.id+'.html',import.meta.url),'utf8')
    else body=await get(url,signal)
    return extractPage(body,url)
  }
  async function scrape(service,url,remote,signal) {
    if(remote && (service==='jina' || service==='markdown-new')){
      const target=service==='jina'?'https://r.jina.ai/'+encodeURIComponent(url):'https://markdown.new/'+encodeURIComponent(url.replace(/^https?:\/\//,''))
      let text
      try {text=await get(target,signal)}
      catch(error) {
        // The registry encodes the entire path. The hosted markdown.new
        // service also accepts a literal public path when it rejects that encoding.
        if(service!=='markdown-new' || error.upstreamStatus!==400)throw error
        text=await get('https://markdown.new/'+url.replace(/^https?:\/\//,''),signal)
      }
      const data=reader(text,url)
      return service==='jina'?jinaFields(data,url):data
    }
    const {title,content,metaDescription,markdown,links,images}=await sourcePage(url,signal)
    if(service==='jina')return jinaFields({title,markdown},url)
    if(service==='markdown-new')return {title,url,markdown}
    if(service==='firecrawl')return {title,url,content:markdown,description:metaDescription,links,metadata:{sourceURL:url,title,description:metaDescription}}
    return {title,content,metaDescription,links,images}
  }
  async function crawl(service,start,limit,depth,remote,signal){
    const todo=[{url:start,level:0}],seen=new Set([start]),pages=[]
    for(let index=0;index<todo.length&&pages.length<limit;index++){
      const {url,level}=todo[index],data=await scrape(service,url,remote,signal)
      pages.push({url,...data})
      if(level>=depth)continue
      for(const href of data.links??[]){
        const next=pageUrl(href)
        if(!documents.has(next)||seen.has(next)||new URL(next).origin!==new URL(start).origin)continue
        seen.add(next);todo.push({url:next,level:level+1})
      }
    }
    return pages
  }
  async function json(url,signal,headers,body) {
    const content=await get(url,signal,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined})
    try{return JSON.parse(content)}catch{throw fail(502,'The provider returned an unreadable response.')}
  }
  async function provider(service,op,v,source,limit,depth,signal) {
    const key=service==='exa'?keys.EXA_API_KEY:keys.FIRECRAWL_API_KEY
    if(!key)throw fail(503,'Set '+(service==='exa'?'EXA_API_KEY':'FIRECRAWL_API_KEY')+' on the local API and restart it.')
    if(service==='exa'){
      const headers={'x-api-key':key,'content-type':'application/json'}
      const query=v.query
      let path='search',params
      switch(op) {
        case 'searchForUrlsContent':
          path='contents';params={urls:selection(v,source).map(item=>item.url),text:true};break
        case 'searchWikipedia':
          params={query:query+' wikipedia page:',includeDomains:['wikipedia.org'],includeText:[query],numResults:1,type:'keyword',contents:{text:true,livecrawl:'always'}};break
        case 'searchReddit':
          params={query,includeDomains:['reddit.com'],includeText:[query],type:'keyword'};break
        case 'searchNews':
          params={query:'['+query+'] latest news:',category:'news',includeText:[query],numResults:10,type:'keyword',contents:{text:true,livecrawl:'always'}};break
        default:
          params={query,numResults:3,useAutoprompt:true}
      }
      const data=await json('https://api.exa.ai/'+path,signal,headers,params)
      if(!Array.isArray(data.results))throw fail(502,'Exa returned an invalid result list.')
      return data.results.slice(0,params.numResults??20)
    }
    const headers={'authorization':'Bearer '+key,'content-type':'application/json'}
    const base='https://api.firecrawl.dev/v2/'
    const send=(path,body)=>json(base+path,signal,headers,body)
    const validate=data=>{if(data.success===false)throw fail(502,'Firecrawl could not complete this operation.');return data}
    if(op==='searchWeb'){
      const data=validate(await send('search',{query:v.query,limit,scrapeOptions:{formats:['markdown']}})).data
      const web=Array.isArray(data)?data:data?.web
      if(!Array.isArray(web))throw fail(502,'Firecrawl returned an invalid result list.')
      return web.slice(0,limit).map(searchHit)
    }
    if(op==='mapWebsite'){
      const data=validate(await send('map',{url:source.url,limit,...(v.query?{search:v.query}:{})}))
      if(!Array.isArray(data.links))throw fail(502,'Firecrawl returned an invalid map.')
      return {url:source.url,links:data.links.slice(0,limit)}
    }
    if(op==='crawlWebsite'){
      const job=validate(await send('crawl',{url:source.url,limit,maxDiscoveryDepth:depth,scrapeOptions:{formats:['markdown']}}))
      if(!/^[a-zA-Z0-9_-]{1,100}$/.test(job.id||''))throw fail(502,'The crawl returned no job ID.')
      for(let poll=0;poll<14;poll++){
        const status=validate(await send('crawl/'+job.id))
        if(status.status==='completed' && Array.isArray(status.data))return status.data.slice(0,limit).map(searchHit)
        if(status.status!=='scraping' && status.status!=='queued')throw fail(502,'The hosted crawl did not finish.')
        await delay(1200,undefined,{signal})
      }
      throw fail(504,'The hosted crawl has not finished. Try the single-page action.')
    }
    const formats=op==='trackChanges'?['markdown','changeTracking']:['markdown','links']
    const data=validate(await send('scrape',{url:source.url,formats})).data
    if(!data || typeof data!=='object')throw fail(502,'Firecrawl returned no document.')
    const hit={...searchHit(data),url:source.url}
    return op==='trackChanges'?{...hit,changeTracking:data.changeTracking??{changeStatus:'new',previousScrapeAt:null,visibility:'visible'}}:{...hit,links:data.links??[]}
  }
  return async function run(v,signal) {
    if(!v||!Object.hasOwn(operations,v.service))throw fail(400,'Choose a search or extraction tool.')
    const op=pick(v.operation,operations[v.service]),source=webSources.find(item=>item.id===v.source)
    if(!source)throw fail(400,'Choose a listed public document.')
    const mode=pick(v.mode,['collection','provider'])
    const limit=number(v.limit??3,1,op==='searchWeb'?20:10),depth=number(v.depth??2,1,3)
    const searching=op.startsWith('search')&&op!=='searchForUrlsContent'
    if(typeof v.query!=='string'||v.query.length>240||(searching&&!v.query.trim()))throw fail(400,'Enter a search query up to 240 characters.')
    if(mode==='provider' && ['exa','firecrawl'].includes(v.service))return provider(v.service,op,v,source,limit,depth,signal)
    if(op==='searchForUrlsContent'){
      return Promise.all(selection(v,source).map(async row=>{
        const page=await sourcePage(row.url,signal)
        return {id:row.url,url:row.url,title:page.title,publishedDate:page.date,text:page.content}
      }))
    }
    if(searching){
      // The studio collection has no external news or community articles.
      // Domain-specific queries return matches only through their provider.
      if(['searchWikipedia','searchReddit','searchNews'].includes(op))return []
      const pages=await Promise.all(studio.map(async row=>({...await sourcePage(row.url,signal),url:row.url})))
      const terms=[...new Set(v.query.toLowerCase().match(/[\p{L}\p{N}]+/gu)??[])]
      return pages.map(row=>({row,score:terms.reduce((n,term)=>n+Number(row.title.toLowerCase().includes(term))*3+Number(row.content.toLowerCase().includes(term)),0)}))
        .filter(item=>item.score>0).sort((a,b)=>b.score-a.score).slice(0,v.service==='exa'?3:limit)
        .map(({row})=>searchHit({title:row.title,url:row.url,description:row.metaDescription,markdown:row.markdown,publishedDate:row.date}))
    }
    if(op==='crawlWebsite'||op==='mapWebsite'){
      const pages=await crawl(v.service,source.url,limit,depth,mode==='provider',signal)
      return op==='crawlWebsite'?pages:{url:source.url,links:pages.filter(row=>(row.title+' '+row.url).toLowerCase().includes(v.query.toLowerCase())).map(({title,url})=>({title,url}))}
    }
    const page=await scrape(v.service,source.url,mode==='provider',signal)
    if(op!=='trackChanges')return page
    const prior=v.previous
    if(prior!=null && (prior.url!==source.url||typeof prior.content!=='string'||prior.content.length>10000))throw fail(400,'The comparison baseline must match this document.')
    return {...page,changeTracking:{changeStatus:!prior?'new':prior.content===page.content?'same':'changed',
      added:prior?page.content.split('\n').filter(line=>line&&!prior.content.split('\n').includes(line)):[],
      removed:prior?prior.content.split('\n').filter(line=>line&&!page.content.split('\n').includes(line)):[]}}
  }
}
