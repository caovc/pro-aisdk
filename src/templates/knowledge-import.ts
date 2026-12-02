import { readSourceDocument } from '../artifacts/source-document'
import { readFileSource } from '../imports/file-source'
import { detectDelimiter, readDelimited, readStructuredTable } from '../artifacts/data'
import type { Source } from './knowledge-model'

export async function importKnowledge(file:File,signal:AbortSignal,report:(message:string)=>void):Promise<Source> {
  const ext=file.name.split('.').at(-1)?.toLowerCase()
  const lines:string[]=[], locations:string[]=[]
  let size=0
  function append(text:string,place:string) {
    if(!text.trim())return
    size+=text.length+1
    if(size>100000||lines.length>=5000)throw new Error('Use a document with up to 100,000 extracted characters and 5,000 lines.')
    lines.push(text.trim()); locations.push(place)
  }
  if(ext && ['csv','tsv','json','xlsx'].includes(ext)) {
    const data=await readFileSource(file,'auto');signal.throwIfAborted()
    for(const tab of data.tabs) {
      if(!tab.text.trim())continue
      const table=data.format==='json'?readStructuredTable(tab.text):readDelimited(tab.text,data.format==='tsv'?'\t':detectDelimiter(tab.text))
      const first=table.findIndex(row=>row.some(cell=>cell.trim()))
      if(first<0)continue
      const headers=table[first], prefix=ext==='xlsx'?tab.name+' · ':''
      const records=data.format==='json' && !Array.isArray(JSON.parse(tab.text)[0])
      if(!records)append(headers.join(' · ').replace(/\s+/g,' '),prefix+'Row '+(first+1))
      for(const [index,row] of table.slice(first+1).entries()) {
        const values=row.flatMap((value,i)=>value.trim()?[(headers[i]?.trim()||'Column '+(i+1))+' = '+value.trim()]:[])
        append(values.join(' · ').replace(/\s+/g,' '),records?'Record '+(index+1):prefix+'Row '+(first+index+2))
      }
    }
  } else if(ext && ['txt','md','mdx','pdf'].includes(ext)) {
    const doc=await readSourceDocument(file,signal,report)
    let prevPage=0, pageLine=0
    doc.text.split(/\r?\n/).forEach((line,i)=>{
      const page=doc.pages[i]
      if(page!==prevPage){prevPage=page;pageLine=0}
      pageLine++
      append(line,page?'Page '+page+' · line '+pageLine:'Line '+(i+1))
    })
  } else throw new Error('Choose a PDF, TXT, Markdown, MDX, CSV, TSV, JSON or XLSX document.')
  signal.throwIfAborted()
  if(!lines.length)throw new Error('This file contains no indexable passages.')
  return {name:file.name,body:lines.join('\n'),locations}
}
