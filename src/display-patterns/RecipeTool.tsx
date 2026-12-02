import {useEffect,useState} from 'react'
import {Button} from '../ui/button'
import {Card} from '../ui/card'
import {Controls,Display,Download,Status,copyText} from './common'
import lunch from './chickpea-lunch.webp'
import preparation from './chickpea-preparation.webp'

const ingredients=[
  {cups:1.5,name:'cooked chickpeas'}, {cups:.5,name:'chopped cucumber'}, {cups:.5,name:'cherry tomatoes'},
  {spoons:1,name:'olive oil'}, {spoons:1,name:'lemon juice'}, {spoons:2,name:'chopped parsley'},
]
const steps=[
  {text:'Rinse and drain the chickpeas.',seconds:30,action:'rinse'},
  {text:'Slice the vegetables and add them to the bowl.'},
  {text:'Whisk lemon and oil, toss, then let the bowl rest before finishing with parsley.',seconds:120,action:'rest'},
]
const photos=[
  {name:'The finished bowl',src:lunch,side:'whole'}, {name:'Chickpeas and greens',src:preparation,side:'left'}, {name:'Lemon dressing detail',src:preparation,side:'right'},
]

function StepTimer({seconds,action}:{seconds:number;action:string}){
  const [end,setEnd]=useState<number|null>(null)
  const [remaining,setRemaining]=useState(seconds)
  useEffect(()=>{
    if(end===null)return
    const update=()=>{
      const left=Math.max(0,Math.ceil((end-Date.now())/1000))
      setRemaining(left)
      if(!left)setEnd(null)
    }
    update()
    const timer=window.setInterval(update,200)
    return ()=>clearInterval(timer)
  },[end])
  function toggle(){
    if(end!==null){setRemaining(Math.max(0,Math.ceil((end-Date.now())/1000)));setEnd(null)}
    else{const next=remaining||seconds;setRemaining(next);setEnd(Date.now()+next*1000)}
  }
  return <span className="fwd-step-timer">
    <Button size="xs" variant="outline" type="button" aria-label={(end!==null?'Pause ':remaining===seconds?'Start ':remaining?'Resume ':'Restart ')+action+' timer'} onClick={toggle}>{end!==null?'Ⅱ':'▷'} {Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</Button>
    {remaining!==seconds&&<Button size="xs" variant="ghost" aria-label={'Reset '+action+' timer'} onClick={()=>{setEnd(null);setRemaining(seconds)}}>Reset</Button>}
    {!remaining&&<small role="status">Time is up</small>}
  </span>
}

export function RecipeTool(){
  const [servings,setServings]=useState(2),[metric,setMetric]=useState(false)
  const [checked,setChecked]=useState<string[]>([]),[cooking,setCooking]=useState<number|null>(null)
  const [photo,setPhoto]=useState(0),[notice,setNotice]=useState('')
  const lines=ingredients.map(item=>{
    const amount=(item.cups??item.spoons!)*servings/2
    const units=item.cups!==undefined?(amount===1?'cup':'cups'):'tbsp'
    const measure=metric?Number((amount*(item.cups!==undefined?236.588:14.787)).toFixed(1))+' ml':Number(amount.toFixed(2))+' '+units
    return measure+' '+item.name
  })
  const list=['Lemon chickpea field lunch',servings+' servings','',...lines,'',...steps.map((step,i)=>(i+1)+'. '+step.text)].join('\n')
  function move(delta:number){setPhoto(current=>(current+delta+photos.length)%photos.length)}
  const printed='<!doctype html><html lang="en"><title>Lemon chickpea field lunch</title><style>body{font:16px/1.6 system-ui;max-width:42rem;margin:3rem auto}li{margin:.3rem 0}</style><h1>Lemon chickpea field lunch</h1><p>'+servings+' servings</p><h2>Ingredients</h2><ul>'+lines.map(line=>'<li>'+line+'</li>').join('')+'</ul><h2>Preparation</h2><ol>'+steps.map(step=>'<li>'+step.text+'</li>').join('')+'</ol></html>'
  const [printFrame,setPrintFrame]=useState<HTMLIFrameElement|null>(null)
  return <Display title="Lemon chickpea field lunch" className="fwd-recipe">
    <div className="fwd-recipe-film" role="group" aria-label="Recipe photos" onKeyDown={event=>{
      if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();move(event.key==='ArrowLeft'?-1:1)}
    }}>{[photo,(photo+1)%photos.length].map((i,slot)=><div key={slot} className="fwd-recipe-shot">
      <img alt={photos[i].name} src={photos[i].src} data-side={photos[i].side}/>
      <Button variant="outline" size="icon" type="button" aria-label={slot?'Next recipe photo':'Previous recipe photo'} onClick={()=>move(slot?1:-1)}>{slot?'›':'‹'}</Button>
    </div>)}</div>
    <div className="fwi-controls fwi-spread"><span className="fwd-small" aria-live="polite">{photos[photo].name} · {photo+1} / {photos.length}</span>
      <Controls label="Recipe actions"><Button variant="ghost" size="sm" onClick={async()=>setNotice(await copyText(list))}>Copy recipe</Button>
        <Button variant="ghost" size="sm" onClick={()=>printFrame?.contentWindow?.print()}>Print recipe</Button>
        <Download file="field-lunch.txt" content={list} label="Download recipe"/></Controls></div>
    <Controls label="Servings"><Button variant="outline" size="sm" type="button" aria-label="Fewer servings" disabled={servings<=1} onClick={()=>setServings(servings-1)}>−</Button>
      <span>{servings} servings</span><Button variant="outline" size="sm" aria-label="More servings" disabled={servings>=12} onClick={()=>setServings(servings+1)}>+</Button>
      <Button variant="outline" size="sm" aria-pressed={metric} onClick={()=>setMetric(!metric)}>{metric?'Use US measures':'Use metric measures'}</Button>
      <Button variant="default" size="sm" className="fwi-primary" onClick={()=>setCooking(0)}>Start cooking</Button></Controls>
    <div className="fwd-report-layout"><Card size="sm" className="fwd-card"><h4>Ingredients</h4>
      {lines.map((line,i)=><label className="fwd-check" key={ingredients[i].name}><input type="checkbox" checked={checked.includes(ingredients[i].name)} onChange={e=>{
        const name=ingredients[i].name;setChecked(e.target.checked?[...checked,name]:checked.filter(item=>item!==name))
      }}/>{line}</label>)}</Card>
      <Card size="sm" className="fwd-card"><h4>Preparation</h4>
        {cooking!==null&&<span className="fwd-small">Step {cooking+1} of {steps.length}</span>}
        <ol className="fwd-recipe-steps">{steps.map((step,i)=><li key={step.text} hidden={cooking!==null&&cooking!==i} value={i+1}>{step.text}
          {step.seconds&&<StepTimer seconds={step.seconds} action={step.action!}/>}</li>)}</ol>
        {cooking!==null&&<Controls label="Cooking steps"><Button variant="outline" size="sm" disabled={cooking===0} onClick={()=>setCooking(cooking-1)}>Back</Button>
          <Button variant="outline" size="sm" onClick={()=>setCooking(cooking===steps.length-1?null:cooking+1)}>{cooking===steps.length-1?'Finish cooking':'Next step'}</Button></Controls>}
      </Card></div>
    <iframe tabIndex={-1} aria-hidden="true" title="Printable recipe" className="fwd-print-frame" ref={setPrintFrame} srcDoc={printed}/>
    <Status>{notice}</Status>
  </Display>
}
