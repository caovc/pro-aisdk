import { useEffect, useRef } from 'react'
import type { SourceLocation } from './source-passages'

export function SourceReader({ location, name }: { location: SourceLocation; name: string }) {
  const container = useRef<HTMLPreElement>(null)
  const mark = useRef<HTMLElement>(null)
  useEffect(() => {
    const reader = container.current
    const quote = mark.current
    if (reader && quote) reader.scrollTop += quote.getBoundingClientRect().top - reader.getBoundingClientRect().top - reader.clientHeight / 3
  }, [location.start, location.end, location.body])
  return <section className="ar-source-reader" aria-label={'Source reader for ' + name}>
    <small>{location.page && 'Page ' + location.page + ' · '}Line {location.line} · Characters {location.start + 1}–{location.end}</small>
    <pre tabIndex={0} ref={container}>{location.body.slice(0, location.start)}<mark ref={mark}>{location.body.slice(location.start, location.end)}</mark>{location.body.slice(location.end)}</pre>
  </section>
}
