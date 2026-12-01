declare module 'virtual:gallery-topics' {
  const topics: Record<string, string[]>
  export default topics
}

declare module 'virtual:gallery-references' {
  const references: Record<string, {label: string; url: string}[]>
  export default references
}

declare module 'virtual:public-previews' {
  const previews: Record<string, string>
  export default previews
}
