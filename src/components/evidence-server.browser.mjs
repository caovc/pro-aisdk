import { once } from 'node:events'
import { createServer, request } from 'node:http'
import { readFile } from 'node:fs/promises'
import { simulateStreamingMiddleware, wrapLanguageModel } from 'ai'
import { fixtureModel } from '../agent-controls/model.ts'
import { createChatServer } from '../../server/chat.mjs'
import { createWorkspaceServer, openWorkspaces } from '../../server/workspaces.mjs'

export async function withEvidenceServer(site, check) {
  const file = await readFile(new URL('../../public/answer-streams/release-review.v1.ndjson',import.meta.url))
  const firstLine = file.indexOf(10) + 1
  const db = openWorkspaces(':memory:')
  const accounts = createWorkspaceServer(db,{secure:false})
  const model = fixtureModel(() => ({type:'text',text:'The night coordinator inspects the signal before departure.'}))
  const gateway = createChatServer(wrapLanguageModel({model,middleware:simulateStreamingMiddleware()}))
  const services = [accounts,gateway]
  const ranges = []
  let disconnect = true
  const proxy = createServer((req,res) => {
    if (req.url.endsWith('/answer-streams/release-review.v1.ndjson')) {
      const offset = Number(req.headers.range?.match(/\d+/)?.[0] ?? 0)
      ranges.push(offset)
      res.setHeader('Content-Type','application/x-ndjson')
      if (disconnect) {
        disconnect = false
        res.writeHead(200,{'Content-Length':file.length})
        res.write(file.subarray(0, firstLine + 5))
        const timer = setTimeout(()=>res.destroy(),120)
        res.on('close',()=>clearTimeout(timer))
      } else {
        res.writeHead(206,{'Content-Range':'bytes '+offset+'-'+(file.length-1)+'/'+file.length})
        const cut = file.indexOf(Buffer.from('紙'),offset) + 1
        res.write(file.subarray(offset,cut))
        setTimeout(()=>res.end(file.subarray(cut)),20)
      }
      return
    }
    const target = req.url.startsWith('/api/workspaces/') ? new URL('http://127.0.0.1:'+accounts.address().port)
      : req.url === '/api/chat' ? new URL('http://127.0.0.1:'+gateway.address().port) : site
    const remote = request(new URL(req.url,target),{method:req.method,headers:{...req.headers,host:target.host}},response=>{
      res.writeHead(response.statusCode,response.headers)
      response.pipe(res)
    })
    remote.on('error',()=>res.destroy()); req.pipe(remote)
  })
  services.push(proxy)
  try {
    for (const service of services) { service.listen(0,'127.0.0.1'); await once(service,'listening') }
    const root = new URL(site.pathname,'http://127.0.0.1:'+proxy.address().port)
    await check({root,db,file,firstLine,ranges})
  } finally {
    await Promise.all(services.filter(service=>service.listening).map(service=>new Promise(resolve=>{service.close(resolve);service.closeAllConnections()})))
    db.close()
  }
}
