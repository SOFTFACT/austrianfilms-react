import { useState, type FormEvent } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth, ApiError, REDIRECT_AFTER_LOGIN_KEY, type LoginSuccess } from '@softfact/api4d-react'
import { stripBase } from '@/lib/base'
import { login as apiLogin, verifyOtp as apiVerifyOtp, isMfaChallenge, me as apiMe } from '../api/auth'
import { OtpInput } from './OtpInput'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login: setAuth } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // Second factor: set when /auth/login answered 202 instead of a token.
  const [mfaToken, setMfaToken] = useState<string | null>(null)
  const [code, setCode] = useState('')

  // Where to go after a successful login. Priority:
  //   1. sessionStorage (set by forceLogout on a mid-session expiry — survives
  //      the hard redirect that drops Router state). Read once and consumed.
  //   2. Router state.from (set on a cold-load bounce).
  //   3. the dashboard.
  const [from] = useState<string>(() => {
    try {
      const stashed = sessionStorage.getItem(REDIRECT_AFTER_LOGIN_KEY)
      if (stashed) {
        sessionStorage.removeItem(REDIRECT_AFTER_LOGIN_KEY)
        // forceLogout stores window.location.pathname, which would carry a
        // path prefix; navigate() adds the router basename again, so strip it.
        return stripBase(stashed)
      }
    } catch {
      /* sessionStorage unavailable — fall through */
    }
    return (location.state as { from?: string })?.from || '/'
  })

  // Store the session and enter the app. The login and verify-otp payloads
  // carry {id, username, role} but no `groups`, and the role is the
  // pre-resolver default — only /auth/me runs the host's group resolver.
  // Store the session first (apiFetch reads the bearer token from storage),
  // then replace the user with the resolved one, so any group-aware UI sees
  // the real membership instead of nothing.
  async function completeLogin(r: LoginSuccess) {
    const expAt = r.expires_in ? new Date(Date.now() + r.expires_in * 1000).toISOString() : null
    setAuth(r.token, r.user, expAt, r.refresh_token)
    try {
      setAuth(r.token, await apiMe(), expAt, r.refresh_token)
    } catch {
      /* /auth/me unreachable — keep the login payload; the backend still gates */
    }
    navigate(from, { replace: true })
  }

  function errorText(err: unknown): string {
    return err instanceof ApiError
      ? (err.problem.detail ?? err.problem.title ?? 'Sign-in failed')
      : 'Server not available'
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const r = await apiLogin({ username, password })
      if (isMfaChallenge(r)) {
        setCode('')
        setMfaToken(r.mfa_token)
      } else {
        await completeLogin(r)
      }
    } catch (err) {
      setError(errorText(err))
    } finally {
      setLoading(false)
    }
  }

  async function submitCode(fullCode: string) {
    if (loading || mfaToken === null) return
    setError(null)
    setLoading(true)
    try {
      await completeLogin(await apiVerifyOtp(mfaToken, fullCode))
    } catch (err) {
      setError(errorText(err))
      setCode('') // empty boxes, focus back on the first one
    } finally {
      setLoading(false)
    }
  }

  function backToCredentials() {
    setMfaToken(null)
    setCode('')
    setError(null)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-accent px-4">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-foreground">Austrian Films</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {mfaToken === null
            ? 'Backoffice — please sign in.'
            : 'We sent a confirmation code to your e-mail address. Please enter it.'}
        </p>

        {mfaToken !== null ? (
          // The keys keep React from reusing one form's nodes for the other:
          // without them "Back to sign-in" turned into the submit button of
          // the password form while its click was still running, and the
          // sign-in was sent a second time.
          <form
            key="code"
            onSubmit={(e) => {
              e.preventDefault()
              void submitCode(code)
            }}
            className="mt-6 space-y-4"
          >
            <OtpInput value={code} onChange={setCode} onComplete={submitCode} disabled={loading} />

            {error && (
              <div className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>
            )}

            <button
              type="submit"
              disabled={loading || code.length < 6}
              className="w-full rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {loading ? 'Checking…' : 'Confirm code'}
            </button>

            <button
              type="button"
              onClick={backToCredentials}
              className="w-full rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              Back to sign-in
            </button>
          </form>
        ) : (
        <form key="credentials" onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="username" className="block text-sm font-medium text-muted-foreground">
              Username
            </label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoFocus
              required
              className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-ring focus:ring-1 focus:ring-ring"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-muted-foreground">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-ring focus:ring-1 focus:ring-ring"
            />
          </div>

          {error && (
            <div className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        )}
      </div>
    </div>
  )
}
