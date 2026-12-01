export type Role = 'Owner' | 'Editor' | 'Reader'
export type Member = { email:string; role:Role; pending:boolean; active:string }
export const roster: Member[] = [
  {email:'lee@studio.example',role:'Owner',pending:false,active:'Today'},
  {email:'jo@studio.example',role:'Editor',pending:false,active:'Yesterday'},
  {email:'kai@studio.example',role:'Reader',pending:true,active:'Invited'},
]
export function lastOwner(rows:Member[], row:Member) {
  return !row.pending && row.role==='Owner' && rows.filter(r=>!r.pending && r.role==='Owner').length===1
}
export function reviewEmails(input:string, rows:Member[]) {
  const seen=new Set(rows.map(r=>r.email.toLowerCase()))
  return input.split(/[\s,;]+/).map(word=>word.trim().toLowerCase()).filter(Boolean).map(email=>{
    const state=!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?'invalid':seen.has(email)?'duplicate':'ready'
    seen.add(email)
    return {email,state}
  })
}
export type Invitation = 'Pending' | 'Expired' | 'Revoked' | 'Used'
export function inviteState(invitation:Invitation, signedIn:string, recipient:string) {
  if (invitation!=='Pending') return invitation
  return signedIn.trim().toLowerCase()===recipient.trim().toLowerCase()?'Joinable':'Account mismatch'
}
export type Policy = {publish:boolean; manage:boolean; model:'Standard'|'Advanced'; budget:number}
export const policies:Record<Role,Policy>={
  Owner:{publish:true,manage:true,model:'Advanced',budget:180},Editor:{publish:true,manage:false,model:'Standard',budget:75},Reader:{publish:false,manage:false,model:'Standard',budget:10},
}
export function checkPolicy(policy:Policy) {
  if (!Number.isFinite(policy.budget) || policy.budget<0 || policy.budget>500) return 'Set a monthly allowance from $0 to $500.'
  if(policy.model==='Advanced' && policy.budget<25) return 'Advanced models need an allowance of at least $25.'
  return ''
}
export function uniqueName(name:string,names:string[]) {
  const trimmed=name.trim()
  return Boolean(trimmed) && !names.some(s=>s.toLowerCase()===trimmed.toLowerCase())
}
