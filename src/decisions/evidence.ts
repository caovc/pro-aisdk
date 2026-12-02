import { readSheet } from '../imports/import-data.ts'

export const factSheet = [
  'id,question,answer',
  'R1,When does the studio open?,The studio opens at noon.',
  'R2,When do reservations close?,Reservations close at 4:30 PM.',
  'R3,Who signs the equipment handoff?,The site lead signs the equipment handoff.',
].join('\n')

export interface Fact { id:string; question:string; answer:string }
export function evidenceBook(source:string): Fact[] {
  const {headers,rows} = readSheet(source,'csv')
  const columns = ['id','question','answer'].map(key => headers.findIndex(value => value.toLowerCase() === key))
  if (columns.includes(-1)) throw new Error('Include id, question and answer columns.')
  const ids = new Set<string>()
  return rows.map(row => {
    const [id,question,answer] = columns.map(index => row.cells[index]?.trim())
    if (!id || !question || !answer || ids.has(id)) throw new Error('Row ' + row.row + ': supply a unique ID, question and answer.')
    ids.add(id)
    return {id,question,answer}
  })
}

const ignored = new Set(['a','an','the','and','or','for','what','when','where','who','why','which','do','does','did','is','are','can','i','me','to','please','tell','find','about','of','at','in','on','it','then'])
function tokens(text:string) {
  return [...new Set((text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').match(/[a-z0-9]+/g) ?? []).filter(term => !ignored.has(term)).map(term => term.length > 4 ? term.replace(/s$/,'') : term))]
}
const literal = (text:string) => text.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ').replace(/[.!?]$/,'')
function coverage(question:string,fact:Fact) {
  const requested = tokens(question)
  const words = new Set(tokens(fact.question + ' ' + fact.answer))
  return requested.length ? requested.filter(term => words.has(term)).length / requested.length : 0
}
export function relevantFacts(question:string, facts:Fact[]) {
  return facts.map(fact => ({fact,coverage:coverage(question,fact)})).sort((a,b) => b.coverage-a.coverage)
}
export function assessClaim(question:string,answer:string,ids:string[],facts:Fact[]) {
  const eligible = relevantFacts(question,facts.filter(fact => ids.includes(fact.id) && literal(fact.answer) === literal(answer)))
  return eligible.find(item => item.coverage >= .75)?.fact
}

export function searchEvidence(task:string, facts:Fact[], budget:number, threshold:number) {
  const questions = task.split(/[?;\n]+/).map(q => q.trim()).filter(Boolean)
  const ranked = facts.map(fact => ({fact,score:Math.max(0,...questions.map(q => coverage(q,fact)))}))
    .filter(item => item.score > 0).sort((a,b) => b.score-a.score)
  const steps: {fact:Fact; covered:number; score:number}[] = []
  const answers = new Map<number,Fact>()
  for (const {fact} of ranked.slice(0,Math.max(0,budget))) {
    questions.forEach((question,index) => {
      if (!answers.has(index) && coverage(question,fact) >= .75) answers.set(index,fact)
    })
    const score = Math.round(100*answers.size/questions.length)
    steps.push({fact,covered:answers.size,score})
    if (score >= threshold) break
  }
  const score = steps.at(-1)?.score ?? 0
  const reason = answers.size && score >= threshold ? 'Coverage reached' : steps.length >= budget && ranked.length > steps.length ? 'Lookup budget reached' : 'Evidence exhausted'
  return {steps,score,reason,total:questions.length,answers:[...answers].sort((a,b) => a[0]-b[0]).map(([index,fact]) => ({question:questions[index],fact}))}
}
