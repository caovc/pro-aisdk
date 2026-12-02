import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { Button } from '../ui/button'
import { useId, useState } from 'react'
import { Controls, Display, Status, copyText } from './common'

export {RecipeTool} from './RecipeTool'

const messages = {
  Casual: 'Hi! I’m running about ten minutes behind. Can we meet at the north gate when I arrive?',
  Polite: 'Hello, I expect to arrive about ten minutes later than planned. Could we meet at the north gate when I get there?',
}

type TextVariants=Record<string,string>
export function TextTool({variants=messages,openInMessages=true}:{variants?:TextVariants;openInMessages?:boolean}={}) {
  return <TextDraft key={JSON.stringify(variants)} variants={Object.keys(variants).length?variants:messages} openInMessages={openInMessages}/>
}
function TextDraft({variants,openInMessages}:{variants:TextVariants;openInMessages:boolean}) {
  const [style, setStyle] = useState(Object.keys(variants)[0])
  const [drafts, setDrafts] = useState(variants)
  const [notice, setNotice] = useState('')
  const id = useId()
  return <Display title="Running late message" className="fwd-text-tool">
    <Controls label="Message variants">{Object.keys(variants).map(mode => <Button variant="outline" size="sm" key={mode} type="button" aria-pressed={style === mode} onClick={() => setStyle(mode)}>{mode}</Button>)}</Controls>
    <div className="fwd-form"><label htmlFor={id}>Message text</label><Textarea id={id} rows={4} value={drafts[style]}
      onChange={event => setDrafts({ ...drafts, [style]: event.currentTarget.value })} /></div>
    <Controls label="Message actions"><Button variant="outline" size="sm" type="button" disabled={!drafts[style].trim()} onClick={async () => setNotice(await copyText(drafts[style]))}>Copy message</Button>
      <Button variant="ghost" size="sm" disabled={drafts[style]===variants[style]} onClick={()=>{setDrafts({...drafts,[style]:variants[style]});setNotice('Original draft restored.')}}>Reset message</Button>
      {openInMessages && drafts[style].trim() && <a href={`sms:?body=${encodeURIComponent(drafts[style])}`}>Open in Messages</a>}</Controls><Status>{notice}</Status>
  </Display>
}

const emailTemplates = {
  Friendly: { subject: 'Welcome to the field station', body: 'Hi Jo,\n\nWe are glad you can join the survey crew. We will have a radio and a field notebook ready at the north entrance. Meet us there at 08:30.\n\nSee you soon,\nRiley' },
  Formal: { subject: 'Field survey orientation', body: 'Dear Jo,\n\nYour orientation begins at 08:30 at the north entrance. The survey team will provide a radio and field notebook at check-in.\n\nRegards,\nRiley Chen' },
}

type EmailVariants=Record<string,{subject:string;body:string}>
export function EmailTool({variants=emailTemplates}:{variants?:EmailVariants}={}) {
  return <EmailDraft key={JSON.stringify(variants)} variants={Object.keys(variants).length?variants:emailTemplates}/>
}
function EmailDraft({variants}:{variants:EmailVariants}) {
  const [style, setStyle] = useState(Object.keys(variants)[0])
  const [letters, setLetters] = useState(variants)
  const [notice, setNotice] = useState('')
  const id = useId()
  const current = letters[style]
  return <Display title="Welcome email draft" className="fwd-email-tool">
    <Controls label="Email variants">{Object.keys(variants).map(mode => <Button variant="outline" size="sm" key={mode} type="button" aria-pressed={mode === style} onClick={() => setStyle(mode)}>{mode}</Button>)}</Controls>
    <div className="fwd-form"><label htmlFor={id + '-subject'}>Subject</label><Input id={id + '-subject'} value={current.subject}
      onChange={event => setLetters({ ...letters, [style]: { ...current, subject: event.currentTarget.value } })} />
      <label htmlFor={id + '-body'}>Email body</label><Textarea id={id + '-body'} rows={6} value={current.body}
        onChange={event => setLetters({ ...letters, [style]: { ...current, body: event.currentTarget.value } })} /></div>
    <Controls label="Email actions"><Button variant="outline" size="sm" type="button" onClick={async () => setNotice(await copyText(`Subject: ${current.subject}\n\n${current.body}`))}>Copy email</Button>
      <Button variant="ghost" size="sm" disabled={current.subject===variants[style].subject&&current.body===variants[style].body} onClick={()=>{setLetters({...letters,[style]:{...variants[style]}});setNotice('Original draft restored.')}}>Reset email</Button>
      <a href={'https://mail.google.com/mail/?'+new URLSearchParams({view:'cm',fs:'1',su:current.subject,body:current.body})} target="_blank" rel="noreferrer">Open in Gmail</a>
      <a href={`mailto:?subject=${encodeURIComponent(current.subject)}&body=${encodeURIComponent(current.body)}`}>Open email draft</a></Controls><Status>{notice}</Status>
  </Display>
}

export {ImageSearchTool} from './ImageSearchTool'
