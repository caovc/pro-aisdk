import { detectDelimiter, parseTable, readDelimited, readStructuredTable, type Format } from '../artifacts/data.ts'

export interface Sheet {
  headers: string[]
  rows: SheetRow[]
}

export interface SheetRow {
  row: number
  cells: string[]
}

export const maxImportBytes = 1_000_000
const maxRows = 500
const maxColumns = 32

export function normalizeHeader(header: string) {
  return header.normalize('NFKC').trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
}

export function readSheet(text: string, format: Format): Sheet {
  if (text.length > maxImportBytes || new TextEncoder().encode(text).length > maxImportBytes) {
    throw new Error('Keep the input below 1 MB.')
  }

  const cleaned = text.replace(/^\uFEFF/, '')
  const table = format === 'json' ? readStructuredTable(cleaned) : format === 'csv' && detectDelimiter(cleaned) === ';' ? readDelimited(cleaned, ';') : parseTable(cleaned, format)
  if (!table.length || !table[0].length || table.some(row => row.length !== table[0].length)) throw new Error('Use the same number of cells in every row.')
  const [header, ...body] = table
  const headers = header.map((value) => value.trim())
  const normalized = headers.map(normalizeHeader)

  if (headers.length > maxColumns || body.length > maxRows) {
    throw new Error(`Use up to ${maxColumns} columns and ${maxRows} rows.`)
  }
  if (normalized.some((value) => !value)) throw new Error('Give each column a name.')
  if (new Set(normalized).size !== normalized.length) throw new Error('Column names must be unique.')
  if (!body.length) throw new Error('Add at least one data row under the column names.')

  return { headers, rows: body.map((cells, index) => ({ row: index + 1, cells })) }
}

export const contactFields = [
  { id: 'name', label: 'Name', required: true, aliases: ['name', 'full name', 'contact person', 'contact'] },
  { id: 'email', label: 'Email', required: true, aliases: ['email', 'email address', 'work email', 'mail'] },
  { id: 'team', label: 'Team', required: false, aliases: ['team', 'department', 'group'] },
  { id: 'note', label: 'Request', required: false, aliases: ['request', 'note', 'notes', 'description'] },
] as const

export type ContactField = typeof contactFields[number]['id']
export type Mapping = Record<ContactField, string>

export const emptyMapping: Mapping = { name: '', email: '', team: '', note: '' }

export function suggestMapping(headers: readonly string[], rows: readonly SheetRow[] = []): Mapping {
  const mapping = { ...emptyMapping }

  for (const field of contactFields) {
    const aliases = field.aliases.map(normalizeHeader)
    const matches = headers.filter((header) => aliases.includes(normalizeHeader(header)))
    if (matches.length === 1) mapping[field.id] = matches[0]
  }

  if (!mapping.email && rows.length) {
    const unassigned = headers.map((header, i) => ({ header, values: rows.slice(0, 40).map(row => row.cells[i]?.trim()).filter(Boolean) }))
      .filter(({ header, values }) => !Object.values(mapping).includes(header) && values.length >= 2 && values.filter(value => emailDomain(value)).length / values.length >= .8)
    if (unassigned.length === 1) mapping.email = unassigned[0].header
  }
  return mapping
}

export function checkMapping(mapping: Mapping, headers: readonly string[]) {
  const selections = Object.values(mapping).filter(Boolean)
  const missing = contactFields.filter((field) => field.required && !mapping[field.id])
  if (missing.length) return `Map required fields: ${missing.map((field) => field.label).join(', ')}.`
  if (selections.some((header) => !headers.includes(header))) return 'The source no longer contains a mapped column.'
  if (new Set(selections).size !== selections.length) return 'Map each source column at most once.'
  return ''
}

export type ContactRow = Record<ContactField, string> & { row: number; included: boolean }

export function mapContacts(sheet: Sheet, mapping: Mapping): ContactRow[] {
  const index = new Map(sheet.headers.map((header, i) => [header, i]))
  const error = checkMapping(mapping, sheet.headers)
  if (error) throw new Error(error)

  return sheet.rows.map(({ row, cells }) => {
    const value = (field: ContactField) => cells[index.get(mapping[field]) ?? -1]?.trim() ?? ''
    return { row, included: true, name: value('name'), email: value('email'), team: value('team'), note: value('note') }
  })
}

export function emailDomain(input: string) {
  const email = input.trim()
  const format = /^[^\s@]+@([\p{L}\d-]+(?:\.[\p{L}\d-]+)+)$/u
  const domain = format.exec(email)?.[1]
  if (!domain || domain.split('.').some((part) => part.startsWith('-') || part.endsWith('-'))) return ''
  return domain.toLowerCase()
}

export interface ReviewedRow {
  contact: ContactRow
  issues: string[]
}

export function reviewContacts(contacts: readonly ContactRow[]): ReviewedRow[] {
  const firstByEmail = new Map<string, number>()

  return contacts.map((contact) => {
    const issues: string[] = []
    if (!contact.included) return { contact, issues }
    if (!contact.name.trim()) issues.push('Name is required.')
    if (!emailDomain(contact.email)) issues.push('Enter a valid email address.')

    if (issues.length === 0) {
      const key = contact.email.trim().toLowerCase()
      const firstRow = firstByEmail.get(key)
      if (firstRow === undefined) firstByEmail.set(key, contact.row)
      else issues.push(`Duplicates row ${firstRow}.`)
    }

    return { contact, issues }
  })
}

export function acceptContacts(contacts: readonly ContactRow[]) {
  const included = reviewContacts(contacts).filter(({ contact }) => contact.included)
  if (included.some(({ issues }) => issues.length)) throw new Error('Fix or exclude rows with errors.')
  return included.map(({ contact }) => ({
    name: contact.name.trim(),
    email: contact.email.trim(),
    team: contact.team.trim(),
    note: contact.note.trim(),
  }))
}

export type DuplicatePolicy = 'first' | 'last' | 'merge'
export function resolveDuplicates(rows: readonly ContactRow[], policy: DuplicatePolicy): ContactRow[] {
  const output = rows.map(row => ({ ...row }))
  const byEmail = new Map<string, ContactRow>()
  for (const row of output) {
    if (!row.included || !emailDomain(row.email)) continue
    const key = row.email.trim().toLowerCase()
    const first = byEmail.get(key)
    if (!first) { byEmail.set(key, row); continue }
    if (policy === 'last') { first.included = false; byEmail.set(key, row); continue }
    if (policy === 'merge') {
      first.name = first.name.trim() || row.name
      first.team = first.team.trim() || row.team
      const notes = new Set([first.note.trim(), row.note.trim()].filter(Boolean))
      first.note = [...notes].join(' · ')
    }
    row.included = false
  }
  return output
}

export const operations = {
  clean: { label: 'Normalize spacing', sample: 'Clean up extra spaces in the text' },
  domain: { label: 'Extract email domain', sample: 'Extract the domain from each email address' },
  classify: { label: 'Categorize request', sample: 'Classify this request by support topic' },
  excerpt: { label: 'Shorten to 60 characters', sample: 'Summarize this text as a short excerpt' },
} as const

export type Operation = keyof typeof operations

const promptRules: Record<Operation, RegExp> = {
  clean: /\b(clean|normalize|whitespace|trim|spacing)\b/i,
  domain: /\bdomains?\b/i,
  classify: /\b(classif(?:y|ication)|categor(?:y|ize|ies)|triage|topic)\b/i,
  excerpt: /\b(shorten|summarize|summary|excerpt|abbreviate|truncate)\b/i,
}

export function promptOperation(prompt: string): Operation {
  const matches = (Object.keys(promptRules) as Operation[]).filter((id) => promptRules[id].test(prompt))
  if (!matches.length) throw new Error('Name one supported operation: clean spacing, extract email domain, classify by topic, or shorten text.')
  if (matches.length > 1) throw new Error('Use one operation per column.')
  return matches[0]
}

export type CellResult = { value: string; evidence: string; status: 'generated' | 'error' | 'edited' }

const categories = [
  { label: 'Billing', pattern: /\b(invoice|payment|refund|billing|receipt)\b/i },
  { label: 'Access', pattern: /\b(log[ -]?in|password|locked|access|account)\b/i },
  { label: 'Delivery', pattern: /\b(deliver(?:y|ed)?|ship(?:ped|ping)?|track(?:ing)?|address)\b/i },
] as const

export function transformCell(input: string, operation: Operation): CellResult {
  const cleaned = input.trim().replace(/\s+/g, ' ')
  if (!cleaned) return { value: '', evidence: 'Source cell is blank.', status: 'error' }

  switch (operation) {
    case 'clean':
      return { value: cleaned, evidence: 'Collapsed repeated whitespace and trimmed the ends.', status: 'generated' }
    case 'domain': {
      const domain = emailDomain(input)
      return domain
        ? { value: domain, evidence: 'Read the text after @ in a valid email address.', status: 'generated' }
        : { value: '', evidence: 'Source is not a valid email address.', status: 'error' }
    }
    case 'excerpt': {
      const characters = Array.from(cleaned)
      const value = characters.length > 60 ? characters.slice(0, 59).join('') + '…' : cleaned
      return { value, evidence: 'Kept at most 60 Unicode characters after normalizing whitespace.', status: 'generated' }
    }
    case 'classify': {
      const hits = categories.flatMap(({ label, pattern }) => {
        const match = pattern.exec(cleaned)
        return match ? [{ label, word: match[0] }] : []
      })
      if (hits.length === 1) {
        return { value: hits[0].label, evidence: `Matched the keyword “${hits[0].word}”.`, status: 'generated' }
      }
      return {
        value: 'Review',
        evidence: hits.length ? `Matched multiple topics: ${hits.map((hit) => hit.label).join(', ')}.` : 'No supported topic keyword was found.',
        status: 'generated',
      }
    }
  }
}

export const sampleText = `Contact Person,Work Email,Group,Description
Jun Park,jun@example.org,Studio,Please send the invoice for the spring workshop.
Noor Ali,noor@example.org,Community,My account was locked after login.
Rae Silva,rae@invalid,Logistics,Where is the delivery tracking information?
Noor A,NOOR@example.org,Community,Confirm the access window.
Toni Wells,toni@example.net,Studio,Move the workshop to next Wednesday.`

export const sampleSheet = readSheet(sampleText, 'csv')
