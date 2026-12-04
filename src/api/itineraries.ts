import { apiFetch } from '@softfact/api4d-react'
import type { Itinerary, ItineraryDetail, ItineraryFilters } from '../types/itinerary'
import type { FilmAward } from '../types/film'
import type { Paginated } from '../types/common'

export function getItineraries(filters: ItineraryFilters = {}): Promise<Paginated<Itinerary>> {
  const limit = filters.limit ?? 100
  const offset =
    filters.offset != null ? filters.offset : filters.page != null ? (filters.page - 1) * limit : 0
  const p = new URLSearchParams()
  p.set('limit', String(limit))
  p.set('offset', String(offset))

  // Full-text search has its own :search route (filters not supported there);
  // when no search term, the list route accepts status/country/date/premiere.
  if (filters.search) {
    if (filters.sortField) p.set('sortField', filters.sortField)
    if (filters.sortOrder) p.set('sortOrder', filters.sortOrder)
    return apiFetch<Paginated<Itinerary>>(
      `/itineraries:search?q=${encodeURIComponent(filters.search)}&${p.toString().replace(/\+/g, '%20')}`,
    )
  }

  if (filters.sortField) p.set('sortField', filters.sortField)
  if (filters.sortOrder) p.set('sortOrder', filters.sortOrder)
  if (filters.status) p.set('status', filters.status)
  if (filters.country) p.set('country', filters.country)
  if (filters.filmId) p.set('filmId', filters.filmId)
  if (filters.dateField && (filters.dateFrom || filters.dateTo)) {
    p.set('dateField', filters.dateField)
    if (filters.dateFrom) p.set('dateFrom', filters.dateFrom)
    if (filters.dateTo) p.set('dateTo', filters.dateTo)
  }
  if (filters.premiereIntl) p.set('premiereIntl', 'true')
  if (filters.premiereLocal) p.set('premiereLocal', 'true')
  return apiFetch<Paginated<Itinerary>>(`/itineraries?${p.toString().replace(/\+/g, '%20')}`)
}

/** Create an itinerary. Requires fk_film + fk_festival (UUIDs); other fields
 *  optional. Returns the API envelope {success, data, message}. */
export interface NewItineraryBody {
  fk_film: string
  fk_festival: string
  statusExtern?: string
  land?: string
  sektion?: string
  statusInfo?: string
  screeningFee?: string
  /** Notes of the first history line. From and To are the festival's own dates and are not sent. */
  noteExtern?: string
  noteIntern?: string
}

export function createItinerary(body: NewItineraryBody): Promise<{ success: boolean; data?: Itinerary; message?: string }> {
  return apiFetch<{ success: boolean; data?: Itinerary; message?: string }>('/itineraries', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

/** The fields of one itinerary row that the Festivals tab of a film changes. */
export interface ItineraryPatch {
  statusExtern?: string
  sektion?: string
  screeningFee?: string
  /** Done of the topmost history line; 409 when the entry has no history line. */
  todoDone?: boolean
  premiereWorld?: boolean
  premiereIntl?: boolean
  premiereLocal?: boolean
  screeningMaterial?: string
  screeningFeeValue?: number
  checkedAward?: boolean
}

export function patchItinerary(id: string, body: ItineraryPatch): Promise<unknown> {
  return apiFetch(`/itineraries/${id}`, { method: 'PATCH', body: JSON.stringify(body) })
}

export function deleteItinerary(id: string): Promise<unknown> {
  return apiFetch(`/itineraries/${id}`, { method: 'DELETE' })
}

/** One entry with history and screenings - the detail page. */
export function getItinerary(id: string): Promise<ItineraryDetail> {
  return apiFetch<ItineraryDetail>(`/itineraries/${id}`)
}

/** The awards of one film at one festival - the award list of the detail page. */
export function getItineraryAwards(filmId: string, festivalId: string): Promise<FilmAward[]> {
  return apiFetch<{ data: FilmAward[] }>(`/awards?filmId=${filmId}&festivalId=${festivalId}&limit=200`).then((r) => r.data)
}

/** The cells of one history line (WorkLog) that can be written; dates are "YYYY-MM-DD", "" clears. */
export interface HistoryLinePatch {
  statusExtern?: string
  statusInfo?: string
  date?: string
  noteIntern?: string
  noteExtern?: string
  todoDone?: boolean
  todo?: string
  reminder?: string
}

/** A new line on top of the history; empty like "+" in the 4D mask unless fields are given. */
export function addHistoryLine(id: string, body: HistoryLinePatch = {}): Promise<{ lineId: string }> {
  return apiFetch(`/itineraries/${id}:history`, { method: 'POST', body: JSON.stringify(body) })
}

/** The status of the newest line becomes the status of the entry; the "Legacy" line keeps its status (409). */
export function patchHistoryLine(id: string, lineId: string, body: HistoryLinePatch): Promise<unknown> {
  return apiFetch(`/itineraries/${id}:history`, { method: 'PATCH', body: JSON.stringify({ lineId, ...body }) })
}

/** Removes the line with its ToDo; the entry takes the status of the newest line left that has one. */
export function deleteHistoryLine(id: string, lineId: string): Promise<unknown> {
  return apiFetch(`/itineraries/${id}:history`, { method: 'DELETE', body: JSON.stringify({ lineId }) })
}
