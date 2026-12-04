import { useEffect } from 'react'

/**
 * Stepping through records on a detail page (<- and ->). A list remembers the
 * ids of its rows, in the order shown, in sessionStorage; the detail page of
 * the same kind looks its own id up there and offers the neighbours. Per tab
 * and kind, so the last list looked at decides - the itinerary of one film in
 * the Festivals tab replaces the big itinerary list, and the other way round.
 */

export type RecordKind = 'films' | 'festivals' | 'itineraries' | 'parties'

export interface RecordList {
  ids: string[]
  /** Rows of the whole list; larger than ids.length when not every page was loaded. */
  total: number
}

const key = (kind: RecordKind) => `austrianfilms_nav_${kind}`

export function rememberRecordList(kind: RecordKind, ids: string[], total?: number): void {
  try {
    sessionStorage.setItem(key(kind), JSON.stringify({ ids, total: Math.max(total ?? 0, ids.length) }))
  } catch {
    /* storage full or blocked: the detail page then shows no arrows */
  }
}

export function readRecordList(kind: RecordKind): RecordList | null {
  try {
    const list = JSON.parse(sessionStorage.getItem(key(kind)) ?? 'null') as RecordList | null
    return list && Array.isArray(list.ids) ? list : null
  } catch {
    return null
  }
}

/** Keeps the remembered list in step with the rows a list shows. An empty list (still loading) is not stored. */
export function useRememberRecordList<T>(kind: RecordKind, items: T[], getId: (item: T) => string, total?: number): void {
  useEffect(() => {
    if (items.length > 0) rememberRecordList(kind, items.map(getId), total)
    // getId is a pure accessor and may be a new function on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, items, total])
}
