import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useState } from 'react'
import { Field, Output, Panel, Segments, Toggle } from './ui'

const servers = [
  { name: 'Studio archive', tools: ['find_proofs', 'list_editions', 'reserve_sheet'] },
  { name: 'Dispatch desk', tools: ['read_delivery', 'send_notice'] },
  { name: 'Press calendar', tools: ['list_sessions', 'move_session'] },
]
const display = (name: string) => name.replaceAll('_', ' ')
export function ServerList() {
  const [items, setItems] = useState(servers)
  const [off, setOff] = useState<string[]>(['Press calendar', 'move_session'])
  const [name, setName] = useState('')
  const [adding, setAdding] = useState(false)
  function toggle(key: string) {
    setOff((prev) => (prev.includes(key) ? prev.filter((v) => v !== key) : [...prev, key]))
  }
  return (
    <div className="aw-demo">
      <Panel
        title="Connected servers"
        aside={<Button size="sm" variant="outline" onClick={() => setAdding((v) => !v)}>Add server</Button>}
      >
        {items.map((item) => (
          <div key={item.name}>
            <div className="aw-row">
              <strong>{item.name}</strong>
              <Toggle label={item.name} on={!off.includes(item.name)} change={() => toggle(item.name)} />
            </div>
            {!off.includes(item.name) && (
              <details open={item === items[0]}>
                <summary>{item.tools.length} tools available</summary>
                {item.tools.map((tool) => (
                  <div className="aw-row" key={tool}>
                    <code>{tool}</code>
                    <Toggle label={tool} on={!off.includes(tool)} change={() => toggle(tool)} />
                  </div>
                ))}
              </details>
            )}
          </div>
        ))}
        {adding && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!name.trim() || items.some((i) => i.name === name.trim())) return
              setItems([...items, { name: name.trim(), tools: ['get_status'] }])
              setAdding(false)
              setName('')
            }}
          >
            <Field label="Server name">
              <Input required value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Button type="submit" size="sm" variant="outline">Add connection</Button>
          </form>
        )}
      </Panel>
      <Output
        value={{
          activeTools: items
            .filter((i) => !off.includes(i.name))
            .flatMap((i) => i.tools.filter((t) => !off.includes(t))),
        }}
      />
    </div>
  )
}

const implementations = {
  find_proofs: {
    arg: 'edition',
    example: 'Orchard',
    result: (value: string) => ({ edition: value, proofs: 12, shelf: 'B2' }),
  },
  list_sessions: {
    arg: 'day',
    example: 'Tuesday',
    result: (value: string) => ({ day: value, sessions: ['Cover review', 'Press proof'] }),
  },
  read_delivery: {
    arg: 'shipment',
    example: 'SD-104',
    result: (value: string) => ({ shipment: value, received: 10, unit: 'sheets' }),
  },
}
export function ToolInspector() {
  const [tool, setTool] = useState<keyof typeof implementations>('find_proofs')
  const [query, setQuery] = useState('')
  const [value, setValue] = useState('Orchard')
  const [result, setResult] = useState<unknown>(implementations.find_proofs.result('Orchard'))
  const active = implementations[tool]
  return (
    <div className="aw-demo aw-wide-demo">
      <Panel title="Archive tool inspector" aside={<span className="aw-pill">Local server</span>}>
        <div className="aw-split">
          <div>
            <Field label="Find a tool">
              <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
            </Field>
            {Object.keys(implementations)
              .filter((id) => id.includes(query.toLowerCase()))
              .map((id) => (
                <Button size="sm" variant="outline"
                  className="aw-list-button"
                  key={id}
                  aria-pressed={id === tool}
                  onClick={() => {
                    const key = id as keyof typeof implementations
                    setTool(key)
                    setValue(implementations[key].example)
                    setResult(null)
                  }}
                >
                  {id}
                </Button>
              ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (value.trim()) setResult(active.result(value.trim()))
            }}
          >
            <h4>{tool}</h4>
            <code>{active.arg}: string</code>
            <Field label={active.arg}>
              <Input required value={value} onChange={(e) => setValue(e.target.value)} />
            </Field>
            <Button type="submit" size="sm" variant="default" className="aw-primary">Run tool</Button>
            {result !== null && (
              <>
                <h4>Result</h4>
                <Output value={result} />
              </>
            )}
          </form>
        </div>
      </Panel>
    </div>
  )
}

const available = ['archive', 'editor', 'edition']
const instructions =
  'Prepare a proof review for {{edition}}. Use {{archive}} and send the result to {{owner}}.'
export function InstructionsEditor() {
  const [text, setText] = useState(instructions)
  const [vars, setVars] = useState<Record<string, string>>({
    archive: 'Studio index',
    editor: 'Casey',
    edition: 'Orchard',
  })
  const [tab, setTab] = useState('Edit')
  const [saved, setSaved] = useState('')
  const tokens = Array.from(new Set(Array.from(text.matchAll(/\{\{(\w+)\}\}/g), (m) => m[1])))
  const missing = tokens.filter((key) => !vars[key]?.trim())
  const apply = (next: string) => {
    setText(next)
    setSaved('')
  }
  return (
    <div className="aw-demo">
      <Panel
        title="Agent instructions"
        aside={
          <Segments values={['Edit', 'Preview']} value={tab} onChange={setTab} label="Instruction view" />
        }
      >
        {tab === 'Edit' ? (
          <Field label="System instructions">
            <Textarea rows={5} value={text} onChange={(e) => apply(e.target.value)} />
          </Field>
        ) : (
          <p>{text.replace(/\{\{(\w+)\}\}/g, (token, key) => vars[key] || token)}</p>
        )}
        <div className="aw-tools">
          {available.map((key) => (
            <Button size="sm" variant="outline"
              key={key}
              onClick={() => {
                apply(text + ' {{' + key + '}}')
                setTab('Edit')
              }}
            >
              {key}
            </Button>
          ))}
        </div>
        {missing.map((key) => (
          <Field key={key} label={'Define ' + key}>
            <Input
              onBlur={(e) => {
                if (e.target.value.trim()) {
                  setVars({ ...vars, [key]: e.target.value.trim() })
                  setSaved('')
                }
              }}
              placeholder="Enter value and leave field"
            />
          </Field>
        ))}
        <div className="aw-row">
          <small className={missing.length || text.length > 600 ? 'aw-error' : ''}>
            {missing.length ? 'Undefined: ' + missing.join(', ') : text.length + ' / 600 characters'}
          </small>
          <Button size="sm" variant="outline"
            disabled={!!missing.length || !text.trim() || text.length > 600}
            onClick={() => setSaved('Instructions saved for this session.')}
          >
            Save
          </Button>
        </div>
        <output>{saved}</output>
      </Panel>
    </div>
  )
}

export function ToolPicker({ permissions = false }: { permissions?: boolean }) {
  const [scope, setScope] = useState('Agent tools')
  const [rules, setRules] = useState<Record<string, string>>({ reserve_sheet: 'Ask', send_notice: 'Never' })
  const [query, setQuery] = useState('')
  const enabled = servers.flatMap((s) => s.tools).filter((t) => rules[t] !== 'Never')
  const groups =
    scope === 'Agent tools' && !permissions
      ? [{ name: 'Studio tools', tools: servers.flatMap((i) => i.tools) }]
      : servers
  return (
    <div className="aw-demo">
      {!permissions && (
        <Segments
          label="Tool collection"
          values={['Agent tools', 'Servers']}
          value={scope}
          onChange={setScope}
        />
      )}
      <Panel
        title={permissions ? 'Tool permissions' : 'Available tools'}
        aside={<span>{enabled.length} of 7 enabled</span>}
      >
        {permissions ? (
          <div className="aw-tools">
            <Button size="sm" variant="outline"
              onClick={() =>
                setRules(Object.fromEntries(servers.flatMap((s) => s.tools).map((t) => [t, 'Ask'])))
              }
            >
              Ask for all
            </Button>
          </div>
        ) : (
          <Field label="Filter tools">
            <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
          </Field>
        )}
        {groups.map((s) => (
          <section key={s.name}>
            {(permissions || scope === 'Servers') && <h4>{s.name}</h4>}
            {s.tools
              .filter((t) => display(t).includes(query.toLowerCase()))
              .map((t) => (
                <div className="aw-row" key={t}>
                  <div>
                    <strong>{display(t)}</strong>
                    <small>{t}</small>
                  </div>
                  {permissions ? (
                    <NativeSelect size="sm"
                      aria-label={display(t) + ' permission'}
                      value={rules[t] || 'Always'}
                      onChange={(e) => setRules({ ...rules, [t]: e.target.value })}
                    >
                      {['Always', 'Ask', 'Never'].map((v) => (
                        <NativeSelectOption key={v}>{v}</NativeSelectOption>
                      ))}
                    </NativeSelect>
                  ) : (
                    <Toggle
                      label={t}
                      on={enabled.includes(t)}
                      change={() => setRules({ ...rules, [t]: enabled.includes(t) ? 'Never' : 'Always' })}
                    />
                  )}
                </div>
              ))}
          </section>
        ))}
      </Panel>
      <Output
        value={
          permissions
            ? Object.fromEntries(servers.flatMap((s) => s.tools).map((t) => [t, rules[t] || 'Always']))
            : { enabledTools: enabled }
        }
      />
    </div>
  )
}

export function ModelSettings() {
  const [model, setModel] = useState('Studio balanced'),
    [effort, setEffort] = useState('Medium'),
    [limit, setLimit] = useState(12),
    [fallback, setFallback] = useState('None'),
    [temp, setTemp] = useState(0.5)
  return (
    <div className="aw-demo">
      <Panel title="Model settings">
        <Field label="Model">
          <NativeSelect size="sm" value={model} onChange={(e) => setModel(e.target.value)}>
            {['Studio balanced', 'Studio fast', 'Studio research'].map((s) => (
              <NativeSelectOption key={s}>{s}</NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <small>
          {model === 'Studio fast' ? '64k' : model === 'Studio research' ? '256k' : '128k'} context · local
          configuration preview
        </small>
        <div className="aw-row">
          <strong>Reasoning</strong>
          <Segments
            label="Reasoning effort"
            values={['Low', 'Medium', 'High']}
            value={effort}
            onChange={setEffort}
          />
        </div>
        <div className="aw-row">
          <strong>Step limit</strong>
          <div className="aw-tools">
            <Button size="sm" variant="outline" aria-label="Decrease steps" disabled={limit <= 1} onClick={() => setLimit(limit - 1)}>
              −
            </Button>
            {limit}
            <Button size="sm" variant="outline" aria-label="Increase steps" disabled={limit >= 50} onClick={() => setLimit(limit + 1)}>
              +
            </Button>
          </div>
        </div>
        <Field label="Fallback">
          <NativeSelect size="sm" value={fallback} onChange={(e) => setFallback(e.target.value)}>
            {['None', 'Retry fast model', 'Stop and notify'].map((s) => (
              <NativeSelectOption key={s}>{s}</NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <details>
          <summary>Advanced settings</summary>
          <Field label={'Temperature · ' + temp}>
            <input
              type="range"
              min="0"
              max="1"
              step=".1"
              value={temp}
              onChange={(e) => setTemp(+e.target.value)}
            />
          </Field>
        </details>
      </Panel>
      <Output
        value={{ model, reasoning: effort.toLowerCase(), maxSteps: limit, fallback, temperature: temp }}
      />
    </div>
  )
}
