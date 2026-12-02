import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createServer } from 'vite'

const root = resolve(import.meta.dirname, '..')
const readJson = async name => JSON.parse(await readFile(resolve(root, name), 'utf8'))
const inventory = await readJson('docs/inventory.json')
const visual = await readJson('docs/visual-review.json')
const vite = await createServer({root, server:{middlewareMode:true, hmr:false}, appType:'custom'})
let catalog
try {
  catalog = (await vite.ssrLoadModule('/src/library.ts')).catalog
} finally {
  await vite.close()
}
const ids = new Set(catalog.map(item => item.id))
assert.equal(ids.size, catalog.length, 'Every published example needs a unique route.')
// The first gallery contained 51 Blocks. Keep every historical URL reachable as the catalog grows.
const earlyLog = await readFile(resolve(root, 'docs/EARLY-BLOCKS.md'), 'utf8')
const earlyIds = [...earlyLog.matchAll(/^\| \[[^\]]+\]\(https:\/\/caovc\.github\.io\/pro-aisdk\/#([a-z0-9-]+)\)/gm)].map(match => match[1])
assert.equal(new Set(earlyIds).size, 51, 'Every baseline Block needs an entry in the historical review.')
for (const id of earlyIds) assert.ok(catalog.some(entry => entry.id === id && entry.group === 'Blocks'), 'Lost historical Block #' + id)
await access(resolve(root, 'public/qa/early-blocks.pdf'))
const upstream = new Map(inventory.entries.map(row => [row.url, row.status]))
assert.equal(upstream.size, inventory.entries.length, 'Every reference must appear once in the development ledger.')
for (const row of inventory.entries) {
  if (row.status === 'verified') {
    assert.ok(row.acceptance?.scope && /^[a-f0-9]{7,40}$/.test(row.acceptance.commit), row.url + ' needs a scoped, versioned acceptance record.')
    assert.ok(row.acceptance.localIds?.length && row.acceptance.localIds.every(id => row.localIds.includes(id)), row.url + ' needs the exact demos used for acceptance.')
    await Promise.all([row.acceptance.test,row.acceptance.notes].map(file => access(resolve(root,file))))
  }
  for (const id of row.localIds) assert.ok(ids.has(id), row.url + ' points to unknown #' + id)
}
const expected = catalog.filter(item => item.group !== 'Templates').map(item => item.id).sort()
const recorded = visual.entries.map(item => item.localId).sort()
assert.deepEqual(recorded, expected, 'The visual ledger must cover exactly the published Block and Component routes.')
assert.equal(visual.summary.routes, expected.length)
const previews = catalog
await Promise.all(previews.map(item => access(resolve(root,'public/previews/' + item.id + '.webp'))))
for (const row of visual.entries) {
  assert.ok(row.evidence?.trim() && row.remaining?.trim(), row.localId + ' is missing visual observations or the remaining scope.')
  await access(resolve(root,'docs',row.notesFile))
  if (row.browserCheck) {
    assert.match(row.browserCheck.revision,/^[a-f0-9]{7,40}$/)
    await access(resolve(root,row.browserCheck.script))
  }
  for (const ref of row.publicReferences) {
    assert.ok(upstream.has(ref.detail), row.localId + ' has a missing public reference.')
    assert.equal(ref.inventoryStatus, upstream.get(ref.detail), row.localId + ' has a stale reference status.')
  }
}
console.log(catalog.length + ' entries, ' + expected.length + ' visual records, ' + previews.length + ' preview images and ' + upstream.size + ' public references verified.')
