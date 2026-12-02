import { chromium } from 'playwright-core'
import { mkdir, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const checks = {
  'supply-shop': async ({ p, s, b, label }) => {
    await label('Ask about supplies').fill('Drawing supplies under $12')
    await b('Ask assistant').click()
    assert.equal(await s.locator('.lab-product-grid').getByRole('article').count(), 1)
    await b('Details for Graphite pencil set').click()
    await s.getByText('Four grades · natural wood').waitFor()
    await b('Add Graphite pencil set').click()
    await b('Back to shelf').click()
    await label('Shopping for').selectOption('drawing')
    await b('Add Blank field atlas').click()
    await b('Prepare estimate').click()
    await s.getByText('Total $26').waitFor()
    const download = p.waitForEvent('download')
    await b('Download estimate').click()
    assert.match(await readFile(await (await download).path(), 'utf8'), /Total \$26/)
    await b('Remove one Graphite pencil set').click()
    assert(!(await b('Download estimate').count()))
    const uri = await s
      .locator('.lab-photo')
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundImage.slice(5, -2))
    const response = await p.request.get(uri)
    assert.equal(response.status(), 200)
    assert((await response.body()).length > 10000)
  },
  'dispatch-room': async ({ p, s, b, label }) => {
    await label('Run a parallel source check').check()
    await label('Interrupt the first source check').check()
    await b('Run planner step').click()
    await b('Pause workflow').click()
    await s.getByText('Checkpoint saved in this browser').waitFor()
    await p.reload()
    assert(await b('Run writer step').isDisabled())
    await b('Resume workflow').click()
    await b('Run source check').click()
    await p.reload()
    await b('Run writer step').click()
    assert(!(await label('Review decision').count()))
    await b('Retry source check').click()
    await label('Review decision').fill('Release the checked brief.')
    await b('Run reviewer step').click()
    const download = p.waitForEvent('download')
    await b('Export handoff').click()
    const text = await readFile(await (await download).path(), 'utf8')
    assert.match(text, /Studio register checked/)
    assert.match(text, /Release the checked brief/)
    await s.getByText('Source check completed after retry').waitFor()
  },
  'knowledge-workbench': async ({ p, s, b, label }) => {
    await label('Import text file').setInputFiles({
      name: 'workshop.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(
        'The press is ready. Indigo linen is on the upper shelf. Wash the brushes after use.',
      ),
    })
    await b('Index document').click()
    await label('Question').fill('indigo')
    await b('Retrieve passages').click()
    await b('Inspect citation workshop.txt, passage 2').click()
    assert.equal(
      await s.locator('.lab-source-reader mark').innerText(),
      'Indigo linen is on the upper shelf.',
    )
    await s.getByText('Matched terms: indigo').waitFor()
    await b('New agent').click()
    await label('Agent name').fill('Linen reader')
    await label('Answer style').selectOption('Quoted evidence')
    await s.getByText('Source access and no-match reply',{exact:true}).click()
    await label('No-match reply').fill('No matching shelf reference.')
    await label('Studio handbook').uncheck()
    await b('Save configuration').click()
    await label('Question').fill('When does the print room open?')
    await b('Retrieve passages').click()
    await s.getByRole('log').getByText('No matching shelf reference.',{exact:true}).waitFor()
    await p.reload()
    assert.equal(await label('Agent name').inputValue(),'Linen reader')
    await p.setViewportSize({width:390,height:844})
    await b('Test chat').click()
    await label('Question').fill('indigo')
    await b('Retrieve passages').click()
    await s.getByRole('log').getByText('“Indigo linen is on the upper shelf.”',{exact:true}).waitFor()
    await b('Inspect citation workshop.txt, passage 2').click()
    assert.equal(await s.locator('.lab-source-reader mark').innerText(),'Indigo linen is on the upper shelf.')
    await b('Configure').click()
    await label('Active agent').selectOption('studio-guide')
    await b('Test chat').click()
    assert.equal(await s.getByRole('log').innerText(),'')

  },
  'team-chat': async ({ p, s, b, label }) => {
    await label('Message').fill('Review the blue proof')
    await b('Send message').click()
    await b('Open artifact for reply 1').click()
    const inspector=s.getByRole('complementary',{name:'Conversation artifact'})
    await inspector.getByRole('heading',{name:'studio-checklist.md'}).waitFor()
    await b('Edit artifact').click()
    await label('Artifact content').fill('# Blue print order\n\nBring two proofs.')
    await p.context().grantPermissions(['clipboard-read','clipboard-write'])
    await b('Copy artifact').click()
    assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),'# Blue print order\n\nBring two proofs.')
    const exported=p.waitForEvent('download')
    await b('Download artifact').click()
    const artifactFile=await exported
    assert.equal(artifactFile.suggestedFilename(),'studio-checklist.md')
    assert.match(await readFile(await artifactFile.path(),'utf8'),/Bring two proofs/)
    await b('Close artifact').click()

    await label('Workspace').selectOption('Reading room')
    assert(!(await s.getByText('Review the blue proof', { exact: true }).count()))
    await label('Workspace').selectOption('Print studio')
    await b('Switch profile').click()
    await b('New profile').click()
    await label('Display name').fill('Map reader')
    await b('Enter workspace').click()
    assert.equal(await s.getByRole('log').innerText(), '')
    await label('Message').fill('Check the river sheet')
    await b('Send message').click()
    await p.reload()
    await s.getByRole('log').getByText('Check the river sheet', { exact: true }).waitFor()
    await b('Switch profile').click()
    await label('Profile').selectOption('guest')
    await b('Enter workspace').click()
    await s.getByRole('log').getByText('Review the blue proof', { exact: true }).waitFor()
    assert(!(await s.getByText('Check the river sheet', { exact: true }).count()))
    await p.setViewportSize({width:390,height:844})
    await b('Open artifact for reply 1').click()
    await inspector.getByRole('heading',{name:'Blue print order'}).waitFor()
    assert(!(await label('Message').isVisible()))
    await b('Close artifact').click()
    await label('Message').fill('Prepare the JSON schema')
    await b('Send message').click()
    await b('Open artifact for reply 2').click()
    const json=JSON.parse(await s.getByLabel('JSON artifact').innerText())
    assert.equal(json.workspace,'Print studio')
    assert.equal(json.request,'Prepare the JSON schema')
    await b('Close artifact').click()
    await label('Workspace').selectOption('Reading room')
    assert(!(await b('Open artifact for reply 1').count()))
    await b('Switch profile').click()
    await s.getByText('Transfer a workspace',{exact:true}).click()
    const backupDownload = p.waitForEvent('download')
    await b('Download workspace').click()
    const backup = await readFile(await (await backupDownload).path())
    await label('Open workspace backup').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:backup})
    await b('Open artifact for reply 1').click()
    await inspector.getByRole('heading',{name:'Blue print order'}).waitFor()


  },
  'support-desk': async ({ s, b }) => {
    await b('Draft from handbook').click()
    await b('Record & resolve').click()
    await b('Reopen case').click()
    assert(await b('Record & resolve').isEnabled())
  },
  'research-notebook': async ({ s, b }) => {
    await b('Suggest finding').click()
    await b('Add to brief').click()
    await b('Download brief').waitFor()
    assert(await s.getByText('1 finding').isVisible())
  },
  'editorial-studio': async ({ p, b, label }) => {
    await label('Format').selectOption('Field report')
    await b('Build outline').click()
    await label('Section 1').fill('Studio visit')
    await b('Create manuscript').click()
    assert.match(await label('Manuscript').inputValue(), /## Studio visit/)
    const download = p.waitForEvent('download')
    await b('Download manuscript').click()
    assert.match(await readFile(await (await download).path(), 'utf8'), /## Studio visit/)
  },
}
const base = process.argv[2] || 'http://localhost:4197',
  out = process.env.TEMPLATE_SCREENSHOTS
if (out) await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || process.env.CHROMIUM || chromium.executablePath(),
  args: ['--no-sandbox'],
})
const failures = []
try {
  await Promise.all(
    Object.entries(checks).map(async ([id, check]) => {
      const p = await browser.newPage({ viewport: { width: 1200, height: 860 } })
      p.setDefaultTimeout(9000)
      try {
        const errors = []
        p.on('pageerror', (e) => errors.push(e.message))
        await p.goto(new URL('#' + id, base.endsWith('/') ? base : base + '/').href, { waitUntil: 'domcontentloaded' })
        const s = p.locator('.lab-template')
        await s.waitFor()
        assert.ok((await s.boundingBox()).width > 620,id + ' has space for desktop panes')
        assert.equal(await s.getAttribute('data-slot'),'card',id + ' uses a ReUI card shell')
        assert.equal(await s.locator('[data-slot="badge"]').count(),1,id + ' uses the template badge')
        assert.ok(await s.locator('button[data-slot="button"]').count() > 0,id + ' renders ReUI controls')
        const b = (name) => s.getByRole('button', { name, exact: true }),
          label = (name) => s.getByLabel(name, { exact: true })
        if (out) await s.screenshot({ path: out + '/' + id + '.png' })
        await check({ p, s, b, label })
        if (out) await s.screenshot({ path: out + '/' + id + '-after.png' })
        await p.setViewportSize({ width: 390, height: 844 })
        await s.scrollIntoViewIfNeeded()
        assert.ok((await s.boundingBox()).width > 300,id + ' fills the mobile preview')
        assert(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
        assert.deepEqual(errors, [])
        console.log('PASS', id)
      } catch (e) {
        failures.push(id)
        console.error('FAIL', id, e.message)
      } finally {
        await p.close()
      }
    }),
  )
} finally {
  await browser.close()
}
if (failures.length) process.exitCode = 1
