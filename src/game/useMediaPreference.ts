import { useEffect, useState } from 'react'

/** Local device preferences, independent of mission progress/reset. */
export function useMediaPreference(preference: 'sound' | 'subtitles') {
  const key = `cruz-del-sur:preferences:${preference}`
  const [enabled, setEnabled] = useState(() => {
    try {
      return localStorage.getItem(key) !== 'false'
    } catch {
      return true
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, String(enabled))
    } catch {
      // Storage may be unavailable; the preference still works for this session.
    }
  }, [enabled, key])
  return [enabled, setEnabled] as const
}
