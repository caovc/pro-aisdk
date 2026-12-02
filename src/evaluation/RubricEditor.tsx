import { useState } from 'react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { NativeSelect } from '../ui/native-select'
import { Textarea } from '../ui/textarea'
import { exportRubric, newLevels, type Criterion, type Level, type QuestionKind } from './rubrics'

export function RubricEditor({saved,commit}:{saved:Criterion[];commit:(rows:Criterion[])=>boolean}) {
  const [edit,setEdit] = useState<Criterion[] | null>(null)
  const [message,setMessage] = useState('')
  const [active,select] = useState(saved[0].id)
  const rows = edit || saved
  const row = rows.find(item => item.id === active) ?? rows[0]
  function patch(value: Partial<Criterion>) {
    setEdit(rows.map(item => item.id === row.id ? {...item,...value} : item))
    setMessage('')
  }
  function updateLevel(index:number,value:Partial<Level>) {
    patch({levels:row.levels.map((level,i) => i === index ? {...level,...value} : level)})
  }
  function save() {
    try {
      exportRubric(rows)
      if (commit(rows)) { setEdit(null); setMessage('Rubric saved.') }
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Check the rubric.') }
  }
  function download() {
    const file = URL.createObjectURL(new Blob([JSON.stringify(exportRubric(saved),null,2)],{type:'application/json'}))
    const anchor = document.createElement('a')
    anchor.href=file
    anchor.download='evaluation-questions.json'
    anchor.click()
    setTimeout(()=>URL.revokeObjectURL(file),1000)
  }
  function add() {
    let index=rows.length + 1
    while(rows.some(item => item.id === 'criterion'+index)) index++
    const id='criterion'+index
    setEdit([...rows,{id,prompt:'',kind:'choice',levels:newLevels('choice'),threshold:75}])
    setMessage('')
    select(id)
  }
  const firstPassing = row.levels.findIndex(level => level.points >= row.threshold)
  return <section className="eval-rule">
    <label>Criterion<NativeSelect aria-label="Criterion" value={row.id} onChange={e=>select(e.target.value)}>{rows.map(item=><option key={item.id} value={item.id}>{item.id}</option>)}</NativeSelect></label>
    <label>Evaluation question<Textarea value={row.prompt} onChange={e=>patch({prompt:e.target.value})}/></label>
    <label>Answer type<NativeSelect aria-label="Answer type" value={row.kind} onChange={e=>{const kind=e.target.value as QuestionKind;patch({kind,levels:newLevels(kind)})}}>
      <option value="boolean">Yes or no</option><option value="score">Ordered levels</option><option value="choice">Named choices</option>
    </NativeSelect></label>
    <label>Pass mark<Input type="number" min="0" max="100" value={Number.isNaN(row.threshold) ? '' : row.threshold} onChange={e=>patch({threshold:e.target.valueAsNumber})}/></label>
    {row.levels.map((level,index)=><div className="eval-level" key={index}>
      {index === firstPassing && <small className="eval-pass-line">Passing answers start here · {row.threshold}/100</small>}
      <div className="eval-level-fields">
        {row.kind === 'choice' ? <Input aria-label={'Answer key '+(index+1)} value={level.key} onChange={e=>updateLevel(index,{key:e.target.value})}/> : <strong>{row.kind === 'boolean' ? ['No','Yes'][index] : 'Level '+(index+1)}</strong>}
        <Input aria-label={'Points for level '+(index+1)} type="number" min="0" max="100" value={Number.isNaN(level.points) ? '' : level.points} onChange={e=>updateLevel(index,{points:e.target.valueAsNumber})}/>
      </div>
      <Textarea aria-label={'Description for level '+(index+1)} value={level.description} onChange={e=>updateLevel(index,{description:e.target.value})}/>
    </div>)}
    {firstPassing < 0 && <small>No level reaches the pass mark.</small>}
    <div className="eval-actions">
      {row.kind !== 'boolean' && <><Button variant="outline" disabled={row.levels.length >= 20} onClick={()=>patch({levels:[...row.levels,{key:row.kind==='score'?String(row.levels.length):'',description:'',points:100}]})}>Add level</Button><Button variant="ghost" disabled={row.levels.length<=2} onClick={()=>patch({levels:row.levels.slice(0,-1)})}>Remove last level</Button></>}
      <Button variant="outline" disabled={rows.length >= 30} onClick={add}>Add criterion</Button>
      <Button variant="ghost" disabled={rows.length<=1} onClick={()=>{setEdit(rows.filter(item=>item.id!==row.id));setMessage('')}}>Remove criterion</Button>
    </div>
    <div className="eval-actions"><Button disabled={!edit} onClick={save}>Save rubric</Button><Button variant="outline" disabled={!!edit} onClick={download}>Export SDK questions</Button></div>
    <output aria-live="polite">{message}</output>
  </section>
}
