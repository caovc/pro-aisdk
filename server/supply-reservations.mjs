import { stock } from '../src/templates/supply-data.ts'

const reject = (status,message) => Object.assign(new Error(message),{status})
export function initSupplies(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS supply_inventory (
    sku TEXT PRIMARY KEY, available INTEGER NOT NULL CHECK (available >= 0)
  );
  CREATE TABLE IF NOT EXISTS supply_reservations (
    account TEXT NOT NULL REFERENCES accounts(name), id TEXT NOT NULL, selection TEXT NOT NULL,
    receipt TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(account,id)
  );`)
  const seed = db.prepare('INSERT OR IGNORE INTO supply_inventory VALUES (?,?)')
  for (const product of stock) seed.run(product.id,product.copies)
}
export function supplyStatus(db, account) {
  const left = db.prepare('SELECT sku,available FROM supply_inventory').all()
  const reservations = account ? db.prepare('SELECT receipt FROM supply_reservations WHERE account=? ORDER BY created DESC, rowid DESC LIMIT 20')
    .all(account).map(row => JSON.parse(row.receipt)) : []
  return {account:account || null,inventory:Object.fromEntries(left.map(row=>[row.sku,row.available])),reservations}
}
export function changeReservation(db, account, body, cancel) {
  if (!account) throw reject(401,'Sign in to a server account in Team Chat to reserve stock.')
  if (body.name !== account) throw reject(409,'The signed-in account changed. Refresh stock.')
  if (typeof body.id !== 'string' || !/^[a-z0-9-]{36}$/.test(body.id)) throw reject(400,'Invalid reservation number.')
  let items
  if (!cancel) {
    if (!body.items || typeof body.items !== 'object' || Array.isArray(body.items) || !Object.keys(body.items).length ||
      Object.entries(body.items).some(([id,n])=>!stock.some(p=>p.id === id) || !Number.isInteger(n) || n<1 || n>50)) throw reject(400,'Select 1–50 units of each listed product.')
    items = stock.filter(p=>body.items[p.id]).map(p=>({id:p.id,name:p.name,unitPrice:p.price,quantity:body.items[p.id]}))
  }
  db.exec('BEGIN IMMEDIATE')
  try {
    const previous = db.prepare('SELECT selection, receipt FROM supply_reservations WHERE account=? AND id=?').get(account,body.id)
    if (cancel) {
      if (!previous) throw reject(404,'No reservation with that number belongs to this account.')
      const receipt = JSON.parse(previous.receipt)
      if (receipt.status === 'Reserved') {
        for (const line of receipt.items) db.prepare('UPDATE supply_inventory SET available=available+? WHERE sku=?').run(line.quantity,line.id)
        receipt.status = 'Released'
        db.prepare('UPDATE supply_reservations SET receipt=? WHERE account=? AND id=?').run(JSON.stringify(receipt),account,body.id)
      }
    } else {
      const selection = JSON.stringify(items)
      if (previous && previous.selection !== selection) throw reject(409,'That reservation already contains other items.')
      if (!previous) {
        for (const line of items) {
          const update = db.prepare('UPDATE supply_inventory SET available=available-? WHERE sku=? AND available>=?')
            .run(line.quantity,line.id,line.quantity)
          if (!update.changes) throw reject(409,'There is insufficient stock of ' + line.name + '. Refresh stock and adjust the bag.')
        }
        const created = Date.now()
        const receipt = {id:body.id,created,status:'Reserved',items,total:items.reduce((n,line)=>n+line.quantity*line.unitPrice,0)}
        db.prepare('INSERT INTO supply_reservations VALUES (?,?,?,?,?)').run(account,body.id,selection,JSON.stringify(receipt),created)
      }
    }
    const result = supplyStatus(db,account)
    db.exec('COMMIT')
    return result
  } catch(error) { db.exec('ROLLBACK'); throw error }
}
