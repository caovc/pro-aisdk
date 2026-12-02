import { createRoot } from 'react-dom/client'
import '../ui/theme.css'
import { Widget, widgetDefaults } from './embed-widget'
import './embed.css'

const options = new URLSearchParams(location.search)
const name = options.get('name')?.trim().slice(0,80) || widgetDefaults.name
const greeting = options.get('greeting')?.slice(0,500) || widgetDefaults.greeting
const accent = options.get('color') || ''
const installation = options.get('installation') || 'studio'
const color = /^#[a-f0-9]{6}$/i.test(accent) ? accent : widgetDefaults.color
document.title = name
createRoot(document.getElementById('widget-root')!).render(
  <main className="aw-demo aw-standalone-widget" style={{ justifyItems:options.get('side')==='Left'?'start':'end' }}>
    <Widget title={name} hello={greeting} color={color} session={'fieldwork.widget.embed.v1.' + installation.slice(0,96)} />
  </main>,
)
