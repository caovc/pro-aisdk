import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

const items = JSON.parse(readFileSync(new URL('./items.json', import.meta.url), 'utf8')) as {
  slug: string, source: string, sha256: string, files: string[]
}[]

test('each free block has a downloadable source package with attribution and valid TypeScript syntax', () => {
  const inventory = JSON.parse(readFileSync(new URL('../../docs/inventory.json', import.meta.url), 'utf8'))
  const free = inventory.entries.filter((e: {group: string, access: string}) => e.group === 'block' && e.access === 'free')
  assert.equal(items.length, free.length)
  for (const item of items) {
    assert.ok(free.some((e: {url: string}) => e.url.endsWith('/' + item.slug)))
    assert.match(item.sha256, /^[0-9a-f]{64}$/)
    const raw = readFileSync(new URL('../../public/free-blocks/' + item.slug + '.json', import.meta.url), 'utf8')
    const bundle = JSON.parse(raw)
    assert.equal(bundle.name, 'free-' + item.slug)
    assert.equal(bundle.type, 'registry:block')
    assert.ok(bundle.registryDependencies.every((dep: string) => /^[a-z][a-z0-9-]*$/.test(dep)))
    assert.equal(bundle.files.length, item.files.length + 1)
    for (const file of bundle.files) {
      assert.ok(!file.target.startsWith('/') && !file.target.split('/').includes('..'))
      if (/\.tsx?$/.test(file.target)) {
        const source = ts.createSourceFile(file.target, file.content, ts.ScriptTarget.Latest)
        const errors = (source as unknown as {parseDiagnostics: unknown[]}).parseDiagnostics
        assert.equal(errors.length, 0, item.slug + '/' + file.target)
        assert.ok(!file.content.includes('@/registry/new-york-v4/ai-components/'))
      }
    }
    const license = bundle.files.at(-1).content
    assert.ok(license.includes('Copyright (c) aisdkagents.com') && license.includes('THE SOFTWARE IS PROVIDED "AS IS"') && license.includes(item.source))
  }
})
