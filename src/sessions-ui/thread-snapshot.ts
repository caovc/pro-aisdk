export type ThreadSnapshot = {
  title:string;workspace:string;model:string;messages:{role:'user'|'assistant';text:string}[]
  artifacts:string[];approval?:'approved'|'declined';approvalAt?:number
}
export function validSnapshot(value:unknown): value is ThreadSnapshot {
  if(!value || typeof value!=='object') return false
  const s=value as Partial<ThreadSnapshot>
  return [s.title,s.workspace,s.model].every(text=>typeof text==='string' && !!text.trim() && text.length<=240) &&
    Array.isArray(s.messages) && s.messages.length<=350 && s.messages.every(m=>m && ['user','assistant'].includes(m.role) && typeof m.text==='string' && m.text.length<=16000) &&
    Array.isArray(s.artifacts) && s.artifacts.length<=80 && s.artifacts.every(a=>typeof a==='string' && a.length<=300) &&
    (s.approval===undefined || ['approved','declined'].includes(s.approval)) && (s.approvalAt===undefined || Number.isFinite(s.approvalAt))
}
export function snapshot(session:ThreadSnapshot):ThreadSnapshot {
  const {title, workspace, model, artifacts, approval, approvalAt} = session
  return {title, workspace, model, artifacts, approval, approvalAt,messages:session.messages.map(({role,text})=>({role,text}))}
}
export function encodeSnapshot(value:ThreadSnapshot) {
  if (!validSnapshot(value)) throw new Error('This conversation exceeds the snapshot limits.')
  const bytes = new TextEncoder().encode(JSON.stringify(snapshot(value)))
  if (bytes.length>12000) throw new Error('This thread is too long for a portable link. Download its transcript instead.')
  return btoa(Array.from(bytes,b=>String.fromCharCode(b)).join('')).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
export function decodeSnapshot(code:string) {
  if (code.length>16000 || !/^[\w-]+$/.test(code)) return
  try {
    const raw=atob(code.replaceAll('-','+').replaceAll('_','/'))
    const data=JSON.parse(new TextDecoder().decode(Uint8Array.from(raw,c=>c.charCodeAt(0))))
    if(validSnapshot(data)) return snapshot(data)
  } catch { /* Invalid link. */ }
}
