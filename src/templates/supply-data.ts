export const stock = [
  {
    id: 'folio',
    copies: 24,
    name: 'Pocket folio',
    price: 12,
    use: 'writing',
    material: 'Kraft cover · 48 sheets',
    description: 'A palm-size writing pad that closes with a narrow elastic band.',
  },
  {
    id: 'pencil',
    copies: 36,
    name: 'Graphite pencil set',
    price: 8,
    use: 'drawing',
    material: 'Four grades · natural wood',
    description: 'Four sharpened pencils for quick outlines, soft shading and dark accents.',
  },
  {
    id: 'atlas',
    copies: 12,
    name: 'Blank field atlas',
    price: 18,
    use: 'drawing',
    material: 'Canvas binding · 64 sheets',
    description: 'A clothbound sketchbook with unruled paper and a ribbon to mark the next field visit.',
  },
  {
    id: 'journal',
    copies: 18,
    name: 'Grid journal',
    price: 14,
    use: 'writing',
    material: '5 mm grid · 96 pages',
    description: 'A lay-flat notebook for measurements, route plans and daily studio notes.',
  },
]
export type Product = (typeof stock)[number]
