import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import test from 'node:test'
import { createWebTools } from './web-tools.mjs'
import { webSources } from '../src/free-blocks/previews/web-sources.ts'

const base=webSources[0].url
const options=(service,operation,changes={})=>({service,operation,source:'edition',mode:'collection',limit:3,depth:2,query:'paper',...changes})

test('controlled HTTP corpus and provider responses exercise the five tool packages', async t=>{
  const log=[]
  let wording='Original paper edition',deny=0,rejectEncoded=false
  const server=createServer(async(req,res)=>{
    const path=new URL(req.url,'http://fixture.invalid'),body=[]
    for await(const chunk of req)body.push(chunk)
    const sent=body.length?JSON.parse(Buffer.concat(body)):undefined
    log.push({path:path.pathname,body:sent,headers:req.headers})
    if(deny){res.writeHead(deny);return res.end('controlled failure')}
    function json(data){res.setHeader('content-type','application/json');res.end(JSON.stringify(data))}
    if(path.pathname.startsWith('/document/')){
      const slug=path.pathname.split('/').pop()
      res.setHeader('content-type','text/html')
      return res.end('<html><head><title>'+slug+' paper</title><meta name="description" content="Paper notes"></head><body><main><h1>Paper work</h1><p>'+wording+'</p>'+
        '<p>Reference <a href="binding.html#paper">binding guide</a>. <a href="binding.html#paper">duplicate</a></p><p><img alt="Edition" src="cover.webp"/></p>'+
        '<a href="delivery.html">dispatch</a><a href="https://outside.example/path">external</a><a href="#top">top</a><img src="cover.webp">'+
        '<script>privateScriptText</script><noscript>not page content</noscript></main></body></html>')
    }
    if(rejectEncoded && path.pathname.startsWith('/markdown/') && path.pathname.includes('%2F')){res.writeHead(400);return res.end('Invalid URL')}
    if(path.pathname.startsWith('/reader/')||path.pathname.startsWith('/markdown/'))
      return res.end('Title: Paper archive\nURL Source: '+base+'\nMarkdown Content:\n# New edition\n[Guide](binding.html) [Guide](binding.html) ![Cover](cover.webp)')
    if(['/exa/search','/exa/contents'].includes(path.pathname))return json({results:[{title:'Paper',url:'https://example.com/',publishedDate:'2026-10-01',text:'Public source'}]})
    if(path.pathname==='/fire/v2/search')return json({success:true,data:{web:[{metadata:{title:'Field research',sourceURL:base},markdown:'# Paper'}]}})
    if(path.pathname==='/fire/v2/map')return json({success:true,links:[{title:'Paper',url:base}]})
    if(path.pathname==='/fire/v2/crawl')return json({success:true,id:'example-run'})
    if(path.pathname==='/fire/v2/crawl/example-run')return json({success:true,status:'completed',data:[{metadata:{sourceURL:base,title:'Edition'},markdown:'Paper edition'}]})
    if(path.pathname==='/fire/v2/scrape')return json({success:true,data:{metadata:{title:'Edition'},markdown:'# Paper',links:[base],changeTracking:{changeStatus:'changed'}}})
    res.writeHead(404);res.end()
  })
  server.listen(0,'127.0.0.1');await once(server,'listening')
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections()}))
  const site='http://127.0.0.1:'+server.address().port
  const routes={'r.jina.ai':'/reader','markdown.new':'/markdown','api.exa.ai':'/exa','api.firecrawl.dev':'/fire'}
  const execute=createWebTools({
    request:(address,init)=>{const url=new URL(address);assert.ok(Object.hasOwn(routes,url.hostname));return fetch(site+routes[url.hostname]+url.pathname,init)},
    readSource:async(source,signal)=>(await fetch(site+'/document/'+source.id,{signal})).text(),
    keys:{EXA_API_KEY:'fixture-exa',FIRECRAWL_API_KEY:'fixture-fire'},
  })
  const run=(service,op,changes)=>execute(options(service,op,changes),AbortSignal.timeout(4000))
  const html=await run('cheerio','scrapeUrl')
  assert.deepEqual(Object.keys(html).sort(),['content','images','links','metaDescription','title'])
  assert.equal(html.title,'edition paper')
  assert.equal(html.metaDescription,'Paper notes');assert.ok(!html.content.includes('privateScriptText'))
  assert.equal(html.links.length,3);assert.equal(html.images.length,1)
  const pages=await run('cheerio','crawlWebsite',{limit:2})
  assert.deepEqual(pages.map(page=>page.url),[base,webSources[1].url])
  assert.ok(!log.some(row=>row.path.includes('outside')))
  assert.equal((await run('jina','crawlWebsite',{limit:2})).length,2)
  const outline=await run('jina','scrapeUrl',{mode:'provider'})
  assert.equal(outline.title,'Paper archive');assert.equal(outline.metaDescription,'');assert.equal(outline.links.length,1);assert.equal(outline.images.length,1)
  assert.ok(log.some(row=>row.path==='/reader/'+encodeURIComponent(base)))
  const md=await run('markdown-new','scrapeUrl',{mode:'provider'})
  assert.equal(md.url,base);assert.equal(md.title,'Paper archive');assert.match(md.markdown,/^# New edition/)
  assert.ok(log.some(row=>row.path==='/markdown/'+encodeURIComponent(base.replace(/^https?:\/\//,''))))
  rejectEncoded=true
  assert.equal((await run('markdown-new','scrapeUrl',{mode:'provider'})).title,'Paper archive')
  assert.equal(log.at(-1).path,'/markdown/'+base.replace(/^https?:\/\//,''))
  const hits=await run('exa','searchWeb')
  assert.equal(hits.length,3);assert.equal((await run('exa','searchWeb',{query:'none-of-these-xyz'})).length,0)
  const exa=await run('exa','searchWeb',{mode:'provider'})
  assert.equal(exa[0].publishedDate,'2026-10-01');assert.equal(log.at(-1).body.numResults,3)
  assert.equal(log.at(-1).headers['x-api-key'],'fixture-exa')
  const collected=await run('exa','searchForUrlsContent',{sourceIds:['edition','binding']})
  assert.equal(collected.length,2);assert.ok(collected.every(page=>page.text.includes('paper')))
  for(const [op,query] of [['searchWikipedia','paper wikipedia page:'],['searchReddit','paper'],['searchNews','[paper] latest news:']]){
    await run('exa',op,{mode:'provider'})
    assert.equal(log.at(-1).body.query,query);assert.deepEqual(log.at(-1).body.includeText,['paper'])
  }
  await run('exa','searchForUrlsContent',{mode:'provider',sourceIds:['binding','delivery']})
  assert.equal(log.at(-1).path,'/exa/contents');assert.deepEqual(log.at(-1).body.urls,[webSources[1].url,webSources[2].url])
  assert.equal((await run('firecrawl','searchWeb',{mode:'provider'}))[0].title,'Field research')
  assert.equal(log.at(-1).headers.authorization,'Bearer fixture-fire')
  const first=await run('firecrawl','trackChanges'),again=await run('firecrawl','trackChanges',{previous:first})
  assert.equal(first.changeTracking.changeStatus,'new');assert.equal(again.changeTracking.changeStatus,'same')
  wording='Revised paper edition'
  const revised=await run('firecrawl','trackChanges',{previous:first})
  assert.deepEqual(revised.changeTracking.added,['Revised paper edition'])
  assert.deepEqual(revised.changeTracking.removed,['Original paper edition'])
  for(const op of ['mapWebsite','trackChanges','crawlWebsite','scrapeUrl'])assert.ok(await run('firecrawl',op,{mode:'provider'}))
  assert.ok(log.some(row=>row.path==='/fire/v2/crawl' && row.body.maxDiscoveryDepth===2))
  for(const status of [403,404,429]){
    deny=status;await assert.rejects(run('jina','scrapeUrl',{mode:'provider'}),e=>e.status===status)
  }
  const count=log.length
  await assert.rejects(run('cheerio','scrapeUrl',{source:'unlisted'}),e=>e.status===400)
  await assert.rejects(run('cheerio','crawlWebsite',{limit:15}),e=>e.status===400)
  assert.equal(log.length,count)
  deny=0
  assert.equal((await run('markdown-new','scrapeUrl',{mode:'provider'})).title,'Paper archive')
})

test('shipped source files work offline; malformed provider responses and missing keys surface errors', async()=>{
  const run=createWebTools({keys:{},request:()=>{throw new Error('unexpected network')}})
  const signal=AbortSignal.timeout(3000)
  assert.equal((await run(options('cheerio','scrapeUrl'),signal)).title,'Edition handoff')
  assert.equal((await run(options('markdown-new','scrapeUrl'),signal)).url,base)
  await assert.rejects(run(options('exa','searchWeb',{mode:'provider'}),signal),e=>e.status===503)
  await assert.rejects(run(options('firecrawl','searchWeb',{mode:'provider'}),signal),e=>e.status===503)
  const bad=createWebTools({keys:{EXA_API_KEY:'fixture'},request:async()=>new Response('not JSON')})
  await assert.rejects(bad(options('exa','searchWeb',{mode:'provider'}),signal),e=>e.status===502)
})
