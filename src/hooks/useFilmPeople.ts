import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  addFilmCompany,
  addFilmCredit,
  getCompanyRoles,
  getCreditRoles,
  getFilmCredits,
  getFilmLanguages,
  removeFilmCompany,
  removeFilmCredit,
  setFilmCreditWeb,
  setFilmLanguages,
  updateFilmCompany,
} from '../api/films'
import type { FilmLanguage } from '../types/film'

/**
 * People and companies on a film, on the Party model: credits
 * (person_film_rel, keyed by party id) and company roles (film_contact_rel).
 * Every write refreshes the film itself too — its director line and company
 * list are computed from these rows — and the films list.
 */
export function useFilmCredits(filmId: string | undefined) {
  return useQuery({
    queryKey: ['film', filmId, 'credits'],
    queryFn: async () => (await getFilmCredits(filmId!)).data,
    enabled: !!filmId,
  })
}

/** The role catalogues change only with a schema step, so they are fetched once per session. */
export function useCreditRoles() {
  return useQuery({
    queryKey: ['film-roles', 'credit'],
    queryFn: async () => (await getCreditRoles()).data,
    staleTime: Infinity,
  })
}

export function useCompanyRoles() {
  return useQuery({
    queryKey: ['film-roles', 'company'],
    queryFn: async () => (await getCompanyRoles()).data,
    staleTime: Infinity,
  })
}

function useRefreshFilm(filmId: string | undefined) {
  const qc = useQueryClient()
  return async () => {
    // ['film', id] is a prefix of ['film', id, 'credits'], so this covers both.
    await qc.invalidateQueries({ queryKey: ['film', filmId] })
    await qc.invalidateQueries({ queryKey: ['films'] })
  }
}

export function useAddFilmCredit(filmId: string | undefined) {
  const refresh = useRefreshFilm(filmId)
  return useMutation({
    mutationFn: (body: { partyId: string; roleId: string }) => addFilmCredit(filmId!, body),
    onSuccess: refresh,
  })
}

export function useRemoveFilmCredit(filmId: string | undefined) {
  const refresh = useRefreshFilm(filmId)
  return useMutation({
    mutationFn: (creditId: string) => removeFilmCredit(filmId!, creditId),
    onSuccess: refresh,
  })
}

export function useAddFilmCompany(filmId: string | undefined) {
  const refresh = useRefreshFilm(filmId)
  return useMutation({
    mutationFn: (body: { partyId: string; roleId: string; countryCode?: string }) => addFilmCompany(filmId!, body),
    onSuccess: refresh,
  })
}

export function useRemoveFilmCompany(filmId: string | undefined) {
  const refresh = useRefreshFilm(filmId)
  return useMutation({
    mutationFn: (relId: string) => removeFilmCompany(relId),
    onSuccess: refresh,
  })
}

export function useUpdateFilmCompany(filmId: string | undefined) {
  const refresh = useRefreshFilm(filmId)
  return useMutation({
    mutationFn: (v: { relId: string; body: { releaseDate?: string; rightsType?: string; note?: string } }) => updateFilmCompany(v.relId, v.body),
    onSuccess: refresh,
  })
}

/** The language list of the Film tab; ticking saves at once, as in the 4D mask. */
export function useFilmLanguages(filmId: string | undefined) {
  return useQuery({
    queryKey: ['film', filmId, 'languages'],
    queryFn: () => getFilmLanguages(filmId!),
    enabled: !!filmId,
  })
}

export function useSetFilmLanguages(filmId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (languageIds: string[]) => setFilmLanguages(filmId!, languageIds),
    // The tick shows at once; the answer is the list as stored and replaces
    // it, and a refused write reads the list again.
    onMutate: (languageIds) => {
      qc.setQueryData<FilmLanguage[]>(['film', filmId, 'languages'], (list) =>
        list?.map((l) => ({ ...l, checked: languageIds.includes(l.id) })),
      )
    },
    onSuccess: (list) => qc.setQueryData(['film', filmId, 'languages'], list),
    onError: () => qc.invalidateQueries({ queryKey: ['film', filmId, 'languages'] }),
  })
}

/** The "Web" tick of a credit on the Web tab; saves at once, as in the 4D mask. */
export function useSetFilmCreditWeb(filmId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { creditId: string; webVisible: boolean }) => setFilmCreditWeb(filmId!, v.creditId, v.webVisible),
    onSuccess: (res) => qc.setQueryData(['film', filmId, 'credits'], res.data),
  })
}
