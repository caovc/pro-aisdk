import {limits, monthAfter, sampleStart} from '../subscriptions/plans.ts'
import type {Cadence} from '../subscriptions/plans.ts'

export type Scenario = 'Add seats' | 'Start trial' | 'Flat rate'
export const scenarios: Scenario[] = ['Add seats', 'Start trial', 'Flat rate']
export const taxRate = .075
export function checkout(scenario: Scenario, cadence: Cadence, seats: number, promo: boolean) {
  const units = scenario === 'Flat rate' ? 1 : Math.min(50, Math.max(1, Math.trunc(seats)))
  const unitPrice = limits.Studio[cadence]
  const subtotal = units * unitPrice
  const discount = promo ? Math.round(subtotal * .15) : 0
  const credit = scenario === 'Add seats' ? Math.min(900, subtotal - discount) : 0
  const tax = Math.round((subtotal - discount - credit) * taxRate)
  const due = scenario === 'Start trial' ? 0 : subtotal - discount - credit + tax
  const recurring = subtotal + Math.round(subtotal * taxRate)
  return {units, unitPrice, subtotal, discount, credit, tax, due, recurring,
    renewal: scenario === 'Start trial' ? sampleStart + 14 * 86400000 : monthAfter(sampleStart, cadence === 'monthly' ? 1 : 12)}
}

export const allowance = limits.Studio.tokens
export const extra = 20000
export function meter(total: number, limit = allowance) {
  const base = Math.min(total, limit)
  const credits = Math.max(0, total - limit)
  const percent = Math.round(base / limit * 100)
  const status = total >= limit + extra ? 'Credits exhausted' : total >= limit ? 'On credits' : base / limit >= .8 ? 'Near limit' : 'On track'
  return {status, base, credits, percent, remaining: Math.max(0, (total >= limit ? limit + extra : limit) - total)}
}
export const figures = [
  {month: 'November', number:'FW-2611', groups:[3450,1610,820], credit:500},
  {month: 'October', number:'FW-2610', groups:[2890,1550,620], credit:450},
  {month: 'September', number:'FW-2609', groups:[2550,1680,520], credit:450},
  {month: 'August', number:'FW-2608', groups:[2750,1250,490], credit:500},
]
export type Invoice = typeof figures[number]
export const invoiceLabels = ['Writing assistant','Research jobs','Document indexing']
export const invoiceTotal = (invoice: Invoice) => invoice.groups.reduce((sum, c) => sum + c, 0) - invoice.credit
