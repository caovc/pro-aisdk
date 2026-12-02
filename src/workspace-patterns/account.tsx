import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useEffect, useState } from 'react'
import type { DemoEntry } from '../catalog-types'
import { Card, Segments, Switch, useLocal } from './ui'

const baseProfile = { name:'Lee Rowan', alias:'Lee', email:'lee@fieldwork.example', zone:'Asia/Shanghai', language:'English' }
const profileZones = ['Asia/Shanghai','Europe/Paris','America/New_York','UTC']
function ProfileSettings() {
  const [saved, setSaved] = useLocal('profile', baseProfile)
  const [profile, setProfile] = useState(saved)
  const [photo, setPhoto] = useState<File>()
  const [url, setUrl] = useState('')
  const [notice, setNotice] = useState('')
  useEffect(() => {
    if (!photo) return
    const next = URL.createObjectURL(photo)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [photo])
  const localTime = new Intl.DateTimeFormat('en', { timeZone:profileZones.includes(profile.zone) ? profile.zone : 'UTC', hour:'numeric', minute:'2-digit' }).format(new Date())
  return <Card title="Profile settings">
    <div className="fww-row">
      {photo && url ? <img className="fww-avatar" alt="Profile photo" src={url} /> : <span className="fww-avatar">{profile.alias.trim().charAt(0) || 'L'}</span>}
      <label>Profile photo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => {
        const file=event.target.files?.[0]
        if (!file) return
        if (file.size > 1048576 || !['image/png','image/jpeg','image/webp'].includes(file.type)) {setNotice('Choose PNG, JPEG, or WebP up to 1 MB.');return}
        setPhoto(file);setNotice('Local photo preview updated.')
      }} /></label>
      {photo ? <Button variant="outline" onClick={() => {setPhoto(undefined);setNotice('Photo preview removed.')}}>Remove photo</Button> : null}
    </div>
    <form className="fww-stack" onSubmit={(event) => {
      event.preventDefault()
      if (!profile.name.trim() || !profile.alias.trim()) return
      setSaved({ ...profile, name:profile.name.trim(), alias:profile.alias.trim() })
      setNotice('Profile settings saved.')
    }}>
      <label>Full name<Input required maxLength={60} value={profile.name} onChange={(event) => setProfile({...profile,name:event.target.value})}/></label>
      <label>Display name<Input required maxLength={40} value={profile.alias} onChange={(event) => setProfile({...profile,alias:event.target.value})}/></label>
      <label>Email address<Input type="email" required value={profile.email} onChange={(event) => setProfile({...profile,email:event.target.value})}/></label>
      <div className="fww-split">
        <label>Time zone<select aria-label="Time zone" value={profile.zone} onChange={(event) => setProfile({...profile,zone:event.target.value})}>{profileZones.map((zone) => <option key={zone}>{zone}</option>)}</select></label>
        <label>Language<select aria-label="Language" value={profile.language} onChange={(event) => setProfile({...profile,language:event.target.value})}>
          <option>English</option><option>简体中文</option><option>Français</option>
        </select></label>
      </div>
      <small>Selected time zone · {localTime}</small>
      <Button className="fww-primary" type="submit" disabled={!profile.name.trim() || !profile.alias.trim()}>Save profile</Button>
    </form>
    <p className="fww-result">Address replies to {saved.alias}. Use {saved.language} and interpret times in {saved.zone}.</p>
    {notice ? <small role="status">{notice}</small> : null}
  </Card>
}

const securityScenarios = ['Required','Low recovery codes','Protected'] as const
function AccountSecurity() {
  const [scenario, setScenario] = useState<typeof securityScenarios[number]>('Required')
  const [active, setActive] = useLocal('account-mfa', false)
  const [methods, setMethods] = useLocal<string[]>('account-methods', ['Sample identity','Sample password'])
  const [setup, setSetup] = useState(false)
  const [code, setCode] = useState('')
  const [notice, setNotice] = useState('')
  const [backup, setBackup] = useState(false)
  const protectedState = scenario === 'Protected' || active
  return <div className="fww-standalone fww-stack">
    <Segments label="Security scenario" items={securityScenarios} selected={scenario} onSelect={(item) => {setScenario(item);setSetup(false);setNotice('');setBackup(false)}} />
    <Card title="Sample sign-in methods">
      {scenario === 'Required' && !active ? <div className="fww-panel fww-stack"><strong className="fww-error">This sample workspace requires two-step verification.</strong>
        <Button variant="outline" type="button" className="fww-primary" onClick={() => setSetup(true)}>Turn on verification</Button></div> : null}
      <ul className="fww-list">{methods.map((method) => <li key={method} className="fww-row fww-between"><strong>{method}</strong>
        <Button variant="ghost" aria-label={'Remove ' + method} disabled={methods.length === 1} onClick={() => setMethods(methods.filter((item) => item !== method))}>Remove</Button>
      </li>)}</ul>
      {!methods.includes('Sample device key') ? <Button variant="outline" type="button" onClick={() => {setMethods([...methods,'Sample device key']);setNotice('Device key added to the preview.')}}>Add sample device key</Button> : null}
      <Switch label="Two-step verification" enabled={protectedState} disabled={scenario === 'Protected'} onChange={(enabled) => {
        if (enabled) setSetup(true)
        else {setActive(false);setSetup(false);setNotice('Verification disabled in this preview.')}
      }} />
      {setup ? <form className="fww-panel fww-stack" onSubmit={(event) => {
        event.preventDefault()
        if (code !== '942163') {setNotice('The sample confirmation code does not match.');return}
        setActive(true);setSetup(false);setCode('');setNotice('Two-step verification enabled in this preview.')
      }}>
        <label>Sample confirmation code<Input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(event) => setCode(event.target.value)}/></label>
        <small>Use the displayed sample code · 942163.</small><Button className="fww-primary" type="submit">Verify sample code</Button>
      </form> : null}
      {scenario === 'Low recovery codes' || protectedState ? <div className="fww-stack">
        <Button variant="outline" type="button" aria-expanded={backup} onClick={() => setBackup(!backup)}>{backup ? 'Hide sample codes' : 'Show sample recovery codes'}</Button>
        {backup ? <pre className="fww-code">sample-04KF{'\n'}sample-16LT{'\n'}sample-83AZ</pre> : null}
      </div> : null}
      {notice ? <p role="status" className="fww-result">{notice}</p> : null}
    </Card>
  </div>
}

interface Device { id:string; label:string; place:string; local?:boolean; known:boolean }
const deviceSeed: Device[] = [
  {id:'unknown',label:'New browser profile',place:'Location unconfirmed · 2 days ago',known:false},
  {id:'local',label:'This browser',place:'Active now',known:true,local:true},
  {id:'studio',label:'Studio tablet',place:'Studio · 1 hour ago',known:true},
  {id:'laptop',label:'Delivery laptop',place:'Delivery office · 3 hours ago',known:true},
]
const deviceFilters = ['All devices','Unrecognized'] as const
function DeviceSessions() {
  const [devices, setDevices] = useLocal('device-sessions', deviceSeed)
  const [filter, setFilter] = useState<typeof deviceFilters[number]>('All devices')
  const [notice, setNotice] = useState('')
  const shown = devices.filter((device) => filter === 'All devices' || !device.known)
  return <Card title="Device sessions" tools={<small>{devices.length} signed in</small>}>
    <Segments label="Device filter" items={deviceFilters} selected={filter} onSelect={setFilter} />
    <ul className="fww-list">{shown.map((device) => <li key={device.id} className="fww-row fww-between">
      <span><strong>{device.label}</strong><small className={'fww-subtext '+(!device.known?'fww-error':'')}>{device.place}{!device.known?' · Unrecognized':''}</small></span>
      <div className="fww-row">
        {!device.known ? <Button variant="outline" onClick={() => {setDevices(devices.map((item) => item.id===device.id?{...item,known:true}:item));setNotice('Device marked recognized.')}}>Recognize device</Button> : null}
        {!device.local ? <Button variant="ghost" onClick={() => {setDevices(devices.filter((item) => item.id!==device.id));setNotice(device.label+' signed out of the preview.')}} aria-label={'Sign out '+device.label}>Sign out</Button> : <small>Current device</small>}
      </div>
    </li>)}</ul>
    {!shown.length ? <p>No unrecognized devices.</p> : null}
    <Button variant="outline" type="button" disabled={devices.every((device) => device.local)} onClick={() => {
      setDevices(devices.filter((device) => device.local))
      setNotice('Other sample sessions were signed out.')
    }}>Sign out other devices</Button>
    {notice ? <p className="fww-result" role="status">{notice}</p> : null}
  </Card>
}

const leaveScenarios = ['Only owner','Member','Only member'] as const
type LeaveScenario = typeof leaveScenarios[number]
function LeaveWorkspace() {
  const [scenario, setScenario] = useState<LeaveScenario>('Only owner')
  const [recipient, setRecipient] = useState('Ari')
  const [review, setReview] = useState<'leave'|'delete'>()
  const [state, setState] = useLocal<Record<LeaveScenario,{handoff:boolean;left:boolean;deleted:boolean}>>('leave-preview', {
    'Only owner':{handoff:false,left:false,deleted:false},
    Member:{handoff:true,left:false,deleted:false},
    'Only member':{handoff:false,left:false,deleted:false},
  })
  const current = state[scenario]
  const eligible = current.handoff || scenario==='Member'
  function modify(patch: Partial<typeof current>) {
    setState((previous) => ({...previous,[scenario]:{...previous[scenario],...patch}}))
  }
  return <div className="fww-standalone fww-stack">
    <Segments label="Membership scenario" items={leaveScenarios} selected={scenario} onSelect={(item) => {setScenario(item);setReview(undefined)}} />
    <Card title="Leave or close a sample workspace">
      <div className="fww-panel fww-stack"><strong>Birch Studio</strong>
        {!eligible ? <p>{scenario === 'Only owner' ? 'Transfer ownership before leaving.' : 'Archive the empty sample workspace before leaving.'}</p> : <p>{current.left ? 'You left the sample workspace.' : 'The workspace is ready for your departure.'}</p>}
        {scenario==='Only owner' && !eligible ? <div className="fww-row"><select aria-label="New owner" value={recipient} onChange={(event) => setRecipient(event.target.value)}><option>Ari</option><option>June</option></select>
          <Button variant="outline" className="fww-primary" onClick={() => modify({handoff:true})}>Transfer to {recipient}</Button></div> : null}
        {scenario==='Only member' && !eligible ? <Button variant="outline" onClick={() => modify({handoff:true})}>Archive sample workspace</Button> : null}
        <Button variant="outline" disabled={!eligible||current.left} onClick={() => setReview('leave')}>Leave workspace</Button>
      </div>
      <div className="fww-row fww-between"><strong>Delete a sample account</strong><Button variant="outline" disabled={!current.left||current.deleted} onClick={() => setReview('delete')}>Review deletion</Button></div>
      {review ? <div className="fww-panel fww-stack"><p>{review==='leave'?'Leave the local workspace preview?':'Delete this sample account?'}</p>
        <div className="fww-row"><Button variant="outline" onClick={() => setReview(undefined)}>Cancel</Button><Button variant="outline" type="button" className="fww-primary" onClick={() => {
          modify(review==='leave'?{left:true}:{deleted:true});setReview(undefined)
        }}>{review==='leave'?'Confirm departure':'Confirm sample deletion'}</Button></div></div> : null}
      {current.deleted ? <p role="status" className="fww-result">The sample account is deleted.</p> : null}
    </Card>
  </div>
}

export const accountEntries: DemoEntry[] = [
  {id:'profile-settings',title:'Profile settings',description:'Edit a profile, preview a photo and save local reply preferences.',Demo:ProfileSettings},
  {id:'account-security',title:'Sample sign-in security',description:'Inspect sample methods, confirm verification and view recovery examples.',Demo:AccountSecurity},
  {id:'device-sessions',title:'Device sessions',description:'Review local sample devices and sign out another session.',Demo:DeviceSessions},
  {id:'leave-workspace',title:'Leave a sample workspace',description:'Transfer ownership, leave the sample workspace and review deletion.',Demo:LeaveWorkspace},
]
