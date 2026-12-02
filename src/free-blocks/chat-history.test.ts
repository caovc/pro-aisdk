import assert from 'node:assert/strict'
import test from 'node:test'
import { gatewayMessages, matchingPassages, conversations, openConversation, saveConversation } from './previews/chat-history.ts'
import type { ChatTurn } from './previews/chat-history.ts'

function turn(id:string, text:string):ChatTurn {
  return {id,role:'user',parts:[{type:'text',text}]}
}

test('attachment passages include late lines and each matched term counts once', () => {
  const docs = [{name:'manual.md',text:'Bindery bindery bindery.\nOwner and bindery are listed on Cedar Lane.'}]
  assert.deepEqual(matchingPassages('Bindery owner',docs),['manual.md · line 2: Owner and bindery are listed on Cedar Lane.'])
})

test('Gateway retains the current turn, complete UTF-16 text chunks and bounded UTF-8 history', () => {
  const first = Array.from({length:30},(_,i)=>turn(String(i),'記録'.repeat(1000)))
  const message = turn('last','Who owns it?')
  const text = 'a'.repeat(3950)+'🌿'.repeat(1600)
  message.metadata = {documents:[{name:'studio.txt',text}]}
  const payload = gatewayMessages([...first,message])
  const parts = payload.filter(row=>row.text.startsWith('Attached file: studio.txt\n'))
  assert.equal(parts.map(p=>p.text.slice('Attached file: studio.txt\n'.length)).join(''),text)
  assert.equal(payload.at(-1)?.text,'Who owns it?')
  assert.ok(payload.length<=24 && payload.every(row=>row.text.length<=4000))
  assert.ok(Buffer.byteLength(JSON.stringify({messages:payload}))<=32768)
  assert.ok(parts.every(p=>Buffer.from(p.text).toString() === p.text))
})

test('an oversized current turn produces a visible error rather than losing an attachment', () => {
  const current = turn('current','Summarize')
  current.metadata={documents:[{name:'oversize',text:'水'.repeat(15_000)}]}
  assert.throws(()=>gatewayMessages([current]), /exceed the local API request limit/)
})

test('a stale tab preserves the other revision as a separate readable conversation', t => {
  const data = new Map<string,string>()
  const storage = {get length(){return data.size},key:(i:number)=>[...data.keys()][i],getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v)}
  const previous = Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage})
  t.after(()=>{if(previous) Object.defineProperty(globalThis,'localStorage',previous);else Reflect.deleteProperty(globalThis,'localStorage')})
  const original=openConversation('parallel',[])
  const a=saveConversation('parallel',{...original,messages:[turn('a','First turn')]},0)
  saveConversation('parallel',{...a.chat,messages:[turn('a','First turn'),turn('b','A different edit')]},a.chat.updated)
  saveConversation('parallel',{...a.chat,messages:[turn('a','First turn'),turn('c','Other tab')]},a.chat.updated)
  const all=conversations('parallel')
  assert.equal(all.length,2)
  assert.deepEqual(all.map(c=>c.messages.at(-1)?.id).sort(),['b','c'])
})
