import { useState } from 'react'
import { Template, downloadText } from './common'

const stock = [
  {
    id: 'folio',
    name: 'Pocket folio',
    price: 12,
    use: 'writing',
    material: 'Kraft cover · 48 sheets',
    description: 'A palm-size writing pad that closes with a narrow elastic band.',
  },
  {
    id: 'pencil',
    name: 'Graphite pencil set',
    price: 8,
    use: 'drawing',
    material: 'Four grades · natural wood',
    description: 'Four sharpened pencils for quick outlines, soft shading and dark accents.',
  },
  {
    id: 'atlas',
    name: 'Blank field atlas',
    price: 18,
    use: 'drawing',
    material: 'Canvas binding · 64 sheets',
    description: 'A clothbound sketchbook with unruled paper and a ribbon to mark the next field visit.',
  },
  {
    id: 'journal',
    name: 'Grid journal',
    price: 14,
    use: 'writing',
    material: '5 mm grid · 96 pages',
    description: 'A lay-flat notebook for measurements, route plans and daily studio notes.',
  },
]
type Product = (typeof stock)[number]
function ProductImage({ product }: { product: Product }) {
  return (
    <span
      role="img"
      aria-label={product.name + ' product image'}
      className={'lab-photo lab-photo-' + product.id}
    />
  )
}
type Message = { speaker: 'You' | 'Catalog assistant'; text: string }
function matching(usage: string, max: number | null) {
  return stock.filter((p) => (usage === 'all' || p.use === usage) && (max === null || p.price <= max))
}
export function SupplyShop() {
  const [usage, setUsage] = useState('all'),
    [max, setMax] = useState<number | null>(null)
  const [question, setQuestion] = useState(''),
    [messages, setMessages] = useState<Message[]>([
      { speaker: 'You', text: 'What would you bring for a day of sketching and taking notes?' },
      {
        speaker: 'Catalog assistant',
        text: 'The graphite set covers quick sketches. For notes, the pocket folio is small enough to carry on a walk. The shelf has all four supplies with current prices.',
      },
    ])
  const [detail, setDetail] = useState<Product | null>(null),
    [cart, setCart] = useState<Record<string, number>>({}),
    [receipt, setReceipt] = useState('')
  const selected = stock.filter((p) => cart[p.id] > 0),
    total = selected.reduce((sum, p) => sum + p.price * cart[p.id], 0),
    shown = matching(usage, max)
  function adjust(id: string, n: number) {
    setReceipt('')
    setCart((c) => ({ ...c, [id]: Math.max(0, (c[id] ?? 0) + n) }))
  }
  function ask(request = question) {
    const text = request.trim()
    if (!text) return
    const words = text.toLowerCase(),
      type = /draw|sketch|pencil/.test(words)
        ? 'drawing'
        : /writ|note|journal/.test(words)
          ? 'writing'
          : 'all'
    if (/bag|cart|basket/.test(words)) {
      const answer = selected.length
        ? 'Your bag contains ' +
          selected.map((p) => cart[p.id] + ' × ' + p.name).join(', ') +
          '. Total $' +
          total +
          '.'
        : 'Your supply bag is empty.'
      setMessages((v) => [...v, { speaker: 'You', text }, { speaker: 'Catalog assistant', text: answer }])
      setQuestion('')
      return
    }
    const product = stock.find((p) => words.includes(p.name.toLowerCase()))
    if (product) {
      setUsage(product.use)
      setMax(null)
      setDetail(product)
      setQuestion('')
      setMessages((v) => [
        ...v,
        { speaker: 'You', text },
        {
          speaker: 'Catalog assistant',
          text: product.name + ' costs $' + product.price + '. ' + product.description,
        },
      ])
      return
    }
    const amount = words.match(/(under|maximum|budget(?: of)?|up to|less than)\s*\$?\s*(\d+(?:\.\d{1,2})?)/)
    const strict = amount?.[1] === 'under' || amount?.[1] === 'less than'
    const limit = amount ? Number(amount[2]) - (strict ? 0.01 : 0) : null,
      list = matching(type, limit)
    const answer = list.length
      ? 'I found ' +
        list.length +
        ' ' +
        (type === 'all' ? 'studio' : type) +
        ' supplies' +
        (amount ? (strict ? ' under $' : ' up to $') + amount[2] : '') +
        '. The shelf shows ' +
        list.map((p) => p.name).join(' and ') +
        '.'
      : 'There are no matching supplies in this catalog. Try raising the budget or choosing another use.'
    setUsage(type)
    setMax(limit)
    setDetail(null)
    setMessages((v) => [...v, { speaker: 'You', text }, { speaker: 'Catalog assistant', text: answer }])
    setQuestion('')
  }
  return (
    <Template title="Field supply" label="Shopping assistant">
      <div className="lab-shop">
        <section className="lab-shop-chat">
          <div className="lab-shop-heading">
            <span className="lab-shop-monogram" aria-hidden="true">
              F
            </span>
            <div>
              <h4>Catalog assistant</h4>
              <small>Studio stationery</small>
            </div>
          </div>
          <div role="log" aria-label="Shopping conversation" className="lab-shop-log">
            {messages.map((m, i) => (
              <div key={i} data-speaker={m.speaker}>
                <small>{m.speaker}</small>
                <p>{m.text}</p>
              </div>
            ))}
          </div>
          <div className="lab-shop-asks">
            {['Drawing under $15', 'What is in my bag?'].map((prompt) => (
              <button key={prompt} onClick={() => ask(prompt)}>
                {prompt}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              ask()
            }}
          >
            <label>
              Ask about supplies
              <input
                placeholder="Drawing supplies under $15"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
            </label>
            <button className="lab-primary" disabled={!question.trim()}>
              Ask assistant
            </button>
          </form>
        </section>
        <section className="lab-shop-shelf">
          <div className="lab-heading">
            <h4>Supply shelf</h4>
            <small>{shown.length} products</small>
          </div>
          <label>
            Shopping for
            <select
              aria-label="Shopping for"
              value={usage}
              onChange={(e) => {
                setUsage(e.target.value)
                setMax(null)
                setDetail(null)
              }}
            >
              <option value="all">Everyday supplies</option>
              <option value="drawing">Drawing</option>
              <option value="writing">Writing</option>
            </select>
          </label>
          {detail ? (
            <div className="lab-product-focus">
              <button onClick={() => setDetail(null)}>Back to shelf</button>
              <ProductImage product={detail} />
              <h3>{detail.name}</h3>
              <small>{detail.material}</small>
              <p>{detail.description}</p>
              <button
                className="lab-primary"
                aria-label={'Add ' + detail.name}
                onClick={() => adjust(detail.id, 1)}
              >
                Add to bag · ${detail.price}
              </button>
            </div>
          ) : (
            <div className="lab-product-grid">
              {shown.map((p) => (
                <article key={p.id}>
                  <button
                    className="lab-product-link"
                    aria-label={'Details for ' + p.name}
                    onClick={() => setDetail(p)}
                  >
                    <ProductImage product={p} />
                    <strong>{p.name}</strong>
                  </button>
                  <div className="lab-heading">
                    <small>${p.price}</small>
                    <button aria-label={'Add ' + p.name} onClick={() => adjust(p.id, 1)}>
                      Add
                    </button>
                  </div>
                </article>
              ))}
              {!shown.length && <p>No matches in this catalog.</p>}
            </div>
          )}
        </section>
      </div>
      <section className="lab-bottom">
        <div className="lab-heading">
          <h4>Supply bag</h4>
          <small>{selected.reduce((n, p) => n + cart[p.id], 0)} items</small>
        </div>
        {!selected.length && <p>Your supply bag is empty.</p>}
        {selected.map((p) => (
          <div className="lab-note" key={p.id}>
            <span>
              {cart[p.id]} × {p.name} · ${p.price * cart[p.id]}
            </span>
            <button aria-label={'Remove one ' + p.name} onClick={() => adjust(p.id, -1)}>
              Remove one
            </button>
          </div>
        ))}
        <div className="lab-actions">
          <b>Total ${total}</b>
          <button
            disabled={!selected.length}
            onClick={() =>
              setReceipt(
                '# Supply estimate\n\n' +
                  selected
                    .map((p) => '- ' + cart[p.id] + ' × ' + p.name + ' · $' + p.price * cart[p.id])
                    .join('\n') +
                  '\n\nTotal $' +
                  total,
              )
            }
          >
            Prepare estimate
          </button>
        </div>
        {receipt && (
          <div className="lab-actions">
            <span>Estimate ready</span>
            <button onClick={() => downloadText('supply-estimate.md', receipt)}>Download estimate</button>
          </div>
        )}
      </section>
    </Template>
  )
}
