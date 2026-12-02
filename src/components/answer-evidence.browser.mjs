import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer, request } from 'node:http'
import { join } from 'node:path'
import { PDFDocument } from 'pdf-lib'
import { mkdir, readFile } from 'node:fs/promises'
import { simulateStreamingMiddleware, wrapLanguageModel } from 'ai'
import { fixtureModel } from '../agent-controls/model.ts'
import { createChatServer } from '../../server/chat.mjs'
import { createInvite, createWorkspaceServer, openWorkspaces } from '../../server/workspaces.mjs'

export async function checkAnswerEvidence(browser, site) {
  if (!['localhost','127.0.0.1','[::1]'].includes(site.hostname)) return
  const file = await readFile(new URL('../../public/answer-streams/release-review.v1.ndjson',import.meta.url))
  const firstLine = file.indexOf(10) + 1
  const db = openWorkspaces(':memory:')
  const accounts = createWorkspaceServer(db,{secure:false})
  const model = fixtureModel(() => ({type:'text',text:'The night coordinator inspects the signal before departure.'}))
  const gateway = createChatServer(wrapLanguageModel({model,middleware:simulateStreamingMiddleware()}))
  const services = [accounts,gateway]
  const contexts = []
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
    async function client(width) {
      const context = await browser.newContext({viewport:{width,height:850}})
      contexts.push(context)
      const page = await context.newPage()
      page.setDefaultTimeout(8000)
      const preview = page.locator('main.detail-main .preview')
      const button = name => preview.getByRole('button',{name,exact:true})
      const open = async id => { await page.goto(new URL('#'+id,root).href); await preview.waitFor() }
      async function account(name,register = false) {
        await preview.getByText('Save or transfer source files',{exact:true}).click()
        await button('Connect account').click()
        if (register) await button('Create account').click()
        await preview.getByLabel('Account name',{exact:true}).fill(name)
        await preview.getByLabel('Password',{exact:true}).fill('Northern-source-file-52')
        if(register) await preview.getByLabel('Invitation code',{exact:true}).fill(createInvite(db))
        await button(register ? 'Register workspace' : 'Open workspace').click()
        await button('Save this tab to account').waitFor()
      }
      return {page,preview,button,open,account}
    }
    const capture = process.env.ANSWER_EVIDENCE_CAPTURE_DIR
    if (capture) await mkdir(capture,{recursive:true})
    const first = await client(1360)
    await first.open('knowledge-sources')
    const source = '# Night dispatch\r\nThe earlier signal remains green.\r\n\r\nAn independent 中文 note.\nThe night coordinator inspects the signal before departure.'
    await first.preview.getByLabel('Import knowledge files').setInputFiles({name:'dispatch.md',mimeType:'text/markdown',buffer:Buffer.from(source)})
    await first.preview.getByText('dispatch.md',{exact:true}).click()
    await first.preview.getByLabel('Search knowledge sources').fill('signal')
    await first.button('Read source').click()
    await first.button('Next match').click()
    const reader = first.preview.getByRole('region',{name:'Source reader for dispatch.md'})
    assert.equal(await reader.locator('mark').innerText(),'signal')
    await reader.getByText(/Line 5 · Characters/).waitFor()
    assert.equal((await reader.locator('pre').textContent()).replaceAll('\r\n','\n'),source.replaceAll('\r\n','\n'))
    await first.account('source-editor',true)
    await first.button('Save this tab to account').click()
    await first.preview.getByText('Saved account revision 1.').waitFor()
    const second = await client(390)
    await second.open('knowledge-sources'); await second.account('source-editor')
    await second.button('Load account copy').click()
    await second.preview.getByText('dispatch.md',{exact:true}).waitFor()
    const isolated = await client(390)
    await isolated.open('knowledge-sources'); await isolated.account('source-guest',true)
    await isolated.button('Load account copy').click()
    await isolated.preview.getByText('This account has no saved copy yet.').waitFor()
    const pdf = await PDFDocument.create()
    pdf.addPage().drawText('Cover sheet')
    pdf.addPage().drawText('The violet proof belongs to the library archivist.')
    await first.preview.getByLabel('Search knowledge sources').fill('')
    await first.preview.getByLabel('Import knowledge files').setInputFiles({name:'proof.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())})
    await first.preview.locator('.aui-source-list summary').filter({hasText:'proof.pdf'}).waitFor()
    await first.button('Save this tab to account').click()
    await first.preview.getByText('Saved account revision 2.').waitFor()
    await second.button('Save this tab to account').click()
    await second.preview.getByText(/Another session saved a newer version/).waitFor()
    await second.button('Load account copy').click()
    await second.preview.getByText('proof.pdf',{exact:true}).waitFor()
    await second.open('ai-answer')
    await second.button('From sources').click()
    const question = second.preview.getByLabel('Question for your sources')
    await question.fill('Night coordinator signal departure')
    await second.button('Find supporting passages').click()
    await second.preview.getByRole('button',{name:'Source: dispatch.md',exact:true}).first().click()
    const cite = second.preview.getByRole('region',{name:'Source reader for dispatch.md'})
    await cite.getByText(/Line 5 · Characters/).waitFor()
    assert.equal(await cite.locator('mark').innerText(),'The night coordinator inspects the signal before departure.')
    await second.preview.getByText('Synthesize evidence with a model',{exact:true}).click()
    await second.button('Generate draft').click()
    await second.button('Use model draft').click()
    await second.preview.getByRole('region',{name:'Model synthesis'}).getByText(/The night coordinator/).waitFor()
    await question.fill('violet archivist')
    await second.button('Find supporting passages').click()
    await second.preview.getByRole('button',{name:'Source: proof.pdf',exact:true}).first().click()
    const pdfReader = second.preview.getByRole('region',{name:'Source reader for proof.pdf'})
    await pdfReader.getByText(/Page 2 · Line 2/).waitFor()
    assert.match(await pdfReader.locator('mark').innerText(), /violet proof belongs/)
    if (capture) await second.preview.screenshot({path:join(capture,'pdf-citation.png')})
    await question.fill('submarine rudders')
    await second.button('Find supporting passages').click()
    await second.preview.getByText('No supporting passages matched this question.').waitFor()

    await first.open('message-actions')
    const answer = first.preview.getByRole('region',{name:'Answer about release'})
    await answer.getByText('Regenerate with a model',{exact:true}).click()
    await answer.getByRole('button',{name:'Generate draft'}).click()
    await answer.getByRole('button',{name:'Use model draft'}).click()
    await answer.getByText('Gateway model',{exact:true}).waitFor()
    await first.page.reload()
    await answer.getByText('The night coordinator inspects the signal before departure.',{exact:true}).waitFor()
    await first.open('interrupted-reply'); await first.button('HTTP stream').click()
    await first.button('Stream recording').click()
    await first.preview.getByRole('alert').waitFor()
    await first.preview.getByRole('status').filter({hasText:'1 parts · '+firstLine+' bytes'}).waitFor()
    if (capture) await first.preview.locator('.ar-stage').screenshot({path:join(capture,'interrupted.png')})
    await first.page.reload()
    await first.button('HTTP stream').click()
    await first.button('Resume recording').click()
    await first.preview.getByRole('status').filter({hasText:'Reply complete'}).waitFor()
    if (capture) await first.preview.locator('.ar-stage').screenshot({path:join(capture,'recovered.png')})
    assert.deepEqual(ranges,[0,firstLine])
    assert.equal(await first.preview.getByLabel('Received reply').textContent(),file.toString().trim().split('\n').map(line=>JSON.parse(line).text).join(''))
    await first.open('ai-answer'); await first.button('HTTP stream').click()
    await first.preview.getByRole('status').filter({hasText:'Reply complete'}).waitFor()
    assert.ok(await second.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    console.log('Verified exact imported source locations, authenticated transfer, model regeneration, and HTTP recovery after a real TCP disconnect.')
  } finally {
    await Promise.all(contexts.map(context=>context.close()))
    await Promise.all(services.filter(service=>service.listening).map(service=>new Promise(resolve=>{service.close(resolve);service.closeAllConnections()})))
    db.close()
  }
}
