export type FieldValue = string | number | boolean | null
export type Fields = Record<string, FieldValue>
export type Operation = 'input' | 'condition' | 'assign' | 'note' | 'end'
export type Operator = 'equals' | 'above' | 'below' | 'exists'
export type GraphNode = {
  id: string
  name: string
  kind: Operation
  field: string
  operator: Operator
  value: string
  next: string
  otherwise: string
}
export type Workflow = { start: string; nodes: GraphNode[]; input: string }
export type Trace = { node: string; name: string; detail: string }
export type Checkpoint = {
  fields: Fields
  next: string
  trace: Trace[]
  state: 'running' | 'paused' | 'complete' | 'error'
}

export function makeNode(id: string, name: string, kind: Operation, next = ''): GraphNode {
  return { id, name, kind, next, otherwise: '', field: '', operator: 'equals', value: '' }
}

export const starter: Workflow = {
  start: 'request',
  input: JSON.stringify({ copies: 240, format: 'folio' }, null, 2),
  nodes: [
    makeNode('request', 'Receive edition', 'input', 'capacity'),
    { ...makeNode('capacity', 'Check run size', 'condition', 'press'), field: 'copies', operator: 'below', value: '500', otherwise: 'editor' },
    { ...makeNode('press', 'Schedule press', 'assign', 'receipt'), field: 'queue', value: 'print' },
    { ...makeNode('editor', 'Request review', 'assign', 'receipt'), field: 'queue', value: 'editorial' },
    makeNode('receipt', 'Issue receipt', 'end'),
  ],
}

const operators: Operator[] = ['equals', 'above', 'below', 'exists']
export const operations: Operation[] = ['input', 'condition', 'assign', 'note', 'end']
export const operationLabels: Record<Operation, string> = {
  input: 'Input', condition: 'Condition', assign: 'Set field', note: 'Journal', end: 'Output',
}
const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const isField = (x: unknown): x is FieldValue => x === null || ['number', 'string', 'boolean'].includes(typeof x)
export const isFields = (x: unknown): x is Fields => isRecord(x) && Object.values(x).every(isField)

export function isWorkflow(x: unknown): x is Workflow {
  if (!isRecord(x) || typeof x.start !== 'string' || typeof x.input !== 'string' || !Array.isArray(x.nodes)) return false
  const ids = new Set<string>()
  return x.nodes.every((n: unknown) => {
    if (!isRecord(n) || typeof n.id !== 'string' || !n.id || ids.has(n.id) ||
      !['name', 'field', 'value', 'next', 'otherwise'].every(prop => typeof n[prop] === 'string') ||
      !operators.includes(n.operator as Operator) || !operations.includes(n.kind as Operation)) return false
    ids.add(n.id)
    return true
  })
}

export function isCheckpoint(x: unknown, graph: Workflow): x is Checkpoint {
  return isRecord(x) && isFields(x.fields) && typeof x.next === 'string' &&
    ['running', 'paused', 'complete', 'error'].includes(String(x.state)) &&
    (x.state === 'complete' || x.state === 'error' || graph.nodes.some(n => n.id === x.next)) &&
    Array.isArray(x.trace) && x.trace.length <= 257 &&
    x.trace.every(t => isRecord(t) && ['node', 'name', 'detail'].every(k => typeof t[k] === 'string'))
}

export function outgoing(node: GraphNode) {
  if (node.kind === 'end') return []
  return node.kind === 'condition' ? [node.next, node.otherwise] : [node.next]
}

export function validateWorkflow(graph: Workflow): string | null {
  if (!graph.nodes.some(n => n.id === graph.start)) return 'Choose an entry node.'
  for (const node of graph.nodes) {
    const name = node.name || node.id
    if (!node.name.trim()) return 'Give every node a name.'
    if (outgoing(node).some(id => !graph.nodes.some(n => n.id === id))) return name + ' has an unconnected output.'
    if ((node.kind === 'assign' || node.kind === 'condition') && !node.field.trim()) return name + ' needs a field name.'
    if (node.kind === 'condition' && ['above', 'below'].includes(node.operator) && (node.value.trim() === '' || !Number.isFinite(Number(node.value)))) return name + ' needs a numeric comparison value.'
  }
  return null
}

export function startWorkflow(graph: Workflow): Checkpoint {
  const run: Checkpoint = { fields: {}, next: graph.start, trace: [], state: 'running' }
  try {
    const error = validateWorkflow(graph)
    if (error) throw new Error(error)
    const input: unknown = JSON.parse(graph.input)
    if (!isFields(input)) throw new Error('Input must be a JSON object with text, number, boolean or null values.')
    return { ...run, fields: input }
  } catch (e) {
    return { ...run, state: 'error', trace: [{ node: '', name: 'Validation', detail: e instanceof SyntaxError ? 'Enter valid JSON input.' : (e as Error).message }] }
  }
}

function literal(text: string): FieldValue {
  try {
    const value: unknown = JSON.parse(text)
    if (isField(value)) return value
  } catch { /* Plain text is a string literal. */ }
  return text
}

export function advanceWorkflow(graph: Workflow, run: Checkpoint): Checkpoint {
  if (run.state !== 'running') return run
  const node = graph.nodes.find(n => n.id === run.next)
  if (!node || run.trace.length >= 256) {
    const detail = node ? 'Stopped after 256 steps. Inspect the cycle before starting again.' : 'The destination no longer exists.'
    return { ...run, state: 'error', trace: [...run.trace, { node: run.next, name: 'Execution stopped', detail }] }
  }
  let fields = run.fields
  let next = node.next
  let detail = ''
  const field = node.field.trim()
  const value = literal(node.value)
  switch (node.kind) {
    case 'input':
      detail = 'Received ' + Object.keys(fields).length + ' input fields.'
      break
    case 'condition': {
      const present = Object.hasOwn(fields, field)
      const actual = present ? fields[field] : undefined
      const matches = node.operator === 'exists' ? present
        : node.operator === 'equals' ? present && actual === value
        : typeof actual === 'number' && (node.operator === 'above' ? actual > Number(node.value) : actual < Number(node.value))
      next = matches ? node.next : node.otherwise
      detail = field + ' = ' + (present ? JSON.stringify(actual) : '(missing)') + ' → ' + (matches ? 'Yes' : 'No')
      break
    }
    case 'assign':
      fields = { ...fields, [field]: value }
      detail = field + ' ← ' + JSON.stringify(value)
      break
    case 'note':
      detail = node.value || node.name
      break
    case 'end':
      detail = 'Returned ' + Object.keys(fields).length + ' output fields.'
      break
  }
  return { fields, next, state: node.kind === 'end' ? 'complete' : 'running', trace: [...run.trace, { node: node.id, name: node.name, detail }] }
}

export function loadGraphSession(key: string): { graph: Workflow; run: Checkpoint | null } {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null')
    if (saved && isWorkflow(saved.graph)) {
      const run = isCheckpoint(saved.run, saved.graph) ? saved.run : null
      return { graph: saved.graph, run: run?.state === 'running' ? { ...run, state: 'paused' } : run }
    }
  } catch { /* Storage may be unavailable. */ }
  return { graph: starter, run: null }
}
