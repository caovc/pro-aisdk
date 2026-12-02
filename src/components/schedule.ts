export interface ScheduleSettings {
  frequency: 'weekdays' | 'daily' | 'weekly'
  time: string
  zone: string
  enabled: boolean
  day: number
}

// Skip nonexistent wall times at a spring transition. At a fall transition
// the first occurrence owns the slot, so a job never runs twice that day.
export function nextRun(settings: ScheduleSettings, now: number): number | undefined {
  if (!settings.enabled || !/^([01]\d|2[0-3]):[0-5]\d$/.test(settings.time)) return
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: settings.zone, year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
  })
  function wallTime(at: number) {
    const parts = Object.fromEntries(formatter.formatToParts(at).map(part => [part.type, Number(part.value)]))
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute)
  }
  const dayLength = 86400000
  const [hour, minute] = settings.time.split(':').map(Number)
  const firstDay = new Date(wallTime(now))
  firstDay.setUTCHours(hour, minute, 0, 0)
  for (let day = 0; day <= 14; day++) {
    const target = firstDay.getTime() + day * dayLength
    const weekday = new Date(target).getUTCDay()
    if (settings.frequency === 'weekly' && weekday !== settings.day) continue
    if (settings.frequency === 'weekdays' && (weekday === 0 || weekday === 6)) continue
    const offsets = new Set([-dayLength, 0, dayLength].map(delta => wallTime(target + delta) - (target + delta)))
    const matches = [...offsets].map(offset => target - offset).filter(at => wallTime(at) === target)
    if (matches.length) {
      const at = Math.min(...matches)
      if (at > now) return at
    }
  }
}

export const scheduleZones = ['UTC', 'Asia/Shanghai', 'Europe/Paris', 'America/New_York']
export const defaultSchedule: ScheduleSettings = { frequency: 'weekdays', time: '09:00', zone: 'UTC', enabled: true, day: 1 }
export interface ScheduleRun { id: number; at: number; status: 'finished' | 'failed' }
export function loadSchedule(raw: string | null, now: number) {
  let settings = defaultSchedule
  let history: ScheduleRun[] = [
    { id: 0, at: now - 86400000, status: 'finished' }, { id: -1, at: now - 172800000, status: 'failed' },
  ]
  try {
    const saved = JSON.parse(raw ?? 'null')
    const item = saved?.settings
    if (item && ['daily', 'weekdays', 'weekly'].includes(item.frequency) && typeof item.enabled === 'boolean' &&
      typeof item.time === 'string' && (item.time === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(item.time)) &&
      scheduleZones.includes(item.zone) && Number.isInteger(item.day) && item.day >= 0 && item.day < 7) settings = item
    if (Array.isArray(saved?.history)) history = saved.history.filter((run: ScheduleRun | null) => run &&
      Number.isSafeInteger(run.id) && Number.isFinite(new Date(run.at).getTime()) &&
      typeof run.at === 'number' && ['finished', 'failed'].includes(run.status)).slice(0, 4)
  } catch { /* Start with the sample schedule if a saved version is unreadable. */ }
  return { settings, history }
}
