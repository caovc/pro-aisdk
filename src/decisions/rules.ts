function words(text: string) {
  return text.normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
}
function intersects(a: Set<string>, b: Set<string>) {
  return [...a].filter(w => b.has(w)).length
}
const desks = {
  Logistics: ['shipment', 'delivery', 'warehouse', 'parcel', 'tracking', 'courier'],
  Accounts: ['invoice', 'payment', 'refund', 'charge', 'receipt', 'billing'],
  Access: ['login', 'password', 'account', 'permission', 'invite', 'access'],
}
export function routeRequest(request: string, threshold: number) {
  const tokens = new Set(words(request))
  const ranked = Object.entries(desks).map(([desk, terms]) => ({
    desk, hits:terms.filter(t => tokens.has(t)),
  })).sort((a,b) => b.hits.length-a.hits.length)
  const first = ranked[0]
  const score = Math.round(100 * first.hits.length / (1 + ranked.reduce((n,r) => n+r.hits.length,0)))
  const accepted = first.hits.length > ranked[1].hits.length && score >= threshold
  return {desk:accepted ? first.desk : 'Manual review', score, ranked}
}
export function scorecard(rows: {value:number;weight:number}[]) {
  const total = rows.reduce((s,r) => s+r.weight,0)
  if (!total) return null
  return Math.round(rows.reduce((s,r) => s+r.value*r.weight,0)/total)
}
export function assessReleaseNote(note: string) {
  const terms = new Set(words(note))
  const checks = [
    [['migration', 'schema', 'api', 'endpoint', 'index'], ['version', 'route', 'table', 'database'], ['metric', 'latency', 'request', 'records']],
    [['adds', 'fixes', 'updates', 'removes', 'limits'], ['because', 'to', 'so'], ['users', 'teams', 'clients', 'operators']],
    [['rollout', 'rotate', 'flag', 'gradual'], ['test', 'tested', 'verified', 'check'], ['rollback', 'revert', 'restore']],
  ]
  return checks.map((groups) => {
    const count = groups.filter((group) => group.some((term) => terms.has(term))).length
    return Math.round(100 * count / groups.length)
  })
}
export function judgeCandidates(brief:string, candidates:string[]) {
  const required = new Set(words(brief))
  return candidates.map((text,index) => {
    const tokens = words(text)
    const unique = new Set(tokens)
    const matched = intersects(required, unique)
    const coverage = required.size ? matched/required.size : 0
    const precision = tokens.length ? matched/tokens.length : 0
    const score = coverage && precision ? Math.round(100 * 5 * coverage * precision / (4 * precision + coverage)) : 0
    return {text,index,matched,total:required.size,score}
  }).filter(c=>c.text.trim()).sort((a,b)=>b.score-a.score||a.index-b.index)
}
export function verifyOutput(text:string, catalog:string[]) {
  let value:unknown
  try {value=JSON.parse(text)} catch {return ['Invalid JSON syntax']}
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ['Expected an object']
  const entry = value as Record<string,unknown>
  const issues:string[]=[]
  if (typeof entry.answer !== 'string' || !entry.answer.trim()) issues.push('Provide a nonempty answer')
  if (typeof entry.confidence !== 'number' || entry.confidence < 0 || entry.confidence > 1) issues.push('Confidence must be a number from 0 to 1')
  if (!Array.isArray(entry.sources) || !entry.sources.length) issues.push('Include at least one source')
  else for (const s of new Set(entry.sources)) if (typeof s !== 'string' || !catalog.includes(s)) issues.push('Unknown source: ' + String(s))
  return issues
}
export function detectLoop(log:string[], budget:number) {
  const calls = log.map(x=>x.trim().toLowerCase().replace(/\s+/g,' ')).filter(Boolean)
  for (let size=1; size<=Math.floor(calls.length/2); size++) {
    const last=calls.slice(-size)
    const previous=calls.slice(-2*size,-size)
    if(last.every((call,i)=>call===previous[i])) return {action:'Pause', reason:'Repeated cycle',cycle:last}
  }
  return calls.length >= budget ? {action:'Pause',reason:'Step budget reached',cycle:[]} :
    {action:'Continue',reason:Math.max(0,budget-calls.length)+' steps remaining',cycle:[]}
}
const tagRules = {
  Billing:['invoice','payment','refund','charge','receipt','billing'],
  Scheduling:['meeting','appointment','slot','reschedule','calendar'],
  Support:['error','broken','stuck','failed','problem'],
  Urgent:['urgent','today','immediately','outage'],
}
export function tagEmail(subject:string, body:string) {
  const heading = new Set(words(subject)), text = new Set(words(body))
  return Object.entries(tagRules).map(([tag,terms])=>({
    tag, evidence:terms.filter(t => heading.has(t) || text.has(t)),
    weight:2*intersects(heading,new Set(terms))+intersects(text,new Set(terms))
  })).filter(t=>t.weight>0).sort((a,b)=>b.weight-a.weight)
}
function trigrams(name:string) {
  const clean = words(name).sort().join(' ')
  if (!clean) return new Set<string>()
  const padded='  '+clean+'  '
  return new Set(Array.from({length:padded.length-2},(_,i)=>padded.slice(i,i+3)))
}
function entitySimilarity(left: Set<string>, right: Set<string>) {
  return Math.round(200 * intersects(left, right) / (left.size + right.size || 1))
}
export function matchEntities(names:string[], threshold:number, directory?:string[]) {
  const prepare = (records: string[]) => records.map(s=>s.trim()).filter(Boolean).map(name=>({name,parts:trigrams(name)}))
  const rows = prepare(names)
  const reference = directory ? prepare(directory) : undefined
  return rows.flatMap((left,i)=>(reference ?? rows.slice(i+1)).map(right=>({
    left:left.name, right:right.name, similarity:entitySimilarity(left.parts, right.parts)
  }))).filter(r=>r.similarity>=threshold).sort((a,b)=>b.similarity-a.similarity)
}
export const table = [
  {item:'Folio',site:'North',quantity:8,price:12},{item:'Ink',site:'South',quantity:15,price:6},
  {item:'Paper',site:'North',quantity:25,price:4},{item:'Binder',site:'West',quantity:10,price:9},
  {item:'Pencil',site:'South',quantity:32,price:2},{item:'Notebook',site:'West',quantity:6,price:14},
]
export function queryTable(site:string,minQuantity:number,order:'quantity'|'value',phrase='') {
  const terms = words(phrase)
  const rows = table.filter(r => {
    const text = words(r.item + ' ' + r.site).join(' ')
    return (site === 'All' || r.site === site) && r.quantity >= minQuantity && terms.every((term) => text.includes(term))
  }).map(r=>({...r,value:r.quantity*r.price}))
    .sort((a,b)=>b[order]-a[order] || a.item.localeCompare(b.item))
  return {rows, total:rows.reduce((n,r)=>n+r.value,0)}
}
