import { useEffect, useRef, useState } from 'react'
import { Upload02Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { NativeSelect } from '../ui/native-select'
import { serializeTable } from '../artifacts/data'
import { Panel, download } from './shared'

type Sheet = { name: string, rows: string[][] }
const validName = (name: string) => name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/^[.]+|[. ]+$/g, '') || 'Sheet'

export default function WorkbookExport() {
  const [sheets,setSheets] = useState<Sheet[]>([])
  const [chosen,setChosen] = useState(0)
  const [notice,setNotice] = useState('')
  const [fileName,setFileName] = useState('')
  const [bom,setBom] = useState(false)
  const [dragging,setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const request = useRef(0)
  useEffect(()=>()=>{request.current++},[])
  async function open(read: () => Promise<File>) {
    const run = ++request.current
    setSheets([]); setChosen(0); setNotice('Reading workbook…'); setFileName('')
    try {
      const file = await read()
      if (!/\.xlsx?$/i.test(file.name)) throw new Error('Choose an .xlsx or .xls workbook.')
      if (file.size > 12 * 1024 * 1024) throw new Error('Choose a file under 12 MB.')
      const {read:readWorkbook,utils} = await import('xlsx')
      const bytes = new Uint8Array(await file.arrayBuffer())
      if (!(bytes[0]===0x50 && bytes[1]===0x4b) && !(bytes[0]===0xd0 && bytes[1]===0xcf) && !(bytes[0]===0x09 && [0x00,0x02,0x04,0x08].includes(bytes[1]))) throw new Error('This file does not contain a supported Excel workbook.')
      const book = readWorkbook(bytes)
      const parsed = book.SheetNames.map(name => ({name, rows:utils.sheet_to_json<string[]>(book.Sheets[name], {header:1,raw:false,defval:''})}))
      if (!parsed.length) throw new Error('This workbook contains no sheets.')
      if (run===request.current) {setFileName(file.name);setSheets(parsed);setNotice(parsed.length+' worksheets loaded')}
    } catch(e) { if(run===request.current) setNotice(e instanceof Error ? e.message : 'Could not open the workbook.') }
  }
  function sample() {
    return open(async () => {
      const response = await fetch(new URL('./samples/studio.xlsx',import.meta.url))
      if(!response.ok) throw new Error('Could not load the sample workbook.')
      return new File([await response.blob()],'studio.xlsx')
    })
  }
  const csv = (sheet: Sheet) => (bom ? '\uFEFF' : '') + serializeTable(sheet.rows,'csv')
  async function archive() {
    const run=request.current
    try {
      const {zipSync,strToU8} = await import('fflate')
      const members: Record<string, Uint8Array> = Object.create(null)
      for (const sheet of sheets) {
        const stem=validName(sheet.name)
        let name=stem+'.csv', suffix=2
        while (name in members) { name=stem+'-'+suffix+'.csv'; suffix++ }
        members[name]=strToU8(csv(sheet))
      }
      if(run===request.current) download(validName(fileName.replace(/\.xlsx?$/i,''))+'.zip',new Blob([Uint8Array.from(zipSync(members)).buffer],{type:'application/zip'}))
    } catch {if(run===request.current)setNotice('Could not create the archive.')}
  }
  const sheet=sheets[chosen]
  return <Panel title="Workbook to CSV" subtitle="Open an Excel workbook, inspect its rows and export sheets in your browser.">
    <Card className="au-export-card au-workbook-upload"><h4>Upload</h4>
      <div className="au-drop" data-dragging={dragging} onDragOver={e=>{e.preventDefault();setDragging(true)}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);const file=e.dataTransfer.files[0];if(file)void open(async()=>file)}}>
        <HugeiconsIcon icon={Upload02Icon} size={32} aria-hidden="true"/><p>Drop your Excel workbook here</p>
        <input aria-label="Choose XLSX or XLS file" type="file" ref={input} accept=".xlsx,.xls" hidden onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void open(async()=>file)}}/>
        <Button type="button" variant="outline" onClick={()=>input.current?.click()}>Choose file</Button>
      </div>
    </Card>
    <small className="au-file-status" role="status">{fileName} {notice}</small>
    {sheet?<Card className="au-export-card">
      <label>Worksheet<NativeSelect value={chosen} onChange={e=>setChosen(+e.target.value)}>{sheets.map((s,i)=><option key={s.name} value={i}>{s.name}</option>)}</NativeSelect></label>
      <div className="au-export-table"><table><caption>{sheet.rows.length} rows · previewing up to 12</caption><tbody>{sheet.rows.slice(0,12).map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody></table></div>
      <label className="au-check"><input type="checkbox" checked={bom} onChange={e=>setBom(e.target.checked)}/>Include UTF-8 BOM</label>
      <div className="au-presets"><Button variant="outline" onClick={()=>download(validName(sheet.name)+'.csv',csv(sheet),'text/csv;charset=utf-8')}>Download CSV</Button>
        <Button variant="outline" onClick={()=>void archive()}>Download all sheets</Button></div>
    </Card>:<div className="au-workbook-empty"><strong>No workbook loaded</strong><p>Choose an .xlsx or .xls file, or try the two-sheet sample.</p></div>}
    <Button className="au-workbook-sample" variant="ghost" onClick={()=>void sample()}>Open sample workbook</Button>
  </Panel>
}
