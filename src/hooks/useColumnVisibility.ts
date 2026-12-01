import { useCallback, useState } from 'react'
import { defaultVisibleKeys, type DataColumn } from '../lib/columns'

/**
 * Which columns of a list are shown. The choice is a per-browser preference
 * (localStorage); without the store the list shows its default columns.
 * Keys that no longer exist are dropped, columns added later follow their
 * default - so a stored choice survives a change of the column set.
 */
export function useColumnVisibility<T>(storageKey: string, columns: DataColumn<T>[]) {
  const [stored, setStored] = useState<{ shown: string[]; known: string[] } | null>(() => {
    try {
      const raw = window.localStorage.getItem(storageKey)
      const parsed = raw ? (JSON.parse(raw) as { shown?: unknown; known?: unknown }) : null
      if (parsed && Array.isArray(parsed.shown) && Array.isArray(parsed.known)) {
        return { shown: parsed.shown.map(String), known: parsed.known.map(String) }
      }
    } catch {
      /* unreadable store: defaults */
    }
    return null
  })

  const visible = new Set(
    columns
      .filter((c) => {
        if (c.alwaysOn) return true
        if (!stored || !stored.known.includes(c.key)) return !c.defaultHidden
        return stored.shown.includes(c.key)
      })
      .map((c) => c.key),
  )

  const setVisible = useCallback(
    (next: Set<string>) => {
      const value = { shown: [...next], known: columns.map((c) => c.key) }
      setStored(value)
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(value))
      } catch {
        /* private window or blocked storage: the choice lasts for this page only */
      }
    },
    [columns, storageKey],
  )

  const reset = useCallback(() => {
    setStored(null)
    try {
      window.localStorage.removeItem(storageKey)
    } catch {
      /* nothing stored, nothing to remove */
    }
  }, [storageKey])

  const isDefault = !stored || [...visible].sort().join() === [...defaultVisibleKeys(columns)].sort().join()

  return { visible, setVisible, reset, isDefault }
}
