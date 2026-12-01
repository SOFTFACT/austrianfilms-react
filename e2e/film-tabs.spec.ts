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
  // No record id in the expanded row: the UUID tells the user nothing.
  await expect(detail.getByText('ID', { exact: true })).toHaveCount(0)
  await expect(detail.getByText(/\b[0-9A-F]{32}\b/)).toHaveCount(0)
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

test('the Film tab lists the languages and the distributors of the film', async ({ page }) => {
  await page.goto('/films')
  await expect(page.getByRole('heading', { name: 'Films' })).toBeVisible()
  const token = await page.evaluate(() => localStorage.getItem('austrianfilms_token'))
  const headers = { Authorization: `Bearer ${token}` }
  // A film with a distributor, and what the API says about it.
  const rels = await page.request.get('/api/v1/film-contact-rels?role=DISTRIBUTOR&limit=1', { headers })
  const id = ((await rels.json()) as { data: { film_id: string }[] }).data[0].film_id
  const film = (await (await page.request.get(`/api/v1/fmfilms/${id}`, { headers })).json()) as {
    productionCompanies: { roleName: string }[]
  }
  const expected = film.productionCompanies.filter((c) => c.roleName === 'Distributor').length
  expect(expected).toBeGreaterThan(0)
  const languages = ((await (await page.request.get(`/api/v1/fmfilms/${id}:languages`, { headers })).json()) as { data: unknown[] }).data

  await page.goto(`/films/${id}`)
  const table = page.getByRole('table', { name: 'Distributors' })
  await expect(table).toBeVisible({ timeout: 30_000 })
  expect(await table.getByRole('columnheader').allTextContents()).toEqual([
    'ISO',
    'Country',
    'Distributor',
    'Rights',
    'Release Date',
    'Web',
    'Note',
  ])
  await expect(table.locator('tbody tr')).toHaveCount(expected)
  await expect(page.getByRole('heading', { name: 'Language', exact: true })).toBeVisible()

  // Editing: every language with its tick, and the rows of the table as inputs.
  await page.getByRole('button', { name: 'Edit' }).click()
  await expect(page.getByRole('list', { name: 'Languages' }).getByRole('checkbox')).toHaveCount(languages.length)
  await expect(table.locator('tbody tr').first().getByRole('combobox')).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
})

test('the Web tab: status, window, film list, minutes, IMDB and the web ticks of the credits', async ({ page }) => {
  const { id } = await openFilmWithItinerary(page)
  const token = await page.evaluate(() => localStorage.getItem('austrianfilms_token'))
  const credits = (
    (await (await page.request.get(`/api/v1/fmfilms/${id}:credits`, { headers: { Authorization: `Bearer ${token}` } })).json()) as {
      data: { webVisible: boolean }[]
    }
  ).data

  await page.getByRole('tab', { name: 'Web' }).click()
  const status = page.getByRole('radiogroup', { name: 'Who may see this film' })
  expect(await status.locator('label').allTextContents()).toEqual(['Hidden (editors see a preview)', 'Public'])
  const lists = page.getByRole('radiogroup', { name: 'Film list on the website' })
  expect(await lists.locator('label').allTextContents()).toEqual(['Not in a list', 'Coming Soon', 'New Films', 'Archive'])
  // Exactly one of each is chosen, and nothing can be changed while viewing.
  await expect(status.getByRole('radio', { checked: true })).toHaveCount(1)
  await expect(lists.getByRole('radio', { checked: true })).toHaveCount(1)
  await expect(lists.getByRole('radio').first()).toBeDisabled()
  if (credits.length > 0) {
    const ticks = page.getByRole('table', { name: 'Credits on the website' }).getByRole('checkbox')
    await expect(ticks).toHaveCount(credits.length)
    await expect(page.getByRole('table', { name: 'Credits on the website' }).getByRole('checkbox', { checked: true })).toHaveCount(
      credits.filter((c) => c.webVisible).length,
    )
    await expect(ticks.first()).toBeDisabled()
  }

  await page.getByRole('button', { name: 'Edit' }).click()
  await expect(lists.getByRole('radio').first()).toBeEnabled()
  await expect(page.getByLabel('Public from')).toHaveAttribute('type', 'date')
  await expect(page.getByLabel('IMDB')).toBeVisible()
  await expect(page.getByLabel('Minutes')).toBeVisible()
  // Minutes are a field of the Web tab, as in the 4D mask - not of the Film tab.
  await page.getByRole('tab', { name: 'Film', exact: true }).click()
  await expect(page.getByLabel('Original title')).toBeVisible()
  await expect(page.getByLabel('Minutes')).toHaveCount(0)
  await page.getByRole('button', { name: 'Cancel' }).click()
})

test('the Material tab: images with credit and alternative text, International Press, downloads', async ({ page }) => {
  await page.goto('/films')
  await expect(page.getByRole('heading', { name: 'Films' })).toBeVisible()
  const token = await page.evaluate(() => localStorage.getItem('austrianfilms_token'))
  const headers = { Authorization: `Bearer ${token}` }
  // A film with images: the first of the current films that has some.
  const films = (
    (await (await page.request.get('/api/v1/fmfilms?actualOnly=true&limit=20', { headers })).json()) as { data: { id: string }[] }
  ).data
  let id = ''
  let images = 0
  for (const f of films) {
    images = ((await (await page.request.get(`/api/v1/film-images?fm_filme_id=${f.id}`, { headers })).json()) as { data: unknown[] }).data
      .length
    if (images > 0) {
      id = f.id
      break
    }
  }
  expect(id, 'no film with images among the first 20').not.toBe('')
  const downloads = ((await (await page.request.get(`/api/v1/fmfilms/${id}:downloads`, { headers })).json()) as { data: unknown[] }).data
    .length

  await page.goto(`/films/${id}`)
  await page.getByRole('tab', { name: 'Material' }).click()
  const list = page.getByRole('list', { name: 'Images' })
  await expect(list.getByRole('listitem')).toHaveCount(images, { timeout: 30_000 })
  await expect(page.getByRole('heading', { name: 'International Press' })).toBeVisible()
  await expect(page.getByRole('heading', { name: `Downloads (${downloads})` })).toBeVisible()
  // Viewing: nothing to change.
  await expect(page.getByLabel('Add images')).toHaveCount(0)
  await expect(page.getByLabel('Credit of image 1')).toHaveCount(0)

  // Editing: every image with its controls, the press text as a field. Nothing is clicked.
  await page.getByRole('button', { name: 'Edit' }).click()
  await expect(page.getByLabel('Add images')).toHaveCount(1)
  await expect(page.getByLabel('Credit of image 1')).toBeVisible()
  await expect(page.getByLabel('Alternative text of image 1')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Move image 1 forward' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Remove image 1' })).toBeEnabled()
  await expect(page.getByLabel('International Press')).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
})

test('the Festivals tab while editing: every row with status, premiere marks, section and remove', async ({ page }) => {
  const { total } = await openFilmWithItinerary(page)
  await page.getByRole('tab', { name: 'Festivals' }).click()
  const table = page.getByRole('table', { name: 'Itinerary' })
  await expect(table).toBeVisible({ timeout: 30_000 })
  const shown = Math.min(total, 500)
  // Viewing: no controls.
  await expect(page.getByRole('button', { name: 'Add festival' })).toHaveCount(0)
  await expect(table.getByRole('combobox')).toHaveCount(0)
  await expect(table.getByRole('columnheader', { name: 'Premiere' })).toBeVisible()

  await expect(table.getByRole('columnheader', { name: 'Screening Fee' })).toBeVisible()
  await expect(table.getByRole('columnheader', { name: 'Σ ToDo' })).toBeVisible()
  await expect(table.getByRole('textbox')).toHaveCount(0)

  // Editing: one status list, three premiere ticks plus Done, section and screening fee,
  // and a remove button per row. Nothing is clicked.
  await page.getByRole('button', { name: 'Edit' }).click()
  await expect(page.getByRole('button', { name: 'Add festival' })).toBeVisible()
  await expect(table.getByRole('combobox')).toHaveCount(shown)
  await expect(table.getByRole('checkbox')).toHaveCount(shown * 4)
  await expect(table.getByRole('textbox')).toHaveCount(shown * 2)
  // no blank after "at": a row whose festival has no name is labelled "Done at" only
  await expect(table.getByRole('checkbox', { name: /^Done at/ })).toHaveCount(shown)
  await expect(table.getByRole('button', { name: /^Remove the entry/ })).toHaveCount(shown)
  // The dialog opens with this film fixed, and closes without saving.
  await page.getByRole('button', { name: 'Add festival' }).click()
  const dialog = page.getByRole('dialog', { name: 'New itinerary' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByPlaceholder('Search film…')).toHaveCount(0)
  await expect(dialog.getByPlaceholder('Search festival…')).toBeVisible()
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(dialog).toHaveCount(0)
  await page.getByRole('button', { name: 'Cancel' }).click()
})
