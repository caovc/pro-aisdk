import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server=process.env.SMOKE_SITE_URL?null:await createServer({server:{host:'127.0.0.1',port:0}})
await server?.listen()
const site=new URL(process.env.SMOKE_SITE_URL || server.resolvedUrls.local[0])
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
const context=await browser.newContext()
const page=await context.newPage(),other=await context.newPage()
const errors=[]
for(const p of [page,other]){p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message))}
const demo=page.locator('.preview:visible .fwo-notebook').first()
const inbox=other.locator('.preview:visible .fwo-notebook').first()
const section=label=>demo.getByText(label,{exact:true})
const field=label=>demo.getByLabel(label,{exact:true})
const action=name=>demo.getByRole('button',{name,exact:true})
const open=async id=>{await page.goto(new URL('#'+id,site).href);await demo.waitFor()}
const nbutton=(name)=>inbox.getByRole('button',{name,exact:true})
const openClock=async()=>{
  const form=field('Test date and time (UTC)')
  if(!await form.isVisible())await section('Delivery clock').click()
}
const clock=async value=>{
  await openClock()
  await field('Test date and time (UTC)').fill(value)
  await action('Apply test clock').click()
  await section('Test clock · '+new Date(value+'Z').toISOString()).waitFor()
}
try {
  await open('quiet-hours')
  await field('Schedule timezone').selectOption('America/New_York')
  for(const day of ['Sun','Tue','Wed','Thu','Fri','Sat'])await action(day).click()
  await clock('2026-12-08T03:30')
  await section('The scheduled window is active.').waitFor()
  await open('notification-preferences')
  await field('Evaluation finished: Email').check()
  await field('Workspace changes: In-app').check()
  // Keep a real IndexedDB writer active in another tab during reload. The
  // preferences must stay non-interactive until the persisted record is read.
  await other.goto(new URL('#notification-center',site).href)
  await other.evaluate(async()=>{
    await new Promise((resolve,reject)=>{
      const open=indexedDB.open('fieldwork.planning.v1')
      open.onerror=()=>reject(open.error)
      open.onsuccess=()=>{
        const db=open.result,tx=db.transaction('records','readwrite'),store=tx.objectStore('records')
        let held=true
        window.releaseNotificationRead=()=>{held=false}
        tx.oncomplete=()=>db.close()
        function keepActive() {
          const read=store.get('observability-quality-v1')
          read.onsuccess=()=>{resolve();if(held)keepActive()}
        }
        keepActive()
      }
    })
  })
  await page.reload()
  await section('Loading saved notifications…').waitFor()
  assert.equal(await field('Workspace changes: In-app').count(),0)
  await other.evaluate(()=>window.releaseNotificationRead())
  assert.ok(await field('Workspace changes: In-app').isChecked())
  await open('eval-run-history')
  await section('Evaluate a new run').click()
  await field('Run name').fill('Overnight pickup')
  await action('Record run').click()
  await section('3 saved snapshots').waitFor()
  await other.goto(new URL('#notification-center',site).href)
  await nbutton('Inbox').focus()
  await other.keyboard.press('Escape')
  await inbox.getByRole('dialog',{name:'Notifications'}).waitFor({state:'hidden'})
  await inbox.getByRole('button',{name:'Notifications 2',exact:true}).click()
  await nbutton('Queue (2)').click()
  await inbox.getByText('Overnight pickup finished',{exact:true}).waitFor()
  await inbox.getByText('Overnight pickup triggered a quality alert',{exact:true}).waitFor()
  assert.equal(await inbox.getByText('Held',{exact:true}).count(),2)
  await nbutton('Inbox').click()
  assert.equal(await inbox.getByText('Overnight pickup finished',{exact:true}).count(),0)
  await open('quiet-hours')
  await field('Let quality alerts through').check()
  await inbox.getByText('Overnight pickup triggered a quality alert',{exact:true}).waitFor()
  assert.equal(await inbox.getByText('Overnight pickup finished',{exact:true}).count(),0)
  await clock('2026-12-08T12:00')
  await inbox.getByText('Overnight pickup finished',{exact:true}).waitFor()
  await inbox.getByText('Overnight pickup finished',{exact:true}).click()
  await nbutton('Archive Overnight pickup finished').click()
  await nbutton('Archived').click()
  await inbox.getByText('Overnight pickup finished',{exact:true}).waitFor()
  await other.reload()
  await nbutton('Undo last inbox change').click()
  await inbox.getByText('Overnight pickup finished',{exact:true}).waitFor()
  await nbutton('Mark all read').click()
  await inbox.getByText('0 unread',{exact:true}).waitFor()
  await nbutton('Undo last inbox change').click()
  await inbox.getByText('4 unread',{exact:true}).waitFor()
  await nbutton('Queue (2)').click()
  assert.equal(await inbox.getByText('Outbox',{exact:true}).count(),2)
  await inbox.getByText('Overnight pickup finished',{exact:true}).click()
  await inbox.getByText('Email delivery requires a configured server transport.',{exact:true}).waitFor()
  await nbutton('Inbox').click()

  await open('audit-log')
  await section('Record a workspace event').click()
  await field('Actor').fill('Rae')
  await field('Target').fill('Delivery notebook')
  await action('Record event').click()
  await inbox.getByText('Viewed notebook · Delivery notebook',{exact:true}).waitFor()
  await page.reload()
  await demo.getByText('Rae · Delivery notebook',{exact:true}).waitFor()
  await open('notification-preferences')
  await field('Workspace changes: In-app').uncheck()
  await section('Test delivery').click()
  await field('Preview an event').selectOption('Workspace changes')
  await action('Create test event').click()
  await section('Workspace changes is muted.').waitFor()
  assert.equal(await inbox.getByText('Test · Workspace changes',{exact:true}).count(),0)
  await page.setViewportSize({width:390,height:844})
  for(const id of ['notification-center','notification-preferences','quiet-hours']){
    await open(id)
    assert.ok(await demo.evaluate(el=>el.scrollWidth<=el.clientWidth+1),id+' fits 390px')
  }
  assert.deepEqual(errors,[])
  console.log('Notification browser passed: evaluation and audit events, preferences, weekday timezone, overnight hold, bypass, release, outbox, undo and mobile.')
} finally {await browser.close();await server?.close()}
