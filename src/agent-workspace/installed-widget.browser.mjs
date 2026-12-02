import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'

export async function verifyInstalledWidget(context, snippet, name, greeting) {
  const host = createServer((_req,res) => {
    res.writeHead(200, { 'Content-Type':'text/html; charset=utf-8' })
    res.end('<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>'+snippet+'</body></html>')
  })
  host.listen(0,'127.0.0.1')
  await once(host,'listening')
  const page = await context.newPage()
  try {
    await page.setViewportSize({width:390,height:844})
    await page.goto('http://127.0.0.1:'+host.address().port)
    const frame=page.frameLocator('iframe')
    await frame.locator('[data-reui][data-slot="card"]').waitFor()
    await frame.getByText(name,{exact:true}).waitFor()
    await frame.getByText(greeting,{exact:true}).waitFor()
    const url = new URL(await page.locator('iframe').getAttribute('src'))
    assert.notEqual(url.origin,new URL(page.url()).origin)
    assert.match(url.pathname,/\/embed\.html$/)
    assert.equal(await frame.locator('.detail-layout').count(),0)
    await frame.getByRole('button',{name:'Check a shipment',exact:true}).click()
    await frame.getByText('The studio dispatches packed editions with the afternoon van.',{exact:true}).waitFor()
    await page.reload()
    await frame.getByText('The studio dispatches packed editions with the afternoon van.',{exact:true}).waitFor()
    await frame.getByRole('button',{name:'Clear conversation'}).click()
    await frame.getByRole('button',{name:'Check a shipment'}).waitFor()
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  } finally { await page.close(); await new Promise(resolve=>host.close(resolve)) }
}
