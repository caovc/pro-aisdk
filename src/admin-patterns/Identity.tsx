import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useState } from 'react'
import { Panel, Row, Tabs, Copy, entry } from './ui'

export function DomainVerification() {
  const [domain, setDomain] = useState('studio.example'),
    [draft, setDraft] = useState(''),
    [record, setRecord] = useState(false),
    [verified, setVerified] = useState(false),
    [join, setJoin] = useState(false),
    [note, setNote] = useState('')
  function add() {
    const value = draft.trim().toLowerCase()
    if (
      !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(value) ||
      ['gmail.com', 'outlook.com', 'yahoo.com'].includes(value)
    ) {
      setNote('Choose a valid organization domain.')
      return
    }
    setDomain(value)
    setRecord(false)
    setVerified(false)
    setJoin(false)
    setDraft('')
    setNote('')
  }
  const txt = 'studio-verification=' + domain.replaceAll('.', '-') + '-sample'
  return (
    <Panel title="Domain verification" aside={<small>{verified ? 'Verified' : 'Awaiting TXT'}</small>}>
      <h3>{domain}</h3>
      <Row left="TXT · _studio" right={<Copy text={txt} label="Copy TXT" />} />
      <code>{txt}</code>
      {!verified ? (
        <>
          <label>
            <input type="checkbox" checked={record} onChange={(e) => setRecord(e.target.checked)} /> Add
            record to sample DNS zone
          </label>
          <Button variant="outline"
            onClick={() => {
              setVerified(record)
              setNote(record ? 'Sample record matched.' : 'Record has not appeared in the sample zone.')
            }}
          >
            Check record
          </Button>
        </>
      ) : (
        <label>
          <input type="checkbox" checked={join} onChange={(e) => setJoin(e.target.checked)} /> Allow members
          of this sample domain to join
        </label>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <label>
          Another organization domain
          <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="atelier.example" />
        </label>
        <Button type="submit" disabled={!draft.trim()}>Use domain</Button>
      </form>
      {note && <output>{note}</output>}
    </Panel>
  )
}
export function SsoSetup() {
  const [provider, setProvider] = useState('Atlas OIDC'),
    [step, setStep] = useState(0),
    [url, setUrl] = useState(''),
    [required, setRequired] = useState(false),
    [error, setError] = useState('')
  function validate() {
    try {
      const u = new URL(url)
      if (u.protocol !== 'https:' || !u.hostname.includes('.')) throw Error()
      setStep(2)
      setError('')
    } catch {
      setError('Enter an HTTPS metadata URL with a hostname.')
    }
  }
  return (
    <Panel title="Single sign-on" aside={<small>Step {Math.min(step + 1, 4)} of 4</small>}>
      <ol className="adm-setup-steps">
        {['Provider', 'Metadata', 'Test sign-in', 'Enforcement'].map((name, i) => (
          <li key={name} aria-current={step === i ? 'step' : undefined}>
            {name}
          </li>
        ))}
      </ol>
      {step === 0 ? (
        <>
          <p>Choose a sample identity provider.</p>
          <Tabs
            values={['Atlas OIDC', 'Studio SAML', 'Custom OIDC']}
            value={provider}
            onChange={setProvider}
          />
          <Button variant="outline" onClick={() => setStep(1)}>Configure provider</Button>
        </>
      ) : step === 1 ? (
        <>
          <Row
            left="Sample callback"
            right={<Copy text="https://studio.example/auth/callback" label="Copy callback" />}
          />
          <label>
            {provider} metadata URL
            <Input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://identity.example/metadata"
            />
          </label>
          <Button variant="outline" onClick={validate}>Check metadata</Button>
        </>
      ) : step === 2 ? (
        <>
          <p>Metadata URL accepted. Run the local sign-in fixture before enforcing SSO.</p>
          <Button variant="outline" onClick={() => setStep(3)}>Test sample sign-in</Button>
        </>
      ) : (
        <>
          <output>Sample sign-in passed for {provider}.</output>
          <label>
            <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} />{' '}
            Require SSO for members
          </label>
          <small>One named recovery administrator retains local access.</small>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {step > 0 && (
        <Button variant="outline"
          onClick={() => {
            setStep(0)
            setRequired(false)
            setError('')
          }}
        >
          Restart setup
        </Button>
      )}
    </Panel>
  )
}
export function ScimProvisioning() {
  const [seats, setSeats] = useState(0),
    [pending, setPending] = useState(['Jules', 'Avery']),
    [roles, setRoles] = useState(['Member', 'Owner']),
    [rotating, setRotating] = useState(false),
    [sequence, setSequence] = useState(1),
    [shown, setShown] = useState(''),
    [note, setNote] = useState('')
  return (
    <Panel title="Directory provisioning" aside={<small>Sample directory</small>}>
      <h3>{pending.length} pending additions</h3>
      {pending.map((n) => (
        <Row
          key={n}
          left={n + ' · seat required'}
          right={
            <Button variant="outline"
              onClick={() => {
                if (!seats) {
                  setNote('Allocate a sample seat before retrying.')
                  return
                }
                setSeats(seats - 1)
                setPending(pending.filter((v) => v !== n))
                setNote(n + ' added to the workspace.')
              }}
            >
              Retry {n}
            </Button>
          }
        />
      ))}
      <Button variant="outline"
        onClick={() => {
          setSeats(seats + 1)
          setNote('One sample seat allocated.')
        }}
      >
        Allocate sample seat
      </Button>
      <h4>Directory groups</h4>
      {['Editors', 'Operators'].map((g, i) => (
        <Row
          key={g}
          left={g}
          right={
            <select
              aria-label={g + ' role'}
              value={roles[i]}
              onChange={(e) => setRoles(roles.map((r, j) => (i === j ? e.target.value : r)))}
            >
              {['Member', 'Owner', 'Unmapped'].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          }
        />
      ))}
      <Row
        left="Directory endpoint"
        right={<Copy text="https://studio.example/directory/v2" label="Copy endpoint" />}
      />
      <Button variant="outline"
        onClick={() => {
          if (!rotating) {
            setRotating(true)
            setShown('')
            return
          }
          setSequence(sequence + 1)
          setShown('demo-directory-token-' + (sequence + 1))
          setRotating(false)
        }}
      >
        {rotating ? 'Confirm token rotation' : 'Rotate sample token'}
      </Button>
      {shown && (
        <div className="adm-box">
          <code>{shown}</code>
          <Button variant="outline" onClick={() => setShown('')}>Hide token</Button>
        </div>
      )}
      {note && <output>{note}</output>}
    </Panel>
  )
}
export const identityEntries = [
  entry(
    'domain-verification',
    'Domain verification',
    'Inspect a sample TXT record and verify organization ownership in a local DNS fixture.',
    'DomainVerification',
    DomainVerification,
  ),
  entry(
    'sso-setup',
    'SSO setup',
    'Configure metadata, test a sample identity and gate SSO enforcement.',
    'SsoSetup',
    SsoSetup,
  ),
  entry(
    'scim-provisioning',
    'SCIM provisioning',
    'Handle seat failures, map directory roles and rotate a sample token.',
    'ScimProvisioning',
    ScimProvisioning,
  ),
]
