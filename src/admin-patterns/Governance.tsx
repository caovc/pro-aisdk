import { NativeSelect } from '../ui/native-select'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useState } from 'react'
import { Panel, Row, Tabs, entry, download } from './ui'

const classes = ['Conversations', 'Files', 'Traces', 'Memory']
const ages = [
  [5, 9, 18, 37, 54],
  [3, 22, 62],
  [2, 8, 17, 36],
  [14, 80],
]
export function DataRetention() {
  const [rules, setRules] = useState([30, 90, 7, 0]),
    [draft, setDraft] = useState(rules)
  const expired = draft.flatMap((days, i) =>
      ages[i].filter((age) => days > 0 && age > days).map((age) => classes[i] + ' · ' + age + ' days old'),
    ),
    changed = draft.some((d, i) => d !== rules[i])
  return (
    <Panel title="Data retention">
      <h3>{expired.length} records due at next cleanup</h3>
      <p>Preview which sample records cross your selected retention periods.</p>
      {classes.map((key, i) => (
        <Row
          key={key}
          left={key}
          right={
            <label>
              <select
                aria-label={key + ' retention'}
                value={draft[i]}
                onChange={(e) => setDraft(draft.map((d, j) => (i === j ? +e.target.value : d)))}
              >
                {[7, 30, 90, 0].map((n) => (
                  <option value={n} key={n}>
                    {n ? n + ' days' : 'Keep indefinitely'}
                  </option>
                ))}
              </select>
            </label>
          }
        />
      ))}
      <div className="adm-line">
        <Button variant="outline" disabled={!changed} onClick={() => setRules(draft)}>
          Apply schedule
        </Button>
        <Button variant="outline" disabled={!changed} onClick={() => setDraft(rules)}>
          Discard
        </Button>
        <Button variant="outline" onClick={() => download('retention-preview.txt', expired.join('\n') || 'No records due')}>
          Export due records
        </Button>
      </div>
      <output>{changed ? 'Draft schedule · review before applying' : 'Current local schedule'}</output>
    </Panel>
  )
}
const models = [
  ['Spruce', '0.40'],
  ['Rowan', '1.20'],
  ['Cedar', '0.70'],
  ['Elm', '2.10'],
]
export function ModelAccess() {
  const [allowed, setAllowed] = useState(['Spruce', 'Rowan']),
    [defaultModel, setDefault] = useState('Spruce')
  return (
    <Panel
      title="Model access"
      aside={
        <Badge variant="secondary">
          {allowed.length} of {models.length} enabled
        </Badge>
      }
    >
      <label>
        Default for new chats
        <NativeSelect value={defaultModel} onChange={(e) => setDefault(e.target.value)}>
          {allowed.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </NativeSelect>
      </label>
      {models.map(([name, price]) => (
        <Row
          key={name}
          left={
            <label>
              <input
                type="checkbox"
                checked={allowed.includes(name)}
                disabled={allowed.length === 1 && allowed.includes(name)}
                onChange={() => {
                  const next = allowed.includes(name)
                    ? allowed.filter((x) => x !== name)
                    : [...allowed, name]
                  setAllowed(next)
                  if (!next.includes(defaultModel)) setDefault(next[0])
                }}
              />
              {name}
            </label>
          }
          right={'$' + price + ' / million tokens'}
        />
      ))}
      <output>New chats open with {defaultModel}.</output>
    </Panel>
  )
}
const reports = [
  {
    id: 1,
    title: 'Private contact detail',
    excerpt: 'Please contact the duty phone listed in the private roster.',
    flags: 3,
  },
  {
    id: 2,
    title: 'Incorrect reference',
    excerpt: 'The answer cites a handout that was withdrawn in May.',
    flags: 2,
  },
  { id: 3, title: 'Unrelated output', excerpt: 'A timetable request received a recipe instead.', flags: 1 },
]
export function ModerationQueue() {
  const [decisions, setDecisions] = useState<Record<number, string>>({}),
    [tab, setTab] = useState('Open'),
    [open, setOpen] = useState(0)
  const items = reports.filter((r) => Boolean(decisions[r.id]) === (tab === 'Resolved'))
  return (
    <Panel title="Reported responses">
      <Tabs
        values={['Open', 'Resolved']}
        value={tab}
        onChange={(v) => {
          setTab(v)
          setOpen(0)
        }}
      />
      {items.map((r) => (
        <div key={r.id}>
          <Button variant="outline"
            className="adm-list-button"
            aria-expanded={open === r.id}
            onClick={() => setOpen(open === r.id ? 0 : r.id)}
          >
            {r.title} · {r.flags} reports
          </Button>
          {open === r.id && (
            <div className="adm-box">
              <p>{r.excerpt}</p>
              {tab === 'Open' ? (
                <div className="adm-line">
                  {['Keep response', 'Hide response'].map((d) => (
                    <Button variant="outline"
                      key={d}
                      onClick={() => {
                        setDecisions({ ...decisions, [r.id]: d })
                        setOpen(0)
                      }}
                    >
                      {d}
                    </Button>
                  ))}
                </div>
              ) : (
                <>
                  <small>{decisions[r.id]}</small>
                  <Button variant="outline"
                    onClick={() => {
                      const next = { ...decisions }
                      delete next[r.id]
                      setDecisions(next)
                      setOpen(0)
                    }}
                  >
                    Reopen report
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      ))}
      {!items.length && <p>No reports in this view.</p>}
    </Panel>
  )
}
export function WorkspaceDataPolicy() {
  const [role, setRole] = useState('Owner'),
    [policy, setPolicy] = useState([false, false]),
    [draft, setDraft] = useState(policy),
    [notice, setNotice] = useState('')
  const dirty = draft.some((v, i) => v !== policy[i])
  return (
    <Panel title="Workspace data policy" aside={<small>14 members</small>}>
      <Tabs
        label="View as"
        values={['Owner', 'Member']}
        value={role}
        onChange={(v) => {
          setRole(v)
          setDraft(policy)
          setNotice('')
        }}
      />
      {['Exclude data from model training', 'Require zero provider retention'].map((name, i) => (
        <label key={name}>
          <input
            type="checkbox"
            checked={draft[i]}
            disabled={role === 'Member'}
            onChange={() => {
              setDraft(draft.map((v, j) => (i === j ? !v : v)))
              setNotice('')
            }}
          />
          {name}
        </label>
      ))}
      <p>
        {draft[1]
          ? 'The preview model is unavailable with zero retention.'
          : 'All three catalog models qualify.'}
      </p>
      <Button variant="outline"
        disabled={role !== 'Owner' || !dirty}
        onClick={() => {
          setPolicy(draft)
          setNotice('Local policy applied to 14 members.')
        }}
      >
        Apply rules
      </Button>
      <output>
        {notice ||
          (role === 'Member'
            ? 'Read-only member view'
            : dirty
              ? 'Review pending changes'
              : 'Workspace policy is current')}
      </output>
    </Panel>
  )
}
export function TrustCenter() {
  const [region, setRegion] = useState('Europe'),
    [requested, setRequested] = useState(false),
    [signing, setSigning] = useState(false),
    [signed, setSigned] = useState(''),
    [name, setName] = useState('')
  return (
    <Panel title="Trust center">
      <label>
        Workspace region
        <select value={region} onChange={(e) => setRegion(e.target.value)}>
          <option>Europe</option>
          <option>United States</option>
        </select>
      </label>
      <div className="adm-box">
        <b>Data in {region}</b>
        <p>This sample policy excludes workspace content from training.</p>
      </div>
      <Row
        left="Studio data practices"
        right={
          <Button variant="outline"
            onClick={() =>
              download(
                'studio-data-practices.txt',
                'Sample workspace region: ' + region + '\nTraining excluded by workspace policy.',
              )
            }
          >
            Download
          </Button>
        }
      />
      <Row
        left="Controls review · restricted"
        right={
          <Button variant="outline" disabled={requested} onClick={() => setRequested(true)}>
            {requested ? 'Request recorded' : 'Request access'}
          </Button>
        }
      />
      <Row
        left="Sample data agreement"
        right={
          <Button variant="outline" disabled={!!signed} onClick={() => setSigning(true)}>
            {signed ? 'Recorded' : 'Review agreement'}
          </Button>
        }
      />
      {signing && (
        <form
          className="adm-box"
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim()) {
              setSigned(name.trim())
              setSigning(false)
            }
          }}
        >
          <p>This sample records an acknowledgement for this browser session.</p>
          <label>
            Display name
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <Button type="submit" disabled={!name.trim()}>Record acknowledgement</Button>
        </form>
      )}
      {signed && <output>Acknowledged locally by {signed}.</output>}
    </Panel>
  )
}
const providers = [
  {
    name: 'Spruce inference',
    type: 'Model provider',
    region: 'Europe',
    scope: 'Prompt and response for the active run',
  },
  {
    name: 'Rowan inference',
    type: 'Model provider',
    region: 'United States',
    scope: 'Selected request content',
  },
  {
    name: 'Studio storage',
    type: 'Infrastructure',
    region: 'Europe',
    scope: 'Project files and encrypted backups',
  },
  {
    name: 'Workshop relay',
    type: 'Infrastructure',
    region: 'United States',
    scope: 'Delivery metadata · planned January 8',
  },
]
export function SubprocessorList() {
  const [reg, setReg] = useState('All regions'),
    [email, setEmail] = useState(''),
    [sub, setSub] = useState('')
  const items = providers.filter((p) => reg === 'All regions' || p.region === reg)
  return (
    <Panel title="Subprocessors">
      <label>
        Data region
        <select value={reg} onChange={(e) => setReg(e.target.value)}>
          {['All regions', 'Europe', 'United States'].map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      {['Model provider', 'Infrastructure'].map((type) => (
        <section key={type}>
          <h4>{type}</h4>
          {items
            .filter((p) => p.type === type)
            .map((p) => (
              <details key={p.name}>
                <summary>
                  {p.name} · {p.region}
                </summary>
                <p>{p.scope}</p>
              </details>
            ))}
        </section>
      ))}
      <Button variant="outline"
        onClick={() =>
          download(
            'studio-subprocessors.csv',
            [
              'Name,Type,Region,Data',
              ...items.map((p) => [p.name, p.type, p.region, p.scope].join(',')),
            ].join('\n'),
          )
        }
      >
        Download filtered CSV
      </Button>
      <form
        className="adm-line"
        onSubmit={(e) => {
          e.preventDefault()
          setSub(email)
        }}
      >
        <label>
          Change notices
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <Button type="submit">Save local subscription</Button>
      </form>
      {sub && <output>Local preference saved for {sub}.</output>}
    </Panel>
  )
}
const regions = ['Europe', 'United States', 'United Kingdom', 'Australia']
export function DataRegion() {
  const [home, setHome] = useState('Europe'),
    [target, setTarget] = useState('Europe'),
    [phase, setPhase] = useState('Current'),
    [workspace, setWorkspace] = useState('')
  return (
    <Panel title="Data region" aside={<small>{home} · current</small>}>
      {regions.map((r) => (
        <Button variant="ghost"
          key={r}
          className="adm-list-button"
          aria-pressed={r === target}
          disabled={phase === 'Moving'}
          onClick={() => {
            setTarget(r)
            setPhase('Current')
            setWorkspace('')
          }}
        >
          {r}
          {r === home ? ' · stored here' : ''}
        </Button>
      ))}
      {target !== home && (
        <div className="adm-box">
          <p>
            Move 2.4 GB. Local estimate: 7 minutes read-only.{' '}
            {target === 'Australia'
              ? 'Rowan is unavailable in this region.'
              : 'Both studio models are available.'}
          </p>
          {phase === 'Current' && <Button variant="outline" onClick={() => setPhase('Confirm')}>Review move</Button>}
          {phase === 'Confirm' && (
            <>
              <label>
                Type Studio to confirm
                <Input value={workspace} onChange={(e) => setWorkspace(e.target.value)} />
              </label>
              <Button variant="outline" disabled={workspace !== 'Studio'} onClick={() => setPhase('Moving')}>
                Start local move
              </Button>
            </>
          )}
          {phase === 'Moving' && (
            <>
              <progress aria-label="Migration progress" value={1} max={2} />
              <Button variant="outline"
                onClick={() => {
                  setHome(target)
                  setPhase('Finished')
                }}
              >
                Finish sample migration
              </Button>
            </>
          )}
        </div>
      )}
      {phase === 'Finished' && <output>Workspace now uses {home}.</output>}
    </Panel>
  )
}
export const governanceEntries = [
  entry(
    'data-retention',
    'Data retention',
    'Preview which records expire under a draft policy and export the affected rows.',
    'DataRetention',
    DataRetention,
  ),
  entry(
    'model-access',
    'Model access',
    'Choose available models and enforce an available default.',
    'ModelAccess',
    ModelAccess,
  ),
  entry(
    'moderation-queue',
    'Moderation queue',
    'Inspect grouped reports, resolve a sample response and reopen a decision.',
    'ModerationQueue',
    ModerationQueue,
  ),
  entry(
    'workspace-data-policy',
    'Workspace data policy',
    'Review model impact before applying workspace-wide retention rules.',
    'WorkspaceDataPolicy',
    WorkspaceDataPolicy,
  ),
  entry(
    'trust-center',
    'Trust center',
    'Inspect region claims, download a policy and record a sample agreement.',
    'TrustCenter',
    TrustCenter,
  ),
  entry(
    'subprocessor-list',
    'Subprocessor list',
    'Filter processors by region, inspect data access and export a CSV.',
    'SubprocessorList',
    SubprocessorList,
  ),
  entry(
    'data-region',
    'Data region',
    'Review a region change, confirm the workspace and simulate migration.',
    'DataRegion',
    DataRegion,
  ),
]
