/**
 * Itinerary -- output shape of cs.ItineraryController (GET /api/v1/itineraries).
 * Film/festival names are denormalized (X_film/X_festivalname legacy) and
 * surfaced as `film` / `festivalname`. `id` is the UUID.
 */
export interface Itinerary {
  id: string
  film: string
  festivalname: string
  statusExtern: string
  land: string
  city?: string
  ort?: string
  von: string
  bis: string
  datum?: string
  sektion?: string
  statusInfo?: string
  screeningFee?: string
  notesPublic?: string
  notesInternal?: string
  premiereIntl?: boolean
  premiereLocal?: boolean
  premiereWorld?: boolean
  countryCode?: string
  // The columns of the 4D list (Itinerary_LISTBOX_es), same texts as there.
  /** FM_festivals.firmaEngl - what the 4D lists show as "City". */
  cityLabel?: string
  /** FM_festivals.festival - the festival's own name. */
  festival?: string
  /** Rating code of the festival, see festivalRatingText. */
  rating?: number
  /** Latest Status Info of the history with its date ("Submission" in the 4D list). */
  submission?: string
  /** Notes, ToDo and Done of the topmost history line. */
  noteIntern?: string
  noteExtern?: string
  todoDone?: boolean
  todo?: string
  /** Check mark of the award research, result text and award names. */
  award?: string
}

/**
 * Itinerary query params. The list endpoint allows limit/offset/sort PLUS
 * filters (status/country/dateField/dateFrom/dateTo/premiereIntl/premiereLocal);
 * full-text `search` routes to :search (filters not supported there).
 */
export interface ItineraryFilters {
  search?: string
  limit?: number
  offset?: number
  page?: number
  sortField?: string
  sortOrder?: 'asc' | 'desc'
  status?: string
  country?: string
  /** One film (FM_filme id) - the Festivals tab of the film page. */
  filmId?: string
  dateField?: 'von' | 'bis' | 'deadline'
  dateFrom?: string
  dateTo?: string
  premiereIntl?: boolean
  premiereLocal?: boolean
}

/** Filter-panel state (drawer). */
export interface ItineraryBoxFilters {
  status: string
  country: string
  dateField: '' | 'von' | 'bis' | 'deadline'
  dateFrom: string
  dateTo: string
  premiereIntl: boolean
  premiereLocal: boolean
}

/** The pick list of 4D, in its order (AF_StatusExternValues) - the API accepts exactly these. */
export const ITINERARY_STATUSES = [
  'Submitted',
  'Proposed',
  'Confirmed',
  'Not Selected',
  'Requested',
  'Invited',
  'Invitation Refused',
  'Booked',
  'Accepted',
  'Market Screening',
  'No Answer',
  'Pitched',
]

export const EMPTY_ITINERARY_BOX_FILTERS: ItineraryBoxFilters = {
  status: '',
  country: '',
  dateField: '',
  dateFrom: '',
  dateTo: '',
  premiereIntl: false,
  premiereLocal: false,
}

/** Status -> Tailwind classes, the palette of the 4D lists (AF_StatusExternStyle,
 *  by the designer, confirmed by the editors on 2026-09-16). The colour is the
 *  text colour; Confirmed alone carries a background, because it marks the
 *  participation that actually happened and has to stand out from the many
 *  Proposed / Submitted rows around it. The hues are the same in dark mode, as
 *  in 4D. "No Answer" and every unmapped value (e.g. "No Interest") stay in the
 *  plain text colour on purpose. Change a colour in 4D and here together. */
export function itineraryStatusClasses(status: string): string {
  switch (status) {
    case 'Confirmed':
      return 'bg-[#94BB86] text-white'
    case 'Booked':
    case 'Accepted':
      return 'text-[#94BB86]'
    case 'Submitted':
      return 'text-[#6F82D8]'
    case 'Proposed':
    case 'Requested':
      return 'text-[#99BDF5]'
    case 'Pitched':
      return 'text-[#A76DD9]'
    case 'Invited':
      return 'text-[#DFAF2B]'
    case 'Invitation Refused':
      return 'text-[#8C7D6B]'
    case 'Market Screening':
      return 'text-[#B5A490]'
    case 'Not Selected':
      return 'text-[#BABABA]'
    default:
      return 'text-foreground'
  }
}
