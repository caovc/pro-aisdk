import './basic-settings.css'
import { NativeSelect } from '../../ui/native-select'
import type { ModelProfile } from './basic-generation'

export type FixtureCase='valid'|'invalid'|'truncated'
export type BasicOptions={source:'browser'|'gateway';profile:ModelProfile;fixture:FixtureCase}
export function BasicSettings({value,change,busy,structured=false}:{value:BasicOptions;change:(v:BasicOptions)=>void;busy:boolean;structured?:boolean}) {
  const local=typeof location!=='undefined'&&['localhost','127.0.0.1','[::1]'].includes(location.hostname)
  return <details className="fs-basic-settings"><summary>Model settings</summary>
    <label>Execution mode<NativeSelect aria-label="Execution mode" disabled={busy} value={value.source} onChange={e=>change({...value,source:e.target.value as BasicOptions['source']})}>
      <option value="browser">Browser fixture</option>{local&&<option value="gateway">Server Gateway</option>}</NativeSelect></label>
    {value.source==='gateway'?<label>Gateway profile<NativeSelect aria-label="Gateway profile" disabled={busy} value={value.profile} onChange={e=>change({...value,profile:e.target.value as ModelProfile})}>
      <option value="default">Server default</option><option value="openai">OpenAI</option><option value="anthropic">Anthropic</option><option value="google">Google</option></NativeSelect></label>:
      structured&&<label>Sample response<NativeSelect aria-label="Sample response" disabled={busy} value={value.fixture} onChange={e=>change({...value,fixture:e.target.value as FixtureCase})}>
      <option value="valid">Valid menu</option><option value="invalid">Wrong field type</option><option value="truncated">Truncated JSON</option></NativeSelect></label>}
    <small>{value.source==='gateway'?'Prompts go to the selected profile through the local server.':'Runs on this device. Local development also supports a server Gateway.'}</small>
  </details>
}
