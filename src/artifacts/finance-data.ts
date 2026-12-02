import { detectDelimiter, readDelimited, type Table } from './data.ts'

export type Month = { id: number; label: string; value: string; income: string }
const parseMoney = (text: string) => {
  const input = text.trim()
  if (!input) return 0
  const parentheses = /^\(([^)]+)\)$/.exec(input)
  const normalized = (parentheses?.[1] ?? input).replace(/^\$/, '')
  if (!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(normalized)) throw new Error('Check numeric amounts in the imported rows.')
  const amount = Number(normalized.replaceAll(',', '')) * (parentheses ? -1 : 1)
  if (!Number.isFinite(amount) || Math.abs(amount) > 1e12) throw new Error('An amount is outside the supported range.')
  return amount
}
export function financialMonths(input: string): Month[] {
  const rows: Table = readDelimited(input, detectDelimiter(input))
  if (rows.length < 2 || rows.length > 10001 || rows.some(row => row.length !== rows[0].length)) throw new Error('Include a header and 1 to 10,000 consistent data rows.')
  const fields = rows[0].map(cell => cell.trim().toLowerCase())
  if (new Set(fields).size !== fields.length) throw new Error('Use distinct column names.')
  const field = (...choices: string[]) => fields.findIndex(name => choices.includes(name))
  const period = field('period', 'month'), revenue = field('income ($k)', 'revenue ($k)'), expense = field('expense ($k)', 'expenses ($k)')
  if (period >= 0 && revenue >= 0 && expense >= 0) {
    if (rows.length > 121) throw new Error('Import up to 120 months.')
    return rows.slice(1).map((row, i) => {
      const income = parseMoney(row[revenue]), value = parseMoney(row[expense]), label = row[period].trim()
      if (!label || label.length > 30 || income < 0 || value < 0) throw new Error('Give each period a name and nonnegative income and expense.')
      return { id: i + 1, label, income: String(income), value: String(value) }
    })
  }
  const date = field('date', 'transaction date', 'posted date'), balance = field('amount'), debit = field('debit'), credit = field('credit')
  if (date < 0 || (balance < 0 && (debit < 0 || credit < 0))) throw new Error('Use Date and Amount (or Debit and Credit), or the exported monthly columns.')
  const months = new Map<string, { income: number; value: number }>()
  for (const row of rows.slice(1)) {
    const stamp = row[date].trim()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(stamp) || !Number.isFinite(Date.parse(stamp)) || new Date(stamp).toISOString().slice(0, 10) !== stamp) throw new Error('Use valid YYYY-MM-DD transaction dates.')
    const month = stamp.slice(0, 7), totals = months.get(month) ?? { income: 0, value: 0 }
    if (balance >= 0) {
      const amount = Math.round(parseMoney(row[balance]) * 100)
      totals.income += Math.max(0, amount); totals.value += Math.max(0, -amount)
    } else {
      const debitCents = Math.round(parseMoney(row[debit]) * 100), creditCents = Math.round(parseMoney(row[credit]) * 100)
      if (debitCents < 0 || creditCents < 0) throw new Error('Debit and Credit must be nonnegative.')
      totals.income += creditCents; totals.value += debitCents
    }
    months.set(month, totals)
    if (months.size > 120) throw new Error('Import up to 120 months.')
  }
  return [...months].sort(([a], [b]) => a.localeCompare(b)).map(([label, sums], i) =>
    ({ id: i + 1, label, income: String(sums.income / 100000), value: String(sums.value / 100000) }))
}
