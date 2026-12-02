import { Button } from '../ui/button'
import { useEffect, useState } from 'react'
import type { DemoEntry } from '../catalog-types'
import { Card, Segments, Switch, useLocal } from './ui'

function NotificationChannels() {
  const [delivery, setDelivery] = useLocal('delivery-channels', { email: false, relay: false, browser: false, mobile: true })
  const [notice, setNotice] = useState('')
  function change<K extends keyof typeof delivery>(key: K, value: boolean) {
    setDelivery((previous) => ({ ...previous, [key]: value }))
  }
  return <Card title="Delivery channels">
    <dl className="fww-list fww-channel-values">
      <div><dt>In this app</dt><dd>Inbox and activity panel</dd></div>
      <div><dt>Email</dt><dd className="fww-row fww-between"><span>lee@fieldwork.example · {delivery.email ? 'Verified in this example' : 'Unverified'}</span>
        <Button variant="outline" onClick={() => { change('email', !delivery.email); setNotice(delivery.email ? 'Local verification cleared.' : 'Local email marked verified.') }}>{delivery.email ? 'Clear verification' : 'Verify sample address'}</Button></dd></div>
      <div><dt>Team relay</dt><dd className="fww-row fww-between"><span>{delivery.relay ? 'Connected to a local delivery channel' : 'Connect a sample team channel'}</span><Button variant="outline" onClick={() => change('relay', !delivery.relay)}>{delivery.relay ? 'Disconnect relay' : 'Connect relay'}</Button></dd></div>
    </dl>
    <div className="fww-panel fww-stack">
      <div className="fww-row fww-between"><strong>Devices</strong><Button variant="outline" type="button" disabled={!delivery.browser && !delivery.mobile} onClick={() => setNotice('A test notification appeared in this preview.')}>Send test</Button></div>
      <Switch label="This browser" detail="Local preview setting" enabled={delivery.browser} onChange={(value) => change('browser', value)} />
      {delivery.mobile ? <div className="fww-row fww-between"><span>Studio tablet</span><Button variant="outline" type="button" onClick={() => change('mobile', false)}>Remove tablet</Button></div> : null}
    </div>
    {notice ? <p className="fww-result" role="status">{notice}</p> : null}
  </Card>
}

const unsubscribeScenarios = ['Valid link', 'Expired link'] as const
type EmailChoice = 'weekly' | 'monthly' | 'none' | 'all-off'

function EmailUnsubscribe() {
  const [scenario, setScenario] = useState<typeof unsubscribeScenarios[number]>('Valid link')
  const [choice, setChoice] = useLocal<EmailChoice>('email-frequency', 'none')
  const [renewed, setRenewed] = useState(false)
  const valid = scenario === 'Valid link' || renewed
  const message = {
    weekly: 'Weekly notes are enabled.',
    monthly: 'You will receive a monthly summary.',
    none: 'You unsubscribed from the weekly notes.',
    'all-off': 'All sample email categories are off.',
  }[choice]
  return <div className="fww-standalone fww-stack">
    <Segments label="Link status" items={unsubscribeScenarios} selected={scenario} onSelect={(item) => { setScenario(item); setRenewed(false) }} />
    <Card title="Project notes preferences">
      {valid ? <>
        <p className="fww-result" role="status">{message}</p><small>Recipient · lee@fieldwork.example</small>
        <div className="fww-row">
          <Button variant="outline" type="button" onClick={() => setChoice('monthly')}>Monthly instead</Button>
          <Button variant="outline" type="button" onClick={() => setChoice(choice === 'none' ? 'weekly' : 'none')}>{choice === 'none' ? 'Undo unsubscribe' : 'Unsubscribe from weekly'}</Button>
          <Button variant="outline" type="button" onClick={() => setChoice('all-off')}>Stop all email</Button>
        </div>
      </> : <>
        <p className="fww-error">The sample link has expired.</p>
        <Button variant="outline" type="button" onClick={() => setRenewed(true)}>Restore local link</Button>
      </>}
      <a href="#notification-channels">Delivery settings</a>
    </Card>
  </div>
}

const awayRows = [
  { title: 'Review the import handoff', type: 'Decision', note: 'The release steward is waiting for a checklist review.', action: 'decision-inbox' },
  { title: 'Proof export paused', type: 'Failure', note: 'The proof image had no color profile. Inspect the sample again.', action: 'agent-run-tree' },
  { title: 'Print schedule update', type: 'Discussion', note: 'June moved the press review to the afternoon shift.', action: 'board-screen' },
]
function AwayDigest() {
  const [dismissed, setDismissed] = useState(false)
  const [active, setActive] = useState(0)
  const [all, setAll] = useState(false)
  const item = awayRows[active]
  return <Card title="Since your last visit" tools={<Button variant="outline" type="button" onClick={() => setDismissed(!dismissed)}>{dismissed ? 'Restore digest' : 'Dismiss digest'}</Button>}>
    {dismissed ? <p role="status">Digest dismissed.</p> : <>
      <ul className="fww-list">{awayRows.map((row, index) => <li key={row.title}>
        <Button variant="ghost" className="fww-list-button" type="button" aria-pressed={index === active} onClick={() => setActive(index)}><strong>{row.title}</strong><small>{row.type}</small></Button>
      </li>)}</ul>
      <article className="fww-panel fww-stack" aria-label="Selected activity"><strong>{item.title}</strong><p>{item.note}</p><a href={'#' + item.action}>Open related demo</a></article>
      <Button variant="outline" type="button" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Hide completed runs' : 'Show completed runs'}</Button>
      {all ? <ul className="fww-list" aria-label="Completed runs"><li>Accessibility scan · Complete</li><li>Front matter check · Complete</li></ul> : null}
    </>}
  </Card>
}

function NotifyWhenDone() {
  const [enabled, setEnabled] = useState(false)
  const [seconds, setSeconds] = useState<number | null>(null)
  const done = seconds === 0
  useEffect(() => {
    if (!seconds) return
    const timeout = setTimeout(() => setSeconds(seconds - 1), 1000)
    return () => clearTimeout(timeout)
  }, [seconds])
  useEffect(() => {
    if (!done || !enabled) return
    const previous = document.title
    document.title = 'Run completed · Fieldwork'
    return () => { document.title = previous }
  }, [done, enabled])
  return <Card title="Review the release handoff">
    <p>{done ? 'All 12 notes reviewed.' : seconds ? `Reading sample notes · ${seconds}s remaining` : 'The preview can run this check in 5 seconds.'}</p>
    <div className="fww-row">
      <progress aria-label="Run progress" value={seconds === null ? 0 : 5 - seconds} max={5} />
      <Button variant="ghost" type="button" aria-pressed={enabled} onClick={() => setEnabled(!enabled)}>{enabled ? 'Notification on' : 'Notify me'}</Button>
    </div>
    <div className="fww-row"><Button variant="outline" type="button" className="fww-primary" disabled={seconds !== null && !done} onClick={() => setSeconds(5)}>Finish in 5 seconds</Button>
      <Button variant="outline" type="button" disabled={seconds === null} onClick={() => setSeconds(null)}>Reset run</Button></div>
    {done ? <p className="fww-result" role="status">{enabled ? 'Review finished. The browser tab title has been updated.' : 'Review finished.'}</p> : null}
  </Card>
}

const toastSamples = {
  Complete: { title: 'Proof check finished', note: 'Reviewed 12 labels. One annotation needs attention.', route: 'agents-screen' },
  Failed: { title: 'Index run failed', note: 'The local source could not be opened.', route: 'agent-run-tree' },
  Approval: { title: 'Approval requested', note: 'The release steward has a handoff ready.', route: 'decision-inbox' },
} as const

function RunFinishedToast() {
  const [stack, setStack] = useState<{ kind: keyof typeof toastSamples; id: number }[]>([])
  const [selected, setSelected] = useState<number>()
  function add(items: (keyof typeof toastSamples)[]) {
    setStack((previous) => {
      const next = (previous.at(-1)?.id ?? 0) + 1
      return [...previous, ...items.map((kind, index) => ({ kind, id: next + index }))]
    })
  }
  return <Card title="Run notifications">
    <div className="fww-row">
      <Button variant="outline" onClick={() => add(['Complete'])}>Finish a run</Button><Button variant="outline" onClick={() => add(['Failed'])}>Fail a run</Button>
      <Button variant="outline" onClick={() => add(['Approval'])}>Request review</Button><Button variant="outline" onClick={() => add(['Complete', 'Failed', 'Approval'])}>Add three results</Button>
    </div>
    <div className="fww-stack fww-toast-stack" aria-label="Notification stack" aria-live="polite">
      {stack.map(({ kind, id }) => <article key={id} className="fww-panel fww-stack" data-error={kind === 'Failed'}>
        <div className="fww-row fww-between"><span><strong>{toastSamples[kind].title}</strong> <small>{kind}</small></span><Button variant="ghost" type="button" aria-label={'Dismiss ' + toastSamples[kind].title} onClick={() => {
          setStack((previous) => previous.filter((row) => row.id !== id))
          if (selected === id) setSelected(undefined)
        }}>×</Button></div>
        <small>{toastSamples[kind].note}</small>
        <div><Button variant="outline" type="button" aria-expanded={id === selected} onClick={() => setSelected(id === selected ? undefined : id)}>{id === selected ? 'Hide details' : 'Open result'}</Button></div>
        {id === selected ? <a href={'#' + toastSamples[kind].route}>Open related demo</a> : null}
      </article>)}
      {!stack.length ? <p className="fww-muted">No run notifications.</p> : null}
    </div>
  </Card>
}

function EmailLayout() {
  const [expanded, setExpanded] = useState(false)
  const [open, setOpen] = useState(true)
  return <Card title="Notification email">
    <Button variant="outline" type="button" className="fww-list-button" aria-expanded={open} onClick={() => setOpen(!open)}>
      <span><strong>Fieldwork updates</strong><small> · The proof audit is ready</small></span><small>09:41</small>
    </Button>
    {open ? <article className="fww-email fww-stack" aria-label="Email content">
      <header><strong>Proof audit complete</strong><p>The local audit checked 18 sample panels against the release sheet.</p></header>
      <p className="fww-result">Two annotations need a second review before the next press run.</p>
      <dl className="fww-email-details"><div><dt>Run duration</dt><dd>3 min 12 sec</dd></div><div><dt>Panels checked</dt><dd>18</dd></div><div><dt>Started by</dt><dd>June</dd></div></dl>
      <Button variant="outline" type="button" className="fww-primary" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>Open the result</Button>
      {expanded ? <p role="status">Panel 7 is missing a label. Panel 11 has two items marked with the same number.</p> : null}
      <footer className="fww-row"><a href="#notification-channels">Notification settings</a><a href="#email-unsubscribe">Unsubscribe</a></footer>
    </article> : null}
  </Card>
}

export const notificationEntries: DemoEntry[] = [
  { id:'notification-channels', title:'Notification delivery', description:'Change sample delivery channels and test a local device notification.', Demo:NotificationChannels },
  { id:'email-unsubscribe', title:'Email frequency', description:'Handle a valid or expired link and change the sample subscription.', Demo:EmailUnsubscribe },
  { id:'away-digest', title:'Away digest', description:'Inspect activity since the last visit and dismiss or restore the digest.', Demo:AwayDigest },
  { id:'notify-when-done', title:'Notify when done', description:'Follow a timed run and set an in-tab completion notification.', Demo:NotifyWhenDone },
  { id:'run-finished-toast', title:'Run notification stack', description:'Add and inspect local run status notifications.', Demo:RunFinishedToast },
  { id:'email-layout', title:'Notification email layout', description:'Open a run notification inside a sample email and inspect its result.', Demo:EmailLayout },
]
