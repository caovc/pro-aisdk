import type { Experimental_EvaluationQuestion } from 'jev-evaluation-sdk'

export type QuestionKind = 'boolean' | 'score' | 'choice'
export interface Level { key: string; description: string; points: number }
export interface Criterion { id: string; prompt: string; kind: QuestionKind; threshold: number; levels: Level[] }
export interface Assessment { answer: string; reason: string }

export function newLevels(kind: QuestionKind): Level[] {
  if (kind === 'boolean') return [
    {key:'false', description:'The response contradicts the field notes.', points:0},
    {key:'true', description:'The response is supported by the field notes.', points:100},
  ]
  if (kind === 'choice') return [
    {key:'missing', description:'The answer leaves out the next step.', points:0},
    {key:'actionable', description:'The answer gives a usable next step.', points:100},
  ]
  return [
    {key:'0', description:'The requested information is missing.', points:0},
    {key:'1', description:'Some requested details are present.', points:50},
    {key:'2', description:'All requested details are present.', points:100},
  ]
}
export function initialCriteria(): Criterion[] {
  return [
    {id:'grounding',prompt:'Is the response grounded in the field notes?',kind:'boolean',threshold:75,levels:newLevels('boolean')},
    {id:'coverage',prompt:'How much of the request did the answer cover?',kind:'score',threshold:75,levels:newLevels('score')},
  ]
}
function isPoints(value: unknown) { return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100 }
export function parseCriteria(value: unknown): Criterion[] {
  if (!Array.isArray(value) || !value.length || value.length > 30) throw new Error('Provide 1–30 criteria.')
  const identifiers = new Set<string>()
  for (const row of value) {
    if (!row || typeof row !== 'object' || typeof row.id !== 'string' || !/^[a-z][a-z0-9_]{0,40}$/i.test(row.id) || Object.hasOwn(Object.prototype,row.id) || identifiers.has(row.id)) throw new Error('Use a unique criterion ID starting with a letter.')
    identifiers.add(row.id)
    if (typeof row.prompt !== 'string' || !row.prompt.trim() || !['boolean','score','choice'].includes(row.kind) || !isPoints(row.threshold)) throw new Error('Each criterion needs a question, an answer type and a pass mark from 0 to 100.')
    if (!Array.isArray(row.levels) || row.levels.length < 2 || row.levels.length > 20 || (row.kind === 'boolean' && row.levels.length !== 2)) throw new Error('Provide 2–20 answer levels. Yes/no questions have two.')
    const keys = new Set<string>()
    for (const [index,level] of row.levels.entries()) {
      if (!level || typeof level.key !== 'string' || !level.key.trim() || keys.has(level.key) || typeof level.description !== 'string' || !level.description.trim() || !isPoints(level.points)) throw new Error('Each level needs a unique key, a description and a score from 0 to 100.')
      if ((row.kind === 'boolean' && level.key !== String(Boolean(index))) || (row.kind === 'score' && level.key !== String(index))) throw new Error('Answer keys must match the ordered levels.')
      if (index && level.points < row.levels[index - 1].points) throw new Error('Order levels from the lowest score to the highest.')
      keys.add(level.key)
    }
  }
  return value
}
export function exportRubric(value: Criterion[]) {
  const questions: Record<string, Experimental_EvaluationQuestion> = {}
  const scales: Record<string, {passMark: number; points: Record<string,number>}> = {}
  for (const criterion of parseCriteria(value)) {
    const {id,kind,prompt,levels,threshold} = criterion
    const descriptions = Object.fromEntries(levels.map(level => [level.key,level.description]))
    if (kind === 'boolean') questions[id] = {type:'boolean',instructions:prompt,criteria:descriptions}
    if (kind === 'choice') questions[id] = {type:'choice',instructions:prompt,criteria:descriptions}
    if (kind === 'score') questions[id] = {type:'score',instructions:prompt,criteria:levels.map(level => level.description)}
    scales[id] = {passMark:threshold,points:Object.fromEntries(levels.map(level => [level.key,level.points]))}
  }
  return {questions,scales}
}
