import groups from 'virtual:gallery-catalog'

export { groups }
export const catalog = groups.flatMap(({title,entries}) => entries.map(entry => ({
  ...entry, group: title, kind: title.slice(0, -1),
})))
export type GalleryEntry = typeof catalog[number]
