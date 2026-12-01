import { test, expect, type Page } from '@playwright/test'

/**
 * Film page: the tabs of the 4D mask (FM_Filme) - Film, Web, Material,
 * Festivals - for viewing and editing alike. The "Legacy" tab of 4D is left
 * out on purpose.
 *
 * Read-only: edit mode is opened and left with Cancel, nothing is saved.
 */

/** A film with festival entries, so the Festivals tab has rows to show. */
async function openFilmWithItinerary(page: Page) {
  await page.goto('/films')
  await expect(page.getByRole('heading', { name: 'Films' })).toBeVisible()
  const token = await page.evaluate(() => localStorage.getItem('austrianfilms_token'))
  const headers = { Authorization: `Bearer ${token}` }
  const res = await page.request.get('/api/v1/itineraries?status=Confirmed&limit=1', { headers })
  const title = ((await res.json()) as { data: { film: string }[] }).data[0].film
  const found = await page.request.get(`/api/v1/fmfilms?q=${encodeURIComponent(title)}&limit=1`, { headers })
  const id = ((await found.json()) as { data: { id: string }[] }).data[0].id
  // What the tab has to show, read from the API directly.
  const own = await page.request.get(`/api/v1/itineraries?filmId=${id}&limit=1`, { headers })
  const total = ((await own.json()) as { pagination: { total: number } }).pagination.total
  await page.goto(`/films/${id}`)
  await expect(page.getByRole('tab', { name: 'Film', exact: true })).toBeVisible({ timeout: 30_000 })
  return { id, total }
}

test('the film page has the four tabs of the 4D mask, and no Legacy tab', async ({ page }) => {
  await openFilmWithItinerary(page)
  expect(await page.getByRole('tab').allTextContents()).toEqual(['Film', 'Web', 'Material', 'Festivals'])
  await expect(page.getByRole('tab', { name: 'Film', exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByText('Legacy data')).toHaveCount(0)
})

test('the Festivals tab lists the itinerary of this film only', async ({ page }) => {
  const { total } = await openFilmWithItinerary(page)
  expect(total).toBeGreaterThan(0)
  // Counter-check: the filter narrows - the whole table holds more rows than this film.
  const token = await page.evaluate(() => localStorage.getItem('austrianfilms_token'))
  const all = await page.request.get('/api/v1/itineraries?limit=1', { headers: { Authorization: `Bearer ${token}` } })
  expect(((await all.json()) as { pagination: { total: number } }).pagination.total).toBeGreaterThan(total)

  await page.getByRole('tab', { name: 'Festivals' }).click()
  const table = page.getByRole('table', { name: 'Itinerary' })
  await expect(table).toBeVisible({ timeout: 30_000 })
  await expect(table.locator('tbody tr')).toHaveCount(Math.min(total, 500))
  await expect(page.getByRole('heading', { name: `Itinerary (${total})` })).toBeVisible()
})

test('Web and Material show their blocks', async ({ page }) => {
  await openFilmWithItinerary(page)
  await page.getByRole('tab', { name: 'Web' }).click()
  await expect(page.getByText('Who may see this film')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Film list on the website' })).toBeVisible()
  await page.getByRole('tab', { name: 'Material' }).click()
  await expect(page.getByRole('heading', { name: /^Images/ })).toBeVisible()
})

test('the tab stays when editing starts and ends; the removed fields are gone', async ({ page }) => {
  await openFilmWithItinerary(page)
  await page.getByRole('tab', { name: 'Web' }).click()
  await page.getByRole('button', { name: 'Edit' }).click()
  await expect(page.getByText('Editing film')).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Web' })).toHaveAttribute('aria-selected', 'true')

  await page.getByRole('tab', { name: 'Film', exact: true }).click()
  // Control: the form is there ...
  await expect(page.getByLabel('Original title')).toBeVisible()
  // ... and the fields that have no place in the 4D mask are not.
  for (const label of ['Category', 'Format', 'Supervision', 'Original language']) {
    await expect(page.getByText(label, { exact: true })).toHaveCount(0)
  }
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByText('Editing film')).toHaveCount(0)
  await expect(page.getByRole('tab', { name: 'Film', exact: true })).toHaveAttribute('aria-selected', 'true')
})

test('the film list offers neither Contact nor Category', async ({ page }) => {
  await page.goto('/films')
  await expect(page.getByRole('row').nth(1)).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Columns' }).click()
  // Control: the picker is open and lists an extra column.
  await expect(page.getByLabel('English title')).toBeVisible()
  await expect(page.getByLabel('Contact')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.getByRole('row').nth(1).click()
  const detail = page.getByTestId('row-inline-detail')
  await expect(detail.getByText('Production', { exact: true })).toBeVisible()
  await expect(detail.getByText('Category', { exact: true })).toHaveCount(0)
  await expect(detail.getByText('Contact', { exact: true })).toHaveCount(0)
})

test('the Film tab follows the 4D mask: titles, genre, AF status rows, premieres, supported', async ({ page }) => {
  await openFilmWithItinerary(page)
  for (const block of ['Genre', 'Links', 'AF Status', 'Premieres and release', 'Supported']) {
    await expect(page.getByRole('heading', { name: block, exact: true })).toBeVisible()
  }
  // The status rows of the mask, in its order; nothing can be changed while viewing.
  const status = page.getByRole('radiogroup', { name: 'AF status' })
  expect(await status.getByRole('radio').count()).toBe(6)
  expect((await status.locator('label').allTextContents()).filter((t) => t !== 'WS')).toEqual([
    'Pending',
    'Basic Service',
    'Full Service',
    'Basic Service Out',
    'Full Service Out',
    'No',
  ])
  await expect(status.getByRole('radio').first()).toBeDisabled()

  await page.getByRole('button', { name: 'Edit' }).click()
  // Editing: the same rows as inputs, plus "No status" to take a status back.
  await expect(status.getByRole('radio')).toHaveCount(7)
  await expect(status.getByRole('radio').first()).toBeEnabled()
  await expect(page.getByLabel('German title')).toBeVisible()
  await expect(page.getByLabel('Full Service date')).toHaveAttribute('type', 'date')
  await page.getByRole('button', { name: 'Cancel' }).click()
})
