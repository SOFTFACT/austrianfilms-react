import { test, expect, type Page } from '@playwright/test'

/**
 * Detail page of one itinerary entry (/itineraries/:id), after the detail
 * page of the 4D mask FM_itinerary.
 *
 * Read-only: edit mode is opened and left again, nothing is changed.
 */

interface Entry {
  id: string
  film: string
  statusExtern: string
  history: { statusInfo: string; user: string }[]
  screenings: { location: string }[]
}

async function api<T>(page: Page, path: string): Promise<T> {
  const token = await page.evaluate(() => localStorage.getItem('austrianfilms_token'))
  const res = await page.request.get(`/api/v1${path}`, { headers: { Authorization: `Bearer ${token}` } })
  expect(res.status()).toBe(200)
  return (await res.json()) as T
}

/** A confirmed entry, read from the API, and what its page has to show. */
async function openEntry(page: Page): Promise<Entry> {
  await page.goto('/itineraries')
  await expect(page.getByRole('heading', { name: 'Itineraries' })).toBeVisible()
  const list = await api<{ data: { id: string }[] }>(page, '/itineraries?status=Confirmed&limit=1')
  const entry = await api<Entry>(page, `/itineraries/${list.data[0].id}`)
  await page.goto(`/itineraries/${entry.id}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(new RegExp(entry.film.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), {
    timeout: 30_000,
  })
  return entry
}

test('the entry page shows film, festival, the entry and its history', async ({ page }) => {
  const entry = await openEntry(page)
  for (const title of ['Film', 'Festival', 'Entry']) {
    await expect(page.getByRole('heading', { level: 2, name: title, exact: true })).toBeVisible()
  }
  // Counter-check that the API has lines at all: a confirmed entry carries its status line.
  expect(entry.history.length).toBeGreaterThan(0)
  await expect(page.getByRole('table', { name: 'History' }).locator('tbody tr')).toHaveCount(entry.history.length)
  await expect(page.getByRole('heading', { level: 2, name: `History (${entry.history.length})` })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: `Screenings (${entry.screenings.length})` })).toBeVisible()
})

test('the fields of the entry become controls in edit mode and plain text again after', async ({ page }) => {
  const entry = await openEntry(page)
  await expect(page.getByLabel('External Status')).toHaveCount(0)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await expect(page.getByLabel('External Status')).toHaveValue(entry.statusExtern)
  for (const label of ['Section', 'Screening Fee', 'Screening Fee Value', 'Screening Material', 'Checked Awards']) {
    await expect(page.getByLabel(label, { exact: true })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Done editing' }).click()
  await expect(page.getByLabel('External Status')).toHaveCount(0)
})

test('an expanded row of the list opens its entry page', async ({ page }) => {
  await page.goto('/itineraries')
  await expect(page.getByRole('heading', { name: 'Itineraries' })).toBeVisible()
  const first = page.getByRole('row').nth(1)
  await first.click()
  await page.getByRole('button', { name: 'Open entry' }).click()
  await expect(page).toHaveURL(/\/itineraries\/[0-9A-F]{32}$/i)
  await expect(page.getByRole('heading', { level: 2, name: 'Entry', exact: true })).toBeVisible({ timeout: 30_000 })
})

test('an unknown id says so', async ({ page }) => {
  await page.goto('/itineraries/00000000000000000000000000000000')
  await expect(page.getByText('Itinerary entry not found.')).toBeVisible({ timeout: 30_000 })
})
