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

/** The kinds of screening the 4D dialog offers (ITIN_ScreeningDialog) - the API accepts exactly these, or none. */
export const SCREENING_TYPES = ['press & industry', 'world premiere', 'festival screening', 'market screening']

/** date "YYYY-MM-DD", time "HH:MM"; "" clears either. */
export interface ScreeningPatch {
  date?: string
  time?: string
  location?: string
  type?: string
}

export function addScreening(id: string, body: ScreeningPatch = {}): Promise<unknown> {
  return apiFetch(`/itineraries/${id}:screenings`, { method: 'POST', body: JSON.stringify(body) })
}

export function patchScreening(id: string, screeningId: string, body: ScreeningPatch): Promise<unknown> {
  return apiFetch(`/itineraries/${id}:screenings`, { method: 'PATCH', body: JSON.stringify({ screeningId, ...body }) })
}

export function deleteScreening(id: string, screeningId: string): Promise<unknown> {
  return apiFetch(`/itineraries/${id}:screenings`, { method: 'DELETE', body: JSON.stringify({ screeningId }) })
}

/** The writable fields of an award (cs.AwardsController.applyFieldsFromBody). */
export interface AwardBody {
  name?: string
  category?: string
  /** candidate | short_list | nominee | won | special_mention | honorable_mention */
  result?: string
  /** '' for no year - the API refuses 0. */
  year?: number | ''
  webVisible?: boolean
  /** Free text for a festival that is not linked. */
  festivalName?: string
}

interface AwardSubject {
  subjectId: string
  subjectType: string
  /** The film or party the subject points at. */
  id: string
}

/**
 * An award of this film - at a festival (as "+" in the 4D itinerary mask
 * writes it) or, with festivalId "", without one: the award, then the film as
 * its subject. The API answers with
 * the existing award when the same one (name, category, year, festival) is
 * already there - the film then joins it. An award that could not get its
 * film is removed again, so nothing is left that no list shows.
 */
export async function addItineraryAward(filmId: string, festivalId: string, body: AwardBody): Promise<void> {
  const award = await apiFetch<{ id: string; alreadyThere?: boolean }>('/awards', {
    method: 'POST',
    body: JSON.stringify(festivalId ? { ...body, festivalId } : body),
  })
  try {
    await apiFetch(`/awards/${award.id}:subjects`, { method: 'POST', body: JSON.stringify({ subjectType: 'film', filmId }) })
  } catch (err) {
    if (!award.alreadyThere) await apiFetch(`/awards/${award.id}`, { method: 'DELETE' }).catch(() => undefined)
    throw err
  }
}

export function updateAward(awardId: string, body: AwardBody): Promise<unknown> {
  return apiFetch(`/awards/${awardId}`, { method: 'PUT', body: JSON.stringify(body) })
}

/**
 * Takes the award off this film. An award that another film holds too stays
 * for that film - only this film's link goes; otherwise the award is deleted
 * with its recipients, as "-" in the 4D mask does.
 */
export async function removeItineraryAward(awardId: string, filmId: string): Promise<void> {
  const award = await apiFetch<{ subjects?: AwardSubject[] }>(`/awards/${awardId}`)
  const films = (award.subjects ?? []).filter((s) => s.subjectType === 'film')
  const own = films.find((s) => s.id === filmId)
  if (own && films.length > 1) {
    await apiFetch(`/awards/${awardId}:subjects`, { method: 'DELETE', body: JSON.stringify({ subjectId: own.subjectId }) })
  } else {
    await apiFetch(`/awards/${awardId}`, { method: 'DELETE' })
  }
}
