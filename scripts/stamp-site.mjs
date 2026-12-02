import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const {GITHUB_SHA:commit,GITHUB_REPOSITORY:repository,GITHUB_RUN_ID:runId}=process.env
assert.match(commit ?? '',/^[0-9a-f]{40}$/)
assert.match(repository ?? '',/^[\w.-]+\/[\w.-]+$/)
assert.match(runId ?? '',/^\d+$/)
const directory=resolve(process.argv[2] ?? 'dist')
await mkdir(directory,{recursive:true})
await writeFile(resolve(directory,'site-revision.json'),JSON.stringify({
  commit, buildRun:'https://github.com/'+repository+'/actions/runs/'+runId,
},null,2)+'\n')
