import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { chromium } from 'playwright-core'
import { createChatServer } from '../../../server/chat.mjs'

const url=new URL(process.env.SMOKE_SITE_URL || process.argv[2] || 'http://127.0.0.1:5173/')
const local=['127.0.0.1','localhost','[::1]'].includes(url.hostname)
let rejectReader=false
const upstream=createServer((req,res)=>{
  if(rejectReader && req.url.startsWith('/reader/')){rejectReader=false;res.writeHead(429);return res.end('later')}
  if(req.url.startsWith('/markdown/')&&req.url.includes('%2F')){res.writeHead(400);return res.end('invalid path')}
  res.end('Title: Community proof\nURL Source: https://example.com/\nMarkdown Content:\n# Newsroom\nRead the [paper guide](paper.html). ![Proof](proof.png)')
})
upstream.listen(0,'127.0.0.1');await once(upstream,'listening')
const api=createChatServer(undefined,undefined,undefined,{keys:{},request:(address,options)=>{
  const route=new URL(address)
  assert.ok(['r.jina.ai','markdown.new'].includes(route.hostname))
  return fetch('http://127.0.0.1:'+upstream.address().port+(route.hostname==='r.jina.ai'?'/reader':'/markdown')+route.pathname,options)
}})
api.listen(0,'127.0.0.1');await once(api,'listening')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'})
try {
  for(const width of [1360,390]){
    const context=await browser.newContext({viewport:{width,height:width===390?844:900}})
    if(local)await context.route('**/api/chat/web-tools',async r=>{
      const response=await r.fetch({url:'http://127.0.0.1:'+api.address().port+'/api/chat/web-tools'})
      await r.fulfill({response})
    })
    const page=await context.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const view=page.locator('.web-tool'), panel=view.locator('.web-service')
    const action=name=>panel.getByRole('button',{name,exact:true})
    const results=()=>panel.getByRole('region',{name:'HTTP tool result'})
    async function open(suffix){
      await page.goto(new URL('#free-basics-tool-'+suffix,url).href,{waitUntil:'domcontentloaded'})
      await view.waitFor()
      await panel.locator(':scope > summary').click()
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth))
      if(!local)await panel.getByText(/in a local checkout/).waitFor()
    }
    await open('search-exa')
    await view.getByText('Import a public HTML document',{exact:true}).click()
    await view.getByLabel('Original document address').fill('https://example.com/archive/entry.html')
    await view.getByLabel('Saved HTML file').setInputFiles({name:'entry.html',mimeType:'text/html',buffer:Buffer.from('<main><h1>Imported folio</h1><p>Observed quartz edition.</p><a href="proof.html">Proof</a></main>')})
    await view.getByRole('button',{name:'Import document',exact:true}).click()
    await view.getByLabel('Search studio notes').fill('quartz')
    await view.getByRole('button',{name:'Search',exact:true}).click()
    const imported=view.getByRole('link',{name:/Imported folio/})
    assert.equal(await imported.getAttribute('href'),'https://example.com/archive/entry.html')
    if(local){
      await panel.getByLabel('Research query').fill('paper')
      await action('Run tool').click()
      await results().getByText(/^[1-3] results$/).waitFor()
      await panel.getByLabel('Tool operation').selectOption('searchForUrlsContent')
      await action('Run tool').click()
      await results().getByText('2 results',{exact:true}).waitFor()
      await panel.getByLabel('Tool operation').selectOption('searchWikipedia')
      await panel.getByLabel('Run with').selectOption('provider')
      await action('Run tool').click()
      await panel.getByRole('alert').getByText(/Set EXA_API_KEY/).waitFor()
    }
    await open('search-firecrawl')
    if(local){
      await panel.getByLabel('Tool operation').selectOption('mapWebsite')
      await action('Run tool').click()
      await results().getByText('Source links · 3').click()
      await results().getByRole('link',{name:/binding/i}).waitFor()
      await panel.getByLabel('Tool operation').selectOption('trackChanges')
      await action('Run tool').click()
      await results().getByText('Change status · new').waitFor()
      await action('Run tool').click()
      await results().getByText('Change status · same').waitFor()
    }
    await open('scrape-cheerio')
    if(local){
      await panel.getByLabel('Tool operation').selectOption('crawlWebsite')
      await panel.getByLabel('Result limit').fill('2')
      await action('Run tool').click()
      await results().getByText('2 results',{exact:true}).waitFor()
      assert.equal(await results().locator('article').count(),2)
    }
    await open('scrape-jina')
    if(local){
      await panel.getByLabel('Run with').selectOption('provider')
      rejectReader=true
      await action('Run tool').click()
      await panel.getByRole('alert').getByText(/rate limited/).waitFor()
      await action('Retry tool').click()
      await results().getByText('Community proof',{exact:true}).waitFor()
      await results().getByText('Images · 1').click()
      assert.ok(await results().getByRole('link',{name:/proof.png/}).getAttribute('href'))
    }
    await open('scrape-markdown-new')
    if(local){
      await panel.getByLabel('Run with').selectOption('provider')
      await action('Run tool').click()
      await results().getByRole('heading',{name:'Community proof'}).waitFor()
      await results().getByText('Inspect response JSON').click()
      assert.match(await results().innerText(),/Newsroom/)
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth))
    assert.deepEqual(errors,[])
    await context.close()
  }
  console.log('Five public-document tools passed on desktop and mobile, including HTML import, bounded crawl, change tracking and reader recovery.')
} finally {
  await browser.close()
  for(const s of [api,upstream])await new Promise(resolve=>{s.close(resolve);s.closeAllConnections()})
}
