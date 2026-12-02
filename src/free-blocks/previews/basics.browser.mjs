import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer,request as http } from 'node:http'
import { request as https } from 'node:https'
import { chromium } from 'playwright-core'
import { createChatServer } from '../../../server/chat.mjs'
import { basicsTestModel } from './basics-test-model.mjs'

const builds=new URL(process.env.SMOKE_SITE_URL||process.argv[2]||'http://localhost:4173')
const log=[],profiles=Object.fromEntries(['default','openai','anthropic','google'].map(name=>[name,basicsTestModel(name,log)]))
const api=createChatServer(profiles.default,undefined,profiles)
const app=createServer((req,res)=>{
  if(req.url==='/api/chat/basics'){api.emit('request',req,res);return}
  const url=new URL(req.url,builds.origin)
  const proxy=(url.protocol==='https:'?https:http)(url,{method:req.method,headers:{...req.headers,host:url.host}},response=>{
    res.writeHead(response.statusCode,response.headers);response.pipe(res)
  })
  proxy.on('error',()=>{res.writeHead(502);res.end()});req.pipe(proxy)
})
app.listen(0,'127.0.0.1');await once(app,'listening')
const site=new URL(builds.pathname,'http://127.0.0.1:'+app.address().port)
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
const page=await browser.newPage({viewport:{width:1360,height:920}})
page.setDefaultTimeout(9000)
const errors=[]
page.on('pageerror',error=>errors.push(error.message))
const view=page.locator('.preview:visible .free-block-canvas').first()
const button=name=>view.getByRole('button',{name,exact:true})
const label=name=>view.getByLabel(name,{exact:true})
async function open(name){await page.goto(new URL('#free-basics-'+name,site).href);await view.getByText('Model settings',{exact:true}).click()}
async function gateway(){await label('Execution mode').selectOption('gateway')}
try {
  await open('generate-text')
  await label('Prompt').fill('atomic field check')
  await button('Generate').click()
  assert.equal(await label('Result').count(),0)
  await view.getByText('Generation complete',{exact:true}).waitFor()
  await gateway()
  await label('Gateway profile').selectOption('google')
  await button('Generate').click()
  await view.getByText('First google · second portion.',{exact:true}).waitFor()
  await label('Prompt').fill('unauthorized')
  await button('Generate').click()
  await view.getByText(/provider rejected the server credential/).waitFor()
  await label('Prompt').fill('retry atomic generation')
  await button('Generate').click()
  await view.getByText('First google · second portion.',{exact:true}).waitFor()

  await open('stream-text');await gateway()
  await label('Prompt').fill('stop this reply');await button('Stream').click()
  await view.getByText('First default',{exact:true}).waitFor()
  await button('Stop').click()
  await view.getByText('Generation stopped',{exact:true}).waitFor()
  assert.equal(await label('Result').innerText(),'First default')
  await label('Prompt').fill('restart stream');await button('Stream').click()
  await view.getByText('Stream closed',{exact:true}).waitFor()
  assert.match(await label('Result').innerText(),/second portion/)
  assert.ok(log.some(row=>row.aborted),'browser cancellation reached the HTTP provider signal')

  await open('stream-object')
  await label('Sample response').selectOption('invalid')
  await button('Stream menu').click()
  await view.getByText(/failed schema validation/).waitFor()
  await gateway()
  await label('Gateway profile').selectOption('anthropic')
  await view.getByRole('textbox',{name:/^Menu brief/}).fill('truncated');await button('Stream menu').click()
  await view.getByText(/failed schema validation/).waitFor()
  await view.getByRole('textbox',{name:/^Menu brief/}).fill('stop menu after first row');await button('Stream menu').click()
  await view.locator('.fs-recipes li h4').filter({hasText:/anthropic/}).waitFor()
  assert.ok(await button('Stop').isVisible())
  await button('Stop').click()
  await view.getByText('Stream stopped.',{exact:true}).waitFor()
  await view.getByRole('textbox',{name:/^Menu brief/}).fill('Citrus for two');await button('Stream menu').click()
  await view.getByText('1 recipe validated',{exact:true}).waitFor()
  await view.getByText('Soda',{exact:true}).waitFor()

  for(const [name,profile] of [['openai','openai'],['claude','anthropic'],['google','google']]){
    await open('generate-object-'+name)
    assert.equal(await view.locator('.fs-recipes li').count(),5)
    await gateway()
    assert.equal(await label('Gateway profile').inputValue(),profile)
    await view.getByRole('textbox',{name:/^Menu brief/}).fill('wrong type');await button('Generate menu').click()
    await view.getByText(/failed schema validation/).waitFor()
    await view.getByRole('textbox',{name:/^Menu brief/}).fill('Blend basil and citrus');await button('Generate menu').click()
    await view.getByRole('heading',{name:profile+' citrus',exact:true}).waitFor()
    await view.getByText('1 recipe validated',{exact:true}).waitFor()
    assert.ok(log.some(row=>row.profile===profile&&row.structured&&row.prompt==='Blend basil and citrus'))
  }
  await page.setViewportSize({width:390,height:844})
  for(const name of ['generate-text','stream-text','stream-object','generate-object-openai','generate-object-claude','generate-object-google']){
    await open(name)
    assert.ok(await view.evaluate(el=>el.scrollWidth<=el.clientWidth+1),name+' at 390px')
  }
  assert.deepEqual(errors,[])
  console.log('Basics browser passed: six routes, atomic and partial results, three profiles, abort, invalid fields, truncated menu, credential rejection and retry.')
}finally{await browser.close();await new Promise(resolve=>app.close(resolve))}
