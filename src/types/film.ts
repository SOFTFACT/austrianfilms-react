/**
 * Film -- output shape of cs.FMFilmsController.filmToObject / filmToObjectFull
 * (GET /api/v1/fmfilms[/:id]). DB-faithful German attribute names are legacy
 * schema; `id` is the UUID (primarschlussel).
 */
export interface Film {
  id: string
  titel: string
  englischerTitel: string
  produktionsjahr: number
  /** Director names, read from the director credits (Party). Read-only. */
  regie: string
  /** Legacy free text X_regie (JART) — read-only, shown as legacy data. */
  regieLegacy?: string
  /** Legacy free text — read-only; the linked companies are productionCompanies. */
  produktion: string
  /** "Production" of the 4D list: Austrian producer plus co-producers, legacy text as fallback. */
  produktionFull?: string
  kategorie: string
  filmgenre: string
  genre: number
  genreText: string
  betreuung: string
  sourceJART: boolean
  imageUrl: string
  // Detail-only fields (filmToObjectFull).
  format?: string
  /** Running time in whole minutes — the value the website shows (JART first, FileMaker second). */
  runningTime?: number | null
  /** Original FileMaker running time as typed, read-only. */
  minuten?: string
  originalsprache?: string
  weltvertrieb?: string
  finanziert?: string
  betreuungsjahr?: number
  preise?: string
  filmwebsite?: string
  bemerkung?: string
  /** Austrian producer as display text (Party, legacy text as fallback). */
  produktionDisplay?: string
  /** Every company linked to the film, in role order (film_contact_rel → Party). */
  productionCompanies?: FilmCompany[]
  // The Film tab of the 4D mask (FMFilmsController._filmTabFields). Dates are "YYYY-MM-DD" or "".
  germanTitle?: string
  /** Address of the film on the old AF website ("Web AF"). */
  linkAfc?: string
  colour?: string
  firstFeatureFilm?: boolean
  obsolete?: boolean
  minorityProduction?: boolean
  withAustrianDirector?: boolean
  /** Radio group of the mask, see AF_STATUS. */
  afStatus?: number
  afStatusProject?: boolean
  afStatusProjectDate?: string
  afStatusProjectInfo?: string
  afStatusComingDate?: string
  /** Info of "Pending". */
  erstgesprach?: string
  afStatusBasicServiceDate?: string
  afStatusBasicServiceInfo?: string
  afStatusYesDate?: string
  afStatusYesInfo?: string
  /** "WS" next to Full Service: booking by the world sales. */
  afStatusYesBookingByWorldsales?: boolean
  afStatusBasicServiceOutDate?: string
  afStatusBasicServiceOutInfo?: string
  afStatusOutDate?: string
  /** Info of "Full Service Out". */
  abschied?: string
  afStatusNoDate?: string
  afStatusNoInfo?: string
  premiereIntDate?: string
  /** Int. Premiere as text. */
  urauffuhrung?: string
  premiereATDate?: string
  /** AT Festival Premiere as text. */
  premiereO?: string
  /** AT Theatrical Release Info. */
  kinostartONew?: string
  /** "International Press" of the Material tab. */
  info?: string
  worldSalesVisibleFrom?: string
  worldSalesVisibleTo?: string
  audience_ORF?: number
  audience_Cinema_AT?: number
  /** "Screeners" of the mask. */
  vhsArchivNummer?: number
  supportedBy_OEFI?: boolean
  supportedBy_FFW?: boolean
  supportedBy_BM?: boolean
  supportedBy_OEFI_Plus?: boolean
  supportedBy_TalentLab?: boolean
  supportedBy_ORF?: boolean
  /** Computed from the director credits: 1 M, 2 F, 3 D, 4 mixed, 0 none. Read-only. */
  directorGenderStatistic?: number
  // The Web tab of the 4D mask (read-only here so far).
  /** 'hidden' | 'public' (cs.WebStatus). */
  webStatusCode?: string
  /** One-line explanation of the 4D mask ("On the website now", …). */
  webVisibility?: string
  webVisibleFrom?: string | null
  webVisibleTo?: string | null
  /** 'none' | 'coming-soon' | 'new-films' | 'archive' (cs.WebList). */
  webListCode?: string
  /** IMDB id, "tt" plus digits, or "". */
  imdbId?: string
  /** Synopsis as stored: HTML. */
  webSynopsis?: string
  webSynopsisDe?: string
  /** Address of the film page on the website. */
  webUrl?: string
}

/** One image of a film (GET /film-images?fm_filme_id=…), in the order of the website. */
export interface FilmImage {
  film_bilder_id: string
  mediaTypeName: string
  sort_order: number
  credit: string
  /** Alternative text of the image on the website; belongs to this film's row. */
  altText: string
  imageUrl: string
  imageUrlNatural: string
}

/** One download of a film (GET /fmfilms/:id:downloads) - press material, by category then name. */
export interface FilmDownload {
  id: string
  name: string
  category: string
  file: string
  description: string
}

/** One award of a film (GET /awards?filmId=…). */
export interface FilmAward {
  id: string
  name: string
  nameEn: string
  category: string
  /** candidate | short_list | nominee | won | special_mention | honorable_mention */
  result: string
  year: number
  /** The linked festival's name, else the free text. */
  festivalDisplay: string
  webVisible: boolean
}

/** One person or collective credited on a film (GET /fmfilms/:id:credits). */
export interface FilmCredit {
  creditId: string
  /** Party id — links to /parties/:id. */
  partyId: string
  name: string
  kind: 'person' | 'organization' | 'group'
  /** person_kategorie id. */
  roleId: string
  /** Readable role name ("Director", "Cast", …). */
  role: string
  sortValue: number
  /** The "Web" tick: only a ticked credit is on the website. */
  webVisible: boolean
}

/** A company linked to a film in a role (film_contact_rel). */
export interface FilmCompany {
  /** film_contact_rel id — DELETE /film-contact-rels/:relId. */
  relId: string
  /** Party id — links to /parties/:id. */
  partyId: string
  name: string
  /** Stored role UUID. */
  role: string
  /** Readable role name ("Austrian producer", …). */
  roleName: string
  roleOrder: number
  /** Territory — distributors only, empty for the other roles. */
  countryCode: string
  // The columns of the distributor list of the 4D mask.
  countryName?: string
  /** 'theatrical' | 'tv' | 'nonTheatrical' | 'inflight'; '' for the other roles. */
  rightsType?: string
  rightsTypeLabel?: string
  /** "YYYY-MM-DD" or "". */
  releaseDate?: string
  /** Website of the company. */
  web?: string
  note?: string
}

/** The kinds of rights of a distributor row (cs.PartyModel.rightsTypes), in the order of the 4D dialog. */
export const RIGHTS_TYPES: { code: string; label: string }[] = [
  { code: 'theatrical', label: 'Theatrical' },
  { code: 'tv', label: 'TV' },
  { code: 'nonTheatrical', label: 'Non-theatrical' },
  { code: 'inflight', label: 'Airlines' },
]

/** One language of the list on the Film tab (GET /fmfilms/:id:languages). */
export interface FilmLanguage {
  id: string
  language: string
  code: string
  checked: boolean
}

/** GET /fmfilms:creditroles — `selectable` false: shown, but not offered for new credits. */
export interface CreditRole {
  id: string
  name: string
  sortValue: number
  selectable: boolean
}

/** GET /fmfilms:companyroles — `territoryRequired`: only a distributor row needs a country. */
export interface CompanyRole {
  id: string
  code: 'AT_PRODUCER' | 'CO_PRODUCER' | 'WORLD_SALES' | 'DISTRIBUTOR'
  name: string
  territoryRequired: boolean
}

/** Pagination wrapper of every collection endpoint (cs.API4D.Response). */
export interface Paginated<T> {
  data: T[]
  pagination: {
    total: number
    limit: number
    offset: number
    page: number
    pages: number
    hasNext: boolean
    hasPrev?: boolean
  }
}

/** Query params accepted by the FMFilmsController list whitelist. */
export interface FilmFilters {
  search?: string
  limit?: number
  offset?: number
  page?: number
  sortField?: string
  sortOrder?: 'asc' | 'desc'
  genre?: string
  filmgenre?: string
  director?: string
  production?: string
  yearFrom?: string
  yearTo?: string
  actualOnly?: boolean
}

/** Filter-panel box filters (all strings for the inputs). */
export interface FilmBoxFilters {
  /** Genre category: '' | '1' Fiction | '2' Documentary | '3' Hybrid. */
  genre: '' | '1' | '2' | '3'
  director: string
  filmgenre: string
  production: string
  yearFrom: string
  yearTo: string
  actualOnly: '' | 'true'
}

export const EMPTY_FILM_BOX_FILTERS: FilmBoxFilters = {
  genre: '',
  director: '',
  filmgenre: '',
  production: '',
  yearFrom: '',
  yearTo: '',
  actualOnly: '',
}

/**
 * What the films list opens with: every film, no filter. From 2026-09-09 to
 * 2026-09-15 it opened with "current only", and a title search then missed
 * every film without an AF status ("Spacehasen TOS": 1 hit without the
 * filter, 0 with it) — the editors read that as "search does not find it".
 * "Current only" stays one ticked checkbox away.
 */
export const DEFAULT_FILM_BOX_FILTERS: FilmBoxFilters = {
  ...EMPTY_FILM_BOX_FILTERS,
}

/** Genre category vocabulary (FM_filme.genre numeric codes). */
export const FILM_GENRES: { value: '1' | '2' | '3'; label: string }[] = [
  { value: '1', label: 'Fiction' },
  { value: '2', label: 'Documentary' },
  { value: '3', label: 'Hybrid' },
]

/**
 * The AF status rows of the 4D mask in its order: the value of the radio
 * group (FILM_Form, afStatus_radioGroup) with the date and info field of the
 * row. "Project" is a check box of its own above them.
 */
export const AF_STATUS: { value: number; label: string; date: FilmDateKey; info: FilmTextKey }[] = [
  { value: 2, label: 'Pending', date: 'afStatusComingDate', info: 'erstgesprach' },
  { value: 64, label: 'Basic Service', date: 'afStatusBasicServiceDate', info: 'afStatusBasicServiceInfo' },
  { value: 4, label: 'Full Service', date: 'afStatusYesDate', info: 'afStatusYesInfo' },
  { value: 128, label: 'Basic Service Out', date: 'afStatusBasicServiceOutDate', info: 'afStatusBasicServiceOutInfo' },
  { value: 16, label: 'Full Service Out', date: 'afStatusOutDate', info: 'abschied' },
  { value: 32, label: 'No', date: 'afStatusNoDate', info: 'afStatusNoInfo' },
]

/** The fields of the Film tab by type, as FMFilmsController._filmTabFields lists them (plus colour). */
export const FILM_TEXT_KEYS = [
  'germanTitle', 'linkAfc', 'colour', 'afStatusProjectInfo', 'erstgesprach', 'afStatusBasicServiceInfo', 'afStatusYesInfo',
  'afStatusBasicServiceOutInfo', 'abschied', 'afStatusNoInfo', 'urauffuhrung', 'premiereO', 'kinostartONew', 'info',
] as const
export const FILM_DATE_KEYS = [
  'afStatusProjectDate', 'afStatusComingDate', 'afStatusBasicServiceDate', 'afStatusYesDate', 'afStatusBasicServiceOutDate',
  'afStatusOutDate', 'afStatusNoDate', 'premiereIntDate', 'premiereATDate', 'worldSalesVisibleFrom', 'worldSalesVisibleTo',
] as const
export const FILM_NUMBER_KEYS = ['audience_ORF', 'audience_Cinema_AT', 'vhsArchivNummer'] as const
export const FILM_FLAG_KEYS = [
  'firstFeatureFilm', 'obsolete', 'minorityProduction', 'withAustrianDirector', 'afStatusProject', 'afStatusYesBookingByWorldsales',
  'supportedBy_OEFI', 'supportedBy_FFW', 'supportedBy_BM', 'supportedBy_OEFI_Plus', 'supportedBy_TalentLab', 'supportedBy_ORF',
] as const
export type FilmTextKey = (typeof FILM_TEXT_KEYS)[number]
export type FilmDateKey = (typeof FILM_DATE_KEYS)[number]
export type FilmNumberKey = (typeof FILM_NUMBER_KEYS)[number]
export type FilmFlagKey = (typeof FILM_FLAG_KEYS)[number]

/** Who may see the film on the website (cs.WebStatus), in the order of the 4D mask. */
export const WEB_STATUSES: { code: string; label: string }[] = [
  { code: 'hidden', label: 'Hidden (editors see a preview)' },
  { code: 'public', label: 'Public' },
]

/** The film lists of the website (cs.WebList), in the order of the 4D mask. */
export const WEB_LISTS: { code: string; label: string }[] = [
  { code: 'none', label: 'Not in a list' },
  { code: 'coming-soon', label: 'Coming Soon' },
  { code: 'new-films', label: 'New Films' },
  { code: 'archive', label: 'Archive' },
]
