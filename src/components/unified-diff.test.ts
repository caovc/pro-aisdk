import assert from 'node:assert/strict'
import test from 'node:test'
import { filePatch, parseUnifiedDiff } from './unified-diff.ts'

const first = '--- a/release notes.md\n+++ b/release notes.md\n@@ -2 +2,2 @@ title\n-old\n+new\n+detail\n@@ -12 +13 @@\n-footer\n+summary\n'
const second = '--- /dev/null\n+++ b/log.md\n@@ -0,0 +1 @@\n+note\n\\ No newline at end of file\n'

test('an imported patch preserves file boundaries, hunk numbering and newline markers', () => {
  const files = parseUnifiedDiff('diff --git a/notes b/notes\n' + first + 'diff --git a/log b/log\n' + second)
  assert.deepEqual(files.map(file => file.path), ['release notes.md', 'log.md'])
  assert.deepEqual(files[0].lines.map(line => [line.before, line.after]), [[2, undefined], [undefined, 2], [undefined, 3], [12, undefined], [undefined, 13]])
  assert.equal(filePatch(files[0]), 'diff --git a/notes b/notes\n' + first)
  assert.equal(filePatch(files[1]), 'diff --git a/log b/log\n' + second)
})
test('invalid or oversized unified patch records are rejected', () => {
  assert.throws(() => parseUnifiedDiff(first + 'diff --git a/pic b/pic\nGIT binary patch\n'), /binary/)
  assert.throws(() => parseUnifiedDiff(first + 'diff --git a/renamed b/name\nrename from renamed\nrename to name\n'), /without supported text/)
  assert.throws(() => parseUnifiedDiff(first + first), /distinct path/)
  assert.throws(() => parseUnifiedDiff(first.replace('-2 +2,2', '-2,3 +2,2')), /declared/)
  assert.throws(() => parseUnifiedDiff(first + '+unexpected\n'), /outside/)
  assert.throws(() => parseUnifiedDiff('a'.repeat(262145)), /256 KB/)
})
