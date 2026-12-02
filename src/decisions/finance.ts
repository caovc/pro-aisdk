import { normalizeHeader, readSheet } from '../imports/import-data.ts'
import { matchEntities } from './rules.ts'

export const sampleStatement = [
  'date,vendor,amount,memo',
  '2026-11-02,LANTERN PAPER 001,48.50,Print supplies',
  '2026-11-03,Bridgehouse Rail,19.60,Train fare',
  '2026-11-04,HARBOUR KITCHEN,24.30,Lunch',
  '2026-11-04,Lantern Paper Co,12.40,Stationery',
  '2026-11-06,RIVERLIGHT HOSTING,39.00,Monthly subscription',
  '2026-11-07,Bridgehouse Rail Ticket,21.10,Return trip',
  '2026-11-08,LANTERN PAPER 001,-5.00,Partial refund',
].join('\n')

export const sampleRegister = [
  'date,vendor,amount,memo',
  '2026-11-03,Lantern Paper,184.50,Please reply with a purchase order for invoice 221.',
  '2026-11-05,Bridgehouse Rail,41.20,Paid rail ticket receipt for the coastal survey.',
  '2026-11-06,East Arcade Rooms,145.00,Please countersign the room booking agreement.',
  '2026-11-06,Riverlight Hosting,39.00,Payment received for monthly hosting.',
  '2026-11-07,Hillside Air,219.75,Flight itinerary and boarding pass for the site visit.',
  '2026-11-08,Open Desk Bulletin,0.00,Weekly newsletter with the studio reading list.',
  '2026-11-09,Beacon Typesetting,68.25,Please confirm the revised cover proof before noon.',
].join('\n')

export const merchants = [
  {name:'Lantern Paper',aliases:['Lantern Paper 001','Lantern Paper Co']},
  {name:'Bridgehouse Rail',aliases:['Bridgehouse Rail Ticket']},
  {name:'Harbour Kitchen',aliases:[]},
  {name:'Riverlight Hosting',aliases:[]},
]

export interface LedgerRow { id: number; date: string; vendor: string; cents: number; memo: string }

export function financeRows(csv: string): LedgerRow[] {
  const sheet = readSheet(csv, 'csv')
  const names = sheet.headers.map(normalizeHeader)
  const [dateCol,vendorCol,amountCol,memoCol] = ['date','vendor','amount','memo'].map(name => names.indexOf(name))
  if ([dateCol,vendorCol,amountCol,memoCol].some(index => index < 0)) throw new Error('Include the columns date, vendor, amount and memo.')
  if (!sheet.rows.length) throw new Error('Include at least one data row.')
  return sheet.rows.map(({row,cells}) => {
    const date = cells[dateCol]?.trim(), vendor = cells[vendorCol]?.trim(), raw = cells[amountCol]?.trim(), memo = cells[memoCol]?.trim()
    const when = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date + 'T00:00:00Z') : null
    if (!when || !Number.isFinite(when.getTime()) || when.toISOString().slice(0,10) !== date) throw new Error('Row ' + row + ': enter a valid date as YYYY-MM-DD.')
    if (!vendor) throw new Error('Row ' + row + ': vendor is required.')
    if (!/^-?\d{1,9}(?:\.\d{1,2})?$/.test(raw)) throw new Error('Row ' + row + ': enter an amount with up to two decimal places.')
    const [whole,decimal = ''] = raw.replace('-','').split('.')
    const cents = (Number(whole)*100 + Number(decimal.padEnd(2,'0'))) * (raw.startsWith('-') ? -1 : 1)
    return {id:row,date,vendor,cents,memo: memo || ''}
  })
}

const simplify = (value:string) => value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
export function suggestMerchant(vendor:string, directory = merchants) {
  const normalized = simplify(vendor)
  const exact = directory.filter(m => [m.name,...m.aliases].some(alias => simplify(alias) === normalized))
  if (exact.length) return exact.length === 1 ? exact[0].name : null
  const ranking = directory.map(m => ({
    name:m.name, score: matchEntities([vendor],0,[m.name,...m.aliases])[0]?.similarity ?? 0,
  })).sort((a,b) => b.score-a.score)
  return ranking[0]?.score >= 70 && ranking[0].score - (ranking[1]?.score ?? 0) >= 8 ? ranking[0].name : null
}

export function merchantTotals(rows:LedgerRow[], assignments:Record<number,string>) {
  const totals = new Map<string,{name:string; cents:number; count:number}>()
  for (const row of rows) {
    const name = assignments[row.id]
    if (!name) continue
    const old = totals.get(name)
    totals.set(name,{name,cents:(old?.cents ?? 0)+row.cents,count:(old?.count ?? 0)+1})
  }
  return [...totals.values()].sort((a,b) => b.cents-a.cents || a.name.localeCompare(b.name))
}

export const queryIntents = [
  {label:'Needs a reply', query:/(?:needs? (?:a |your )?)?(?:reply|response)|respond/, matches:/please (?:reply|confirm)|need(?:s)? (?:a|your) reply/},
  {label:'Already paid', query:/(?:already )?paid|receipt|settled/, matches:/\bpaid\b|receipt|payment received/},
  {label:'Travel', query:/travel|flight|ticket/, matches:/flight|boarding pass|rail ticket|train/},
  {label:'Awaiting signature', query:/(?:awaiting |waiting (?:for |on )?(?:a )?)?sign(?:ature|ing)?|contract/, matches:/counter.?sign|signature|signed agreement/},
  {label:'Newsletter', query:/newsletter|bulletin|digest/, matches:/newsletter|weekly bulletin|digest/},
] as const

export function queryRegister(rows:LedgerRow[], input:string, sort:'amount'|'newest', mode:'filter'|'sort') {
  let phrase = input.trim().toLowerCase()
  const price = /(under|below|over|above|at least|at most)\s*\$?([0-9]+(?:\.[0-9]{1,2})?)/.exec(phrase)
  if (price) phrase = phrase.replace(price[0],'')
  const intents = queryIntents.filter(item => item.query.test(phrase))
  for (const intent of intents) phrase = phrase.replace(intent.query,'')
  const terms = simplify(phrase).split(' ').filter(word => word && !['find','show','me','rows','with','the','and','a','an','from','all','transactions','items'].includes(word))
  const limited = price ? Math.round(Number(price[2])*100) : null
  const matches = rows.filter(row => {
    const text = simplify(row.vendor + ' ' + row.memo)
    const hits = intents.every(intent => intent.matches.test(text)) && terms.every(term => text.includes(term))
    if (!hits || limited === null || !price) return hits
    if (price[1] === 'at least') return row.cents >= limited
    if (price[1] === 'at most') return row.cents <= limited
    return ['under','below'].includes(price[1]) ? row.cents < limited : row.cents > limited
  })
  const ids = new Set(matches.map(row => row.id))
  const ordered = [...rows].sort((a,b) => {
    if (mode === 'sort' && ids.has(a.id) !== ids.has(b.id)) return ids.has(a.id) ? -1 : 1
    return (sort === 'amount' ? b.cents-a.cents : b.date.localeCompare(a.date)) || a.id-b.id
  })
  return {matches,ordered,ids,total:matches.reduce((n,row) => n+row.cents,0),meaning:intents.map(intent => intent.label).join(' + ')}
}

export const dollars = (cents:number) => (cents/100).toLocaleString('en-US',{style:'currency',currency:'USD'})
