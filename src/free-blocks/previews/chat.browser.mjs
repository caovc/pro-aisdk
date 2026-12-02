import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer, request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createChatServer } from '../../../server/chat.mjs'

const builds = new URL(process.env.SMOKE_SITE_URL || process.argv[2] || 'http://localhost:4173/')
const received = []
let failOnce = false
const model = {
  specificationVersion:'v3',provider:'fieldwork.test',modelId:'reading-room',supportedUrls:{},
  async doStream({prompt}) {
    received.push(prompt.map(message => message.content.map(p=>p.text).join('\n')))
    if (failOnce) { failOnce = false; throw new Error('Test model unavailable') }
    let timer
    return {stream:new ReadableStream({
      start(controller) {
        const id = 'answer'
        controller.enqueue({type:'stream-start',warnings:[]})
        controller.enqueue({type:'text-start',id})
        controller.enqueue({type:'text-delta',id,delta:'Reading the file'})
        timer = setTimeout(()=>{
          controller.enqueue({type:'text-delta',id,delta:' · gateway stream complete.'})
          controller.enqueue({type:'text-end',id})
          controller.enqueue({type:'finish',finishReason:{unified:'stop',raw:'stop'},usage:{
            inputTokens:{total:10,noCache:10,cacheRead:0,cacheWrite:0},outputTokens:{total:9,text:9,reasoning:0},
          }})
          controller.close()
        },450)
      },cancel(){clearTimeout(timer)},
    })}
  },
}
const api = createChatServer(model)
const app = createServer((req,res) => {
  if (req.url === '/api/chat') { api.emit('request',req,res); return }
  const url = new URL(req.url,builds.origin)
  const request = url.protocol === 'https:' ? httpsRequest : httpRequest
  const upstream = request(url,{method:req.method,headers:{...req.headers,host:url.host}}, response=>{
    res.writeHead(response.statusCode,response.headers)
    response.pipe(res)
  })
  upstream.on('error',()=>{res.writeHead(502);res.end()})
  req.pipe(upstream)
})
app.listen(0,'127.0.0.1')
await once(app,'listening')
const site = new URL(builds.pathname, 'http://127.0.0.1:'+app.address().port)
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined})
try {
  for (const width of [1360,390]) {
    const page = await browser.newPage({viewport:{width,height:width===390?844:920},reducedMotion:'reduce'})
    page.setDefaultTimeout(9000)
    const errors = []
    page.on('pageerror',error=>errors.push(error.message))
    for (const slug of ['chat-gpt','chat-claude','chat-grok']) {
      await page.goto(new URL('#free-'+slug,site).href)
      const chat = page.locator('.fw-free-chat')
      const button = (name)=>chat.getByRole('button',{name,exact:true})
      const last = chat.locator('li[data-author=assistant]').last()
      const prompt = chat.getByRole('textbox',{name:'Prompt'})
      await chat.getByRole('heading',{name:'Review the import handoff'}).waitFor()
      await button('Next version').click()
      await chat.getByRole('heading',{name:'Prepare a review packet'}).waitFor()
      await button('Previous version').click()
      await chat.getByText('Review rationale',{exact:true}).click()
      await chat.getByText(/Both cases affect existing records/).waitFor()
      await chat.getByText('2 project notes',{exact:true}).click()
      const [note] = await Promise.all([page.waitForEvent('download'),chat.getByRole('link',{name:'Validation checklist'}).click()])
      assert.match(await readFile(await note.path(),'utf8'), /repeated-row/)
      if (slug !== 'chat-claude') {
        await button('Voice mode').click()
        assert.equal(await prompt.getAttribute('placeholder'),'Type a spoken question…')
        await button('Voice mode').click()
        await button('Sample sources').click()
        assert.equal(await button('Sample sources').getAttribute('aria-pressed'),'true')
      }
      if (slug !== 'chat-gpt') {
        const profiles = chat.getByRole('combobox',{name:'Response profile'})
        assert.equal(await profiles.locator('option').count(), slug==='chat-claude'?3:2)
        await profiles.selectOption(slug==='chat-claude'?'thorough':'brief')
        const effort = button(slug==='chat-claude'?'Detailed notes':'Review steps')
        await effort.click()
        assert.equal(await effort.getAttribute('aria-pressed'),'true')
        await prompt.fill('Summarize the handoff')
        await button('Send').click()
        await last.getByText(/Review checklist/).waitFor()
        await button('Regenerate reply').waitFor()
      } else {
        await button('Find open checks').click()
        await chat.locator('li[data-author=user]').last().getByText('Find open checks',{exact:true}).waitFor()
        await button('Regenerate reply').waitFor()
      }
      await button('New conversation').click()
      await chat.getByText('Start with a question about the sample release.').waitFor()
      const fileText = Array.from({length:80},(_,i)=>'The studio reviewed prototypes and archived the ordinary paper sample '+i).join('\n') + '\nCinnabar owns the lenticular bindery.'
      const filename = slug+'-notes.md'
      await chat.locator('.fw-free-file summary').click()
      await chat.locator('input[type=file][accept=".txt,.md,.csv"]').setInputFiles({name:filename,mimeType:'text/markdown',buffer:Buffer.from(fileText)})
      await chat.getByText('Attach · 1',{exact:true}).waitFor()
      const first = 'Who owns the lenticular bindery?'
      await prompt.fill(first)
      await prompt.press('Control+Enter')
      await last.getByText(/line 81: Cinnabar owns the lenticular bindery/).waitFor()
      await button('Regenerate reply').waitFor()
      const doc = chat.locator('.fw-free-document')
      await doc.locator('summary').click()
      assert.equal(await doc.locator('pre').textContent(), fileText)
      await page.reload()
      await chat.locator('.fw-free-document').getByText(filename).waitFor()
      assert.match(await last.innerText(), /Cinnabar owns the lenticular bindery/)
      await button('New conversation').click()
      await prompt.fill('Another isolated conversation')
      await button('Send').click()
      await last.locator('p').filter({hasText:/For/}).waitFor()
      await button('Stop').click()
      await button('Regenerate reply').waitFor()
      const partial = await last.innerText()
      await button('Regenerate reply').click()
      await last.getByText(/deterministic browser fixture/).waitFor()
      await button('Regenerate reply').waitFor()
      assert.ok((await last.innerText()).length > partial.length)
      await chat.getByText('Conversations',{exact:true}).click()
      await button(first).click()
      await chat.locator('.fw-free-document').getByText(filename).waitFor()
      await prompt.fill('What does the lenticular bindery note say?')
      await button('Send').click()
      await last.getByText(/line 81: Cinnabar owns/).waitFor()
      await button('Regenerate reply').waitFor()

      await chat.getByText('Model connection',{exact:true}).click()
      await chat.getByRole('combobox',{name:'Reply source'}).selectOption('gateway')
      await prompt.fill('Read the entire saved attachment')
      failOnce = true
      await button('Send').click()
      await chat.getByRole('alert').waitFor()
      await button('Regenerate reply').click()
      await last.getByText('Reading the file',{exact:true}).waitFor()
      await last.getByText('Reading the file · gateway stream complete.',{exact:true}).waitFor()
      const prefix = 'Attached file: '+filename+'\n'
      const parts = received.at(-1).filter(text=>text.startsWith(prefix))
      assert.ok(parts.length > 1)
      assert.equal(parts.map(text=>text.slice(prefix.length)).join(''), fileText, 'model receives complete multi-part attachment contents')
      assert.ok(received.at(-1).some(text=>text.includes(first)), 'model receives the earlier question')
      assert.equal(received.at(-1).at(-1), 'Read the entire saved attachment')
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth), true)
      const transcript = chat.locator('.fw-free-transcript')
      await transcript.evaluate(log=>{log.scrollTop=0;log.dispatchEvent(new Event('scroll'))})
      await button('Jump to latest').click()
      assert.ok(await transcript.evaluate(log=>log.scrollHeight-log.scrollTop-log.clientHeight < 4))

      await button('New conversation').click()
      await chat.locator('.fw-free-file summary').click()
      const picture = await page.evaluate(()=>{
        const canvas=document.createElement('canvas');canvas.width=48;canvas.height=24
        canvas.getContext('2d').fillRect(0,0,48,24)
        return canvas.toDataURL('image/png').split(',')[1]
      })
      for (const [action,label] of [['Upload photo','Upload image'],['Take photo','Camera image']]) {
        const [chooser] = await Promise.all([page.waitForEvent('filechooser'),button(action).click()])
        assert.equal(await chooser.element().getAttribute('aria-label'),label)
        await chooser.setFiles({name:'press-sheet.png',mimeType:'image/png',buffer:Buffer.from(picture,'base64')})
        await chat.getByRole('img',{name:'press-sheet.png'}).waitFor()
        await button('Remove photo').click()
      }
      await page.evaluate(()=>{
        Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value: async()=>{
          const canvas=document.createElement('canvas');canvas.width=64;canvas.height=32
          const video=canvas.captureStream(10)
          setTimeout(()=>canvas.getContext('2d').fillRect(0,0,64,32),20)
          return video
        }})
      })
      await button('Take screenshot').click()
      await chat.getByRole('img',{name:'screen-capture.jpg'}).waitFor()
      await button('Send').click()
      await chat.locator('li[data-author=user]').getByText('Review the attached material.').waitFor()
      await last.getByText(/64 × 32 pixels/).waitFor()

      const downloadable = page.getByRole('link',{name:'Download registry JSON'})
      const [download] = await Promise.all([page.waitForEvent('download'),downloadable.click()])
      const registry = JSON.parse(await readFile(await download.path(),'utf8'))
      assert.equal(registry.name, 'free-'+slug)
      assert.match(registry.files.find(f=>f.path.endsWith('.txt')).content,/MIT License/)
      console.log(width, slug, 'full file, saved threads, stop, retry and HTTP model stream verified')
    }
    assert.deepEqual(errors,[])
    await page.close()
  }
} finally {
  await browser.close()
  await new Promise(done=>{app.close(done); app.closeAllConnections()})
}
