export const defaultSchema = 'location: text\npriority: low | medium | high\nsummary: text'
export const intakeSample = 'location: North Dock\npriority: medium\nsummary: Review recorder setup before the next visit.'
export type FieldValue = string | number | boolean
export interface SchemaField { name: string; type: 'text' | 'number' | 'boolean' | 'choice'; values: string[] }

export function readSchema(source: string) {
  const fields: SchemaField[] = []
  const errors: string[] = []
  for (const line of source.split('\n').filter(line => line.trim())) {
    const index = line.indexOf(':')
    const name = line.slice(0, index).trim().toLowerCase()
    const spec = line.slice(index + 1).trim()
    if (index < 1 || !/^[a-z][a-z0-9_ -]{0,39}$/.test(name) || fields.some(field => field.name === name)) {
      errors.push('Give each field a unique name followed by a colon.')
      continue
    }
    const values = spec.split('|').map(option => option.trim())
    if (spec === 'text' || spec === 'number' || spec === 'boolean') fields.push({name, type: spec, values: []})
    else if (values.length >= 2 && values.every(Boolean) && new Set(values).size === values.length) fields.push({name, type: 'choice', values})
    else errors.push('Choose text, number, boolean or a list of choices for ' + name + '.')
  }
  if (!fields.length && !errors.length) errors.push('Define at least one field.')
  return { fields, errors }
}

export function extractRecords(input: string, fields: SchemaField[]) {
  const errors: string[] = []
  const records: Record<string, FieldValue>[] = []
  if (!input.trim()) return { errors: ['Enter at least one record.'], records }
  input.trim().split(/\r?\n\s*\r?\n/).forEach((block, index) => {
    const raw = new Map<string,string>()
    const prefix = 'Record ' + (index + 1) + ': '
    for (const line of block.split('\n')) {
      const split = line.indexOf(':')
      const name = line.slice(0, split).trim().toLowerCase()
      if (split < 1 || !fields.some(field => field.name === name)) { errors.push(prefix + 'unknown field in “' + line + '”.'); continue }
      if (raw.has(name)) errors.push(prefix + 'duplicate field ' + name + '.')
      raw.set(name, line.slice(split + 1).trim())
    }
    const record: Record<string,FieldValue> = Object.create(null)
    for (const field of fields) {
      const value = raw.get(field.name)
      if (!value) errors.push(prefix + field.name + ' is required.')
      else if (field.type === 'choice' && !field.values.includes(value)) errors.push(prefix + field.name + ' accepts ' + field.values.join(', ') + '.')
      else if (field.type === 'boolean' && value !== 'true' && value !== 'false') errors.push(prefix + field.name + ' accepts true or false.')
      else if (field.type === 'number' && !Number.isFinite(Number(value))) errors.push(prefix + field.name + ' must be a finite number.')
      else record[field.name] = field.type === 'boolean' ? value === 'true' : field.type === 'number' ? Number(value) : value
    }
    records.push(record)
  })
  return {errors, records: errors.length ? [] : records}
}
