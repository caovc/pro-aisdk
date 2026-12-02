import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Button } from '../ui/button'
import { useId, type ReactNode } from 'react'
import { Controls, ImageDesk, Status } from '../image-interactions/surface'
import './display.css'

export { Controls, Status }
export function Display({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return <ImageDesk title={title} className={'fwd-display ' + className}>{children}</ImageDesk>
}
export function Choice({ label, options, value, onChange }: { label: string; options: readonly string[]; value: string; onChange: (value: string) => void }) {
  const id = useId()
  return <label className="fwd-field" htmlFor={id}><span>{label}</span><NativeSelect size="sm" id={id} aria-label={label} value={value}
    onChange={event => onChange(event.currentTarget.value)}>{options.map(option => <NativeSelectOption key={option}>{option}</NativeSelectOption>)}</NativeSelect></label>
}
export function Download({ file, content, mime = 'text/plain', label }: { file: string; content: string; mime?: string; label: string }) {
  return <Button variant="outline" size="sm" type="button" onClick={() => {
    const url = URL.createObjectURL(new Blob([content], { type: mime }))
    const link = document.createElement('a'); link.href = url; link.download = file; link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }}>{label}</Button>
}
export async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return 'Copied.' }
  catch { return 'Clipboard unavailable. Select the text to copy it.' }
}
