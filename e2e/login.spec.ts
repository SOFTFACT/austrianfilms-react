import { test, expect } from '@playwright/test'

/**
 * Login flow — the one spec that must NOT reuse the saved session, so it
 * starts from a blank storage state and drives the real form.
 *
 * Covers both ways a user reaches /login and gets sent back:
 *  - cold load of a protected deep link → ProtectedRoute's router state.from
 *  - mid-session expiry → REDIRECT_AFTER_LOGIN_KEY in sessionStorage, which
 *    survives the hard redirect that drops router state (api4d/client.ts)
 */
test.use({ storageState: { cookies: [], origins: [] } })

const USER = process.env.E2E_USER ?? 'Designer'
const PASSWORD = process.env.E2E_PASSWORD ?? 'gulp'

async function signIn(page: import('@playwright/test').Page, password: string) {
  await page.getByLabel('Username').fill(USER)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

test('a protected route bounces to the login form', async ({ page }) => {
  await page.goto('/films')

  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByText('Backoffice — please sign in.')).toBeVisible()
})

test('valid credentials land on the dashboard', async ({ page }) => {
  await page.goto('/login')
  await signIn(page, PASSWORD)

  await expect(page.getByRole('heading', { name: 'Welcome to Austrian Films' })).toBeVisible()
  await expect(page).toHaveURL(/localhost:5181\/?$/)
})

test('a wrong password surfaces the server message and stays on the form', async ({ page }) => {
  await page.goto('/login')
  await signIn(page, 'definitely-wrong')

  // The page renders the RFC 7807 `detail` from the backend verbatim.
  await expect(page.getByText('Invalid username or password.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
})

test('after login the user returns to the deep link they asked for', async ({ page }) => {
  await page.goto('/festivals')
  await expect(page).toHaveURL(/\/login$/)

  await signIn(page, PASSWORD)

  await expect(page).toHaveURL(/\/festivals$/)
  await expect(page.getByRole('heading', { name: 'Festivals' })).toBeVisible()
})

test('a stashed redirect path (mid-session expiry) wins over the dashboard', async ({ page }) => {
  // Simulate what forceLogout leaves behind when a session dies mid-session:
  // router state is gone, only sessionStorage carries the return path.
  await page.goto('/login')
  // forceLogout stores window.location.pathname; LoginPage hands it to the
  // router (via lib/base.ts, which would strip a path prefix).
  await page.evaluate(() => sessionStorage.setItem('api4d_redirect_after_login', '/parties'))
  await page.reload()

  await signIn(page, PASSWORD)

  await expect(page).toHaveURL(/\/parties$/)
  await expect(page.getByRole('heading', { name: 'Contacts' })).toBeVisible()
  // Consumed on read — a later login must not be hijacked by a stale value.
  expect(await page.evaluate(() => sessionStorage.getItem('api4d_redirect_after_login'))).toBeNull()
})

/**
 * Second factor. The local backend has no user with a second factor yet, so
 * the 202 answer of /auth/login is put in front of the real one here: the
 * real login runs, its token is held back, and /auth/verify-otp hands it out
 * for the code 123456 only. What is measured is the form, not the backend.
 */
test.describe('second factor', () => {
  let loginRequests = 0

  test.beforeEach(async ({ page }) => {
    let held = ''
    loginRequests = 0
    await page.route('**/api/v1/auth/login', async (route) => {
      loginRequests += 1
      const real = await route.fetch()
      if (real.status() !== 200) return route.fulfill({ response: real })
      held = await real.text()
      await route.fulfill({
        status: 202,
        contentType: 'application/json',
        body: JSON.stringify({ mfaRequired: true, mfa_token: 'e2e', channel: 'email', expires_in: 300 }),
      })
    })
    await page.route('**/api/v1/auth/verify-otp', async (route) => {
      const sent = route.request().postDataJSON() as { mfa_token: string; code: string }
      if (sent.mfa_token === 'e2e' && sent.code === '123456') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: held })
      }
      await route.fulfill({
        status: 401,
        contentType: 'application/problem+json',
        body: JSON.stringify({ title: 'Unauthorized', status: 401, detail: 'Invalid code. 4 attempt(s) left.' }),
      })
    })
  })

  test('a 202 from the login asks for the code instead of entering the app', async ({ page }) => {
    await page.goto('/login')
    await signIn(page, PASSWORD)

    await expect(page.getByText('We sent a confirmation code')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Confirm code' })).toBeDisabled()
    await expect(page).toHaveURL(/\/login$/)
  })

  test('a wrong code shows the server message and empties the boxes', async ({ page }) => {
    await page.goto('/login')
    await signIn(page, PASSWORD)
    await page.locator('input[inputmode="numeric"]').first().click()
    await page.keyboard.type('999999')

    await expect(page.getByText('Invalid code. 4 attempt(s) left.')).toBeVisible()
    await expect(page.locator('input[inputmode="numeric"]').first()).toHaveValue('')
    await expect(page).toHaveURL(/\/login$/)
  })

  test('the right code enters the app', async ({ page }) => {
    await page.goto('/login')
    await signIn(page, PASSWORD)
    await page.locator('input[inputmode="numeric"]').first().click()
    await page.keyboard.type('123456')

    await expect(page.getByRole('heading', { name: 'Welcome to Austrian Films' })).toBeVisible()
  })

  test('"Back to sign-in" returns to the password form', async ({ page }) => {
    await page.goto('/login')
    await signIn(page, PASSWORD)
    await page.getByRole('button', { name: 'Back to sign-in' }).click()

    await expect(page.getByLabel('Password')).toBeVisible()
    // Going back must not send the sign-in again (it did, before the two
    // forms had keys).
    await page.waitForTimeout(500)
    expect(loginRequests).toBe(1)
  })
})
