import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { createFilm, updateFilm, type FilmWriteBody } from '../api/films'
import {
  FILM_DATE_KEYS,
  FILM_FLAG_KEYS,
  FILM_NUMBER_KEYS,
  FILM_TEXT_KEYS,
  type Film,
  type FilmDateKey,
  type FilmFlagKey,
  type FilmNumberKey,
  type FilmTextKey,
} from '../types/film'
import type { ApiError } from '@softfact/api4d-react'

/**
 * All writable film fields as form strings (number fields kept as text).
 * Director, production and world sales are not here: credits and companies
 * are edited as links on the detail page, the legacy texts are read-only.
 */
export interface FilmFormState {
  titel: string
  englischerTitel: string
  produktionsjahr: string
  genre: string
  filmgenre: string
  runningTime: string
  filmwebsite: string
  bemerkung: string
}

/**
 * The further fields of the Film tab (4D mask FM_Filme): texts, dates and
 * numbers as input strings, the check boxes as flags, the AF status as the
 * value of its radio group. Edited on the film page only - New film does not
 * send them.
 */
export interface FilmTabState {
  values: Record<FilmTextKey | FilmDateKey | FilmNumberKey, string>
  flags: Record<FilmFlagKey, boolean>
  afStatus: number
}

export function initTabState(film?: Film): FilmTabState {
  const values = {} as FilmTabState['values']
  for (const k of [...FILM_TEXT_KEYS, ...FILM_DATE_KEYS]) values[k] = film?.[k] ?? ''
  for (const k of FILM_NUMBER_KEYS) values[k] = film?.[k] ? String(film[k]) : ''
  const flags = {} as FilmTabState['flags']
  for (const k of FILM_FLAG_KEYS) flags[k] = film?.[k] === true
  return { values, flags, afStatus: film?.afStatus ?? 0 }
}

export function initState(film?: Film): FilmFormState {
  return {
    titel: film?.titel ?? '',
    englischerTitel: film?.englischerTitel ?? '',
    produktionsjahr: film?.produktionsjahr ? String(film.produktionsjahr) : '',
    genre: film?.genre ? String(film.genre) : '',
    filmgenre: film?.filmgenre ?? '',
    runningTime: film?.runningTime ? String(film.runningTime) : '',
    filmwebsite: film?.filmwebsite ?? '',
    bemerkung: film?.bemerkung ?? '',
  }
}

/**
 * Shared create/edit logic for a film. Pass `film` to edit (PUT), omit to
 * create (POST). `onSaved` fires after a successful write + cache invalidation
 * (e.g. close the modal / leave edit mode). Initial state is captured once on
 * mount — render the consumer only when `film` is loaded so the fields fill in
 * (mount/unmount rather than effect-based reset).
 */
export function useFilmForm(film: Film | undefined, onSaved: () => void) {
  const qc = useQueryClient()
  const [form, setForm] = useState<FilmFormState>(() => initState(film))
  const [tab, setTab] = useState<FilmTabState>(() => initTabState(film))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function set<K extends keyof FilmFormState>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
  }
  const setValue = (key: keyof FilmTabState['values'], value: string) => setTab((t) => ({ ...t, values: { ...t.values, [key]: value } }))
  const setFlag = (key: FilmFlagKey, value: boolean) => setTab((t) => ({ ...t, flags: { ...t.flags, [key]: value } }))
  const setAfStatus = (value: number) => setTab((t) => ({ ...t, afStatus: value }))

  async function submit() {
    if (!form.titel.trim()) {
      setError('Title is required.')
      return
    }
    const year = Number(form.produktionsjahr)
    if (!form.produktionsjahr || Number.isNaN(year) || year < 1900 || year > 2100) {
      setError('Production year is required and must be between 1900 and 2100.')
      return
    }
    const minutes = form.runningTime.trim() ? Number(form.runningTime) : null
    if (minutes !== null && (!Number.isInteger(minutes) || minutes <= 0 || minutes > 999)) {
      setError('Running time must be whole minutes between 1 and 999.')
      return
    }
    const numbers: Partial<Record<FilmNumberKey, number>> = {}
    for (const k of FILM_NUMBER_KEYS) {
      const n = tab.values[k].trim() ? Number(tab.values[k]) : 0
      if (!Number.isInteger(n) || n < 0) {
        setError('Audience figures and the screener number must be whole numbers.')
        return
      }
      numbers[k] = n
    }
    setError(null)
    setSaving(true)
    try {
      // An existing film sends every field as it stands, so an emptied field
      // is emptied on the server too; a new film sends only what was filled in.
      const text = (v: string) => (film ? v : v || undefined)
      const body: FilmWriteBody = {
        titel: form.titel.trim(),
        produktionsjahr: year,
        englischerTitel: text(form.englischerTitel),
        genre: form.genre ? Number(form.genre) : undefined,
        filmgenre: text(form.filmgenre),
        runningTime: minutes,
        filmwebsite: text(form.filmwebsite),
        bemerkung: text(form.bemerkung),
      }
      if (film) {
        for (const k of [...FILM_TEXT_KEYS, ...FILM_DATE_KEYS]) body[k] = tab.values[k]
        Object.assign(body, numbers, tab.flags)
        body.afStatus = tab.afStatus
      }
      if (film) {
        await updateFilm(film.id, body)
        await qc.invalidateQueries({ queryKey: ['film', film.id] })
      } else {
        await createFilm(body)
      }
      await qc.invalidateQueries({ queryKey: ['films'] })
      onSaved()
    } catch (err) {
      setError((err as ApiError).problem?.detail || (err as ApiError).problem?.title || 'Failed to save film.')
    } finally {
      setSaving(false)
    }
  }

  return { form, set, tab, setValue, setFlag, setAfStatus, submit, saving, error }
}
