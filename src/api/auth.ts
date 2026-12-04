import { apiFetch } from '@softfact/api4d-react'
import type { AuthUser, LoginSuccess } from '@softfact/api4d-react'

// AustrianFilms auth endpoints. The shared lib/api4d handles refresh +
// Bearer attachment + ApiError parsing — these functions only declare the
// shape of each request/response pair.
export interface LoginPayload {
  username: string
  password: string
}

// Second factor: when the user has one, /auth/login answers 202 with these
// fields and no token; the code then goes to /auth/verify-otp with mfa_token.
export interface MfaChallenge {
  mfaRequired: true
  mfa_token: string
  channel?: string
  expires_in?: number
}

export type LoginResult = LoginSuccess | MfaChallenge

export function isMfaChallenge(r: LoginResult): r is MfaChallenge {
  return 'mfaRequired' in r && r.mfaRequired === true
}

// skipAuth: login and verify-otp are pre-session, so a 401 is a normal "wrong
// credentials / wrong code" answer and not an expired session. Without it the
// shared client treats the 401 as a dead session, attempts a silent refresh
// and then force-logs-out — which hard-redirects to /login and wipes the
// error message before the user ever sees why the sign-in failed.
export function login(payload: LoginPayload): Promise<LoginResult> {
  return apiFetch<LoginResult>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
  })
}

export function verifyOtp(mfaToken: string, code: string): Promise<LoginSuccess> {
  return apiFetch<LoginSuccess>('/auth/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ mfa_token: mfaToken, code }),
    skipAuth: true,
  })
}

export async function logout(refreshToken?: string): Promise<void> {
  await apiFetch<void>('/auth/logout', {
    method: 'POST',
    body: JSON.stringify(refreshToken ? { refresh_token: refreshToken } : {}),
  })
}

interface MeResponse {
  user: AuthUser
}

// /auth/me wraps the user object: { user: {...} } — unwrap it so callers
// get a flat AuthUser.
export async function me(): Promise<AuthUser> {
  const r = await apiFetch<MeResponse>('/auth/me')
  return r.user
}
