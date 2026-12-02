import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import {useEffect, useRef, useState} from 'react'
import {generateText, type ModelMessage} from 'ai'
import {fixtureModel, latestUserText} from '../agent-controls/model'
import './patterns.css'

type Example={input:string;output:string}
const presets={
 Classification:{system:'Classify each studio request as Delivery or Design.',examples:[{input:'Ship the printed proof',output:'Delivery'},{input:'Update the jacket layout',output:'Design'}],test:'Ship the new proof'},
 Extraction:{system:'Return only the ticket code from the input.',examples:[{input:'Request FW-42 is ready',output:'FW-42'},{input:'Reopen FW-18 for review',output:'FW-18'}],test:'Please close FW-56'},
 Summarization:{system:'Return the first sentence as a one-line summary.',examples:[{input:'The print arrived. The editor signed for it.',output:'The print arrived.'}],test:'Proofs are approved. Dispatch starts tomorrow.'},
}
type Mode=keyof typeof presets
function tokens(text:string){return new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu)??[])}
function score(a:string,b:string){const left=tokens(a),right=tokens(b);return [...left].filter(word=>right.has(word)).length/Math.max(1,new Set([...left,...right]).size)}
function runFixture(input:string,examples:Example[],mode:Mode){
 const exact=examples.find(example=>example.input.trim().toLowerCase()===input.trim().toLowerCase())
 if(exact)return exact.output
 if(mode==='Extraction')return input.match(/\b[A-Z]{2,6}-\d+\b/)?.[0] ?? 'No ticket code'
 if(mode==='Summarization')return input.split(/(?<=[.!?])\s+/)[0]
 return examples.map(example=>({value:example.output,rank:score(example.input,input)})).sort((a,b)=>b.rank-a.rank)[0]?.value??''
}
const stages=['Configure','Test','Evaluate','Improve','Export']
export function FewShot(){
 const [mode,setMode]=useState<Mode>('Classification')
 const [system,setSystem]=useState(presets.Classification.system)
 const [examples,setExamples]=useState<Example[]>(presets.Classification.examples)
 const [question,setQuestion]=useState(presets.Classification.test)
 const [response,setResponse]=useState('')
 const [expected,setExpected]=useState('')
 const [evaluated,setEvaluated]=useState(false)
 const [step,setStep]=useState(0)
 const [working,setWorking]=useState(false)
 const [note,setNote]=useState('')
 const operation=useRef<AbortController|null>(null)
 useEffect(()=>()=>operation.current?.abort(),[])
 const ready=examples.length>0&&examples.every(row=>row.input.trim()&&row.output.trim())&&!!system.trim()
 function resetResult(){setResponse('');setEvaluated(false);setNote('')}
 function selectMode(next:Mode){const fixture=presets[next];setMode(next);setSystem(fixture.system);setExamples(fixture.examples);setQuestion(fixture.test);setExpected('');resetResult()}
 function edit(index:number,key:keyof Example,text:string){setExamples(rows=>rows.map((row,i)=>i===index?{...row,[key]:text}:row));resetResult()}
 function abort(){operation.current?.abort();operation.current=null;setWorking(false);setNote('Test stopped.')}
 const pairs:ModelMessage[]=examples.flatMap(row=>[{role:'user' as const,content:row.input},{role:'assistant' as const,content:row.output}])
 async function test(){
   if(!ready||!question.trim()||working)return
   const controller=new AbortController();operation.current=controller;setWorking(true);resetResult()
   const base=fixtureModel(call=>{
     const training:Example[]=[]
     let exampleInput=''
     let instruction=''
     for(const message of call.prompt){
       if(message.role==='system'){instruction=message.content;continue}
       if(message.role==='tool')continue
       const text=message.content.flatMap(part=>part.type==='text'?[part.text]:[]).join(' ')
       if(message.role==='user')exampleInput=text
       if(message.role==='assistant')training.push({input:exampleInput,output:text})
     }
     const strategy=/ticket code|extract/i.test(instruction)?'Extraction':/summary|summar/i.test(instruction)?'Summarization':'Classification'
     return {type:'text',text:runFixture(latestUserText(call),training,strategy)}
   })
   try {
     const model={...base,async doGenerate(call:Parameters<typeof base.doGenerate>[0]){
       await new Promise<void>((resolve,reject)=>{
         const timer=setTimeout(resolve,420)
         controller.signal.addEventListener('abort',()=>{clearTimeout(timer);reject(controller.signal.reason)},{once:true})
       })
       return base.doGenerate(call)
     }}
     const result=await generateText({model,system,messages:[...pairs,{role:'user',content:question}],abortSignal:controller.signal,maxRetries:0})
     if(!controller.signal.aborted){setResponse(result.text);setNote('Sample model completed.')}
   } catch{if(!controller.signal.aborted)setNote('This test failed. Try again.')}
   finally{if(operation.current===controller){operation.current=null;setWorking(false)}}
 }
 function improve(){
   const corrected={input:question.trim(),output:expected.trim()}
   if(!corrected.input||!corrected.output)return
   setExamples(rows=>[...rows.filter(row=>row.input!==corrected.input),corrected]);setNote('Correction added to the prompt examples.')
 }
 const options=JSON.stringify({system,messages:[...pairs,{role:'user',content:question}]},null,2)
 return <section className="cp-wizard"><nav aria-label="Prompt editor stages">{stages.map((title,i)=><Button variant="outline" key={title} disabled={working} aria-current={step===i?'step':undefined} onClick={()=>{setStep(i);setNote('')}}>{i+1} {title}</Button>)}</nav>
 <h3>{stages[step]}</h3>
 {step===0&&<><div className="cp-presets">{(Object.keys(presets) as Mode[]).map(item=><Button variant="ghost" key={item} aria-pressed={mode===item} onClick={()=>selectMode(item)}>{item}</Button>)}</div>
 <label>System prompt<Textarea rows={2} value={system} onChange={e=>{setSystem(e.target.value);resetResult()}}/></label>
 {examples.map((example,i)=><div className="cp-example" key={i}><label>Example {i+1} input<Input value={example.input} onChange={e=>edit(i,'input',e.target.value)}/></label>
 <label>Example {i+1} output<Input value={example.output} onChange={e=>edit(i,'output',e.target.value)}/></label><Button variant="ghost" aria-label={'Remove example '+(i+1)} onClick={()=>{setExamples(rows=>rows.filter((_,n)=>n!==i));resetResult()}}>×</Button></div>)}
 <Button variant="outline" onClick={()=>{setExamples(rows=>[...rows,{input:'',output:''}]);resetResult()}}>Add example</Button></>}
 {step===1&&<><label>Test input<Textarea rows={2} value={question} disabled={working} onChange={e=>{setQuestion(e.target.value);resetResult()}}/></label>
 {working?<Button variant="outline" onClick={abort}>Stop test</Button>:<Button variant="outline" disabled={!ready||!question.trim()} onClick={()=>void test()}>Run test</Button>}
 <small>Local SDK fixture · {mode}</small>{response&&<output>{response}</output>}</>}
 {step===2&&<><p>Compare the test response with a reference answer.</p><output>{response||'Run the test to obtain a response.'}</output>
 <label>Expected output<Input value={expected} onChange={e=>{setExpected(e.target.value);setEvaluated(false)}}/></label>
 <Button variant="outline" disabled={!response||!expected.trim()} onClick={()=>setEvaluated(true)}>Compare outputs</Button>{evaluated&&<strong>{response.trim()===expected.trim()?'Exact match':'Outputs differ'}</strong>}</>}
 {step===3&&<><p>Save a corrected input and output as another example, then rerun the test.</p><label>Correction for “{question}”<Input value={expected} onChange={e=>setExpected(e.target.value)}/></label>
 <Button variant="outline" disabled={!question.trim()||!expected.trim()} onClick={improve}>Add corrected example</Button></>}
 {step===4&&<><p>Use these system instructions and role-tagged messages with generateText.</p><pre>{options}</pre>
 <Button variant="outline" onClick={async()=>{try{await navigator.clipboard.writeText(options);setNote('Prompt JSON copied.')}catch{setNote('Select the JSON above to copy it.')}}}>Copy prompt JSON</Button></>}
 <small role="status">{working?'Running local model…':note}</small>
 <footer><Button variant="outline" disabled={working||step===0} onClick={()=>{setStep(step-1);setNote('')}}>Back</Button><small>Step {step+1} of {stages.length}</small>
 <Button variant="outline" disabled={working||step===4||(step===0&&!ready)} onClick={()=>{setStep(step+1);setNote('')}}>Next</Button></footer></section>
}
