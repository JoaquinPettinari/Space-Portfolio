import { createContext, useContext, useLayoutEffect, useState } from 'react'
import type { PcDisk } from './pcDisk'

export const PcDiskContext = createContext<PcDisk | null>(null)
export const usePcDisk = () => useContext(PcDiskContext)
export const isText = (v: unknown): v is string => typeof v === 'string'

export function usePcState<T>(
  key: string,
  initial: T | (() => T),
  valid: (v: unknown) => v is T,
) {
  const disk = usePcDisk()
  const [value, setValue] = useState<T>(() => {
    const stored = disk?.get(key)
    if (stored !== undefined && valid(stored)) return stored
    return typeof initial === 'function' ? (initial as () => T)() : initial
  })
  useLayoutEffect(() => {
    disk?.put(key, value)
  }, [disk, key, value])
  return [value, setValue] as const
}
