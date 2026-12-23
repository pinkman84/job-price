import { useFocusEffect } from '@react-navigation/native'
import { useCallback, useEffect, useRef, useState } from 'react'
import { backend } from './backend'

export const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong. Try again.'

/** Loads data when the screen is shown, and again whenever one of my groups changes. */
export function useLive<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState<string | null>(null)
  const loadRef = useRef(load)
  loadRef.current = load
  const latest = useRef(0)

  const reload = useCallback(async () => {
    const request = ++latest.current
    try {
      const result = await loadRef.current()
      if (request !== latest.current) return // a newer load has started
      setData(result)
      setError(null)
    } catch (e) {
      if (request === latest.current) setError(messageOf(e))
    }
  }, [])

  useFocusEffect(useCallback(() => void reload(), [reload]))
  useEffect(() => backend.subscribe(() => void reload()), [reload])
  return { data, error, reload }
}

/** Runs one action at a time, so a double tap can't create two groups. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const running = useRef(false)
  const act = async (action: () => Promise<unknown>) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(messageOf(e))
    } finally {
      running.current = false
      setBusy(false)
    }
  }
  return { busy, error, act }
}
