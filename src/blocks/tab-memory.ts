import { useEffect, useState } from 'react'

/** Keep demo sessions across reloads while allowing separate tabs to explore independently. */
export function useTabMemory<T>(key: string, initial: T, valid: (value: unknown) => value is T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(key) ?? 'null')
      return valid(saved) ? saved : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try { sessionStorage.setItem(key, JSON.stringify(value)) }
    catch { /* A disabled or full session store still permits in-memory editing. */ }
  }, [key, value])
  return [value, setValue] as const
}
