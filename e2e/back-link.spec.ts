import { test, expect } from '@playwright/test'

/**
 * Back link of the detail pages: it returns to the page the user came from,
 * not always to the list of its own area.
 *
 * Read-only: nothing here creates or changes a record.
 */

test('film -> contact -> Back lands on the film again', async ({ page }) => {
  await page.goto('/films')
  await expect(page.getByRole('row').first()).toBeVisible({ timeout: 30_000 })

  // Find a film that links to a contact: open rows until one shows such a link.
  const token = await page.evaluate(() => localStorage.getItem('austrianfilms_token'))
  const res = await page.request.get('/api/v1/fmfilms?actualOnly=true&limit=20', {
    headers: { Authorization: `Bearer ${token}` },
  })
  const films = ((await res.json()) as { data: { id: string }[] }).data
  expect(films.length).toBeGreaterThan(0)

  const partyLink = page.locator('main a[href^="/parties/"]').first()
  let filmUrl = ''
  for (const f of films) {
    // In-app navigation, so that the film page has a page behind it.
    await page.evaluate((id) => {
      window.history.pushState({ ...window.history.state, idx: (window.history.state?.idx ?? 0) + 1 }, '', `/films/${id}`)
      window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state }))
    }, f.id)
    await expect(page).toHaveURL(new RegExp(`/films/${f.id}$`))
    try {
      await partyLink.waitFor({ state: 'visible', timeout: 5_000 })
      filmUrl = page.url()
      break
    } catch {
      /* this film has no linked contact - try the next one */
    }
  }
  expect(filmUrl, 'no film with a linked contact among the first 20').not.toBe('')

  await partyLink.click()
  await expect(page).toHaveURL(/\/parties\/[^/]+$/)

  await page.getByRole('link', { name: 'Back', exact: true }).click()
  await expect(page).toHaveURL(filmUrl)
})

test('a detail page opened directly falls back to its list', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Welcome to Austrian Films' })).toBeVisible()
  const token = await page.evaluate(() => localStorage.getItem('austrianfilms_token'))
  const res = await page.request.get('/api/v1/fmfilms?limit=1', { headers: { Authorization: `Bearer ${token}` } })
  const id = ((await res.json()) as { data: { id: string }[] }).data[0].id

  // A fresh load: no page of this app lies behind it.
  await page.goto(`/films/${id}`)
  await page.getByRole('link', { name: 'Back to films' }).click()
  await expect(page).toHaveURL(/\/films$/)
})
