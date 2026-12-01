import { test, expect, type Page } from '@playwright/test'

/**
 * The list table of films, festivals and itineraries (DataTable): its own
 * scroll box with the column header pinned, sideways scrolling instead of
 * dropped columns, the column picker.
 *
 * Read-only: nothing here creates or changes a record. The column choice is
 * kept in the browser profile of the test only.
 */

// Playwright starts headless Chromium with --hide-scrollbars, which gives
// every scroll bar the size 0, a styled one included. Without the flag the
// browser draws bars as a user's browser does. Launch options force a new
// worker, so they are set for the whole file and not in a describe group.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })

const box = (page: Page) => page.getByTestId('table-scroll')
const headers = (page: Page) => page.getByRole('columnheader')
const dataRows = (page: Page) => page.getByRole('row').filter({ has: page.getByRole('cell') })

async function open(page: Page, path: string, heading: string) {
  await page.goto(path)
  await expect(page.getByRole('heading', { name: heading })).toBeVisible()
  await expect(dataRows(page).first()).toBeVisible({ timeout: 30_000 })
}

test('the table scrolls in its own box, the app frame stays put', async ({ page }) => {
  await open(page, '/films', 'Films')
  const b = await box(page).evaluate((el) => ({ scroll: el.scrollHeight, client: el.clientHeight }))
  expect(b.scroll).toBeGreaterThan(b.client)
  const frame = await page.getByTestId('app-scroll').evaluate((el) => el.scrollHeight - el.clientHeight)
  expect(frame).toBeLessThanOrEqual(1)
})

test('the column header stays at the top of the box while the rows scroll', async ({ page }) => {
  await open(page, '/festivals', 'Festivals')
  await box(page).evaluate((el) => el.scrollTo(0, 800))
  expect(await box(page).evaluate((el) => el.scrollTop)).toBe(800)
  const gap = await box(page).evaluate((el) =>
    Math.round(el.querySelector('[role="columnheader"]')!.closest('[role="row"]')!.getBoundingClientRect().top - el.getBoundingClientRect().top),
  )
  expect(gap).toBeLessThanOrEqual(8)
  expect(gap).toBeGreaterThanOrEqual(0)
})

test('scrolling the box to the end requests the next page', async ({ page }) => {
  await open(page, '/itineraries', 'Itineraries')
  const nextPage = page.waitForRequest(
    (r) => r.url().includes('/api/v1/itineraries') && /offset=(?!0\b)\d+/.test(r.url()),
    { timeout: 30_000 },
  )
  await box(page).evaluate((el) => el.scrollTo(0, el.scrollHeight))
  await nextPage
})

test('back navigation returns to the row the list was left at', async ({ page }) => {
  await open(page, '/films', 'Films')
  await box(page).evaluate((el) => el.scrollTo(0, 800))
  // Let the position be recorded before leaving.
  await page.waitForTimeout(150)
  await page.getByRole('link', { name: 'Festivals' }).first().click()
  await expect(page.getByRole('heading', { name: 'Festivals' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Films' })).toBeVisible()
  await expect.poll(() => box(page).evaluate((el) => el.scrollTop), { timeout: 15_000 }).toBe(800)
})

test.describe('narrow window', () => {
  test.use({ viewport: { width: 1280, height: 720 } })

  test('the festival list keeps all sixteen columns and scrolls sideways', async ({ page }) => {
    await open(page, '/festivals', 'Festivals')
    // Country (with the flag), 14 more of the 4D list, and the chevron column.
    await expect(headers(page)).toHaveCount(16)
    for (const name of ['Website', 'F. Deadline']) {
      await expect(page.getByRole('columnheader', { name, exact: true })).toHaveCount(1)
    }
    const b = await box(page).evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }))
    expect(b.scroll).toBeGreaterThan(b.client)
    await box(page).evaluate((el) => el.scrollTo(el.scrollWidth, 0))
    await expect(page.getByRole('columnheader', { name: 'Website', exact: true })).toBeInViewport()
    // The page itself still does not pan sideways.
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  })
})

test('the column picker hides a column and remembers it', async ({ page }) => {
  await open(page, '/festivals', 'Festivals')
  const website = page.getByRole('columnheader', { name: 'Website', exact: true })
  await expect(website).toHaveCount(1)

  await page.getByRole('button', { name: 'Columns' }).click()
  await page.getByRole('checkbox', { name: 'Website' }).uncheck()
  await expect(website).toHaveCount(0)
  // an extra column of this list, off by default
  await page.getByRole('checkbox', { name: 'Year' }).check()
  await expect(page.getByRole('columnheader', { name: 'Year', exact: true })).toHaveCount(1)

  await page.reload()
  await expect(dataRows(page).first()).toBeVisible({ timeout: 30_000 })
  await expect(website).toHaveCount(0)
  await expect(page.getByRole('columnheader', { name: 'Year', exact: true })).toHaveCount(1)

  await page.getByRole('button', { name: 'Columns' }).click()
  await page.getByRole('button', { name: 'Standard columns' }).click()
  await expect(website).toHaveCount(1)
  await expect(page.getByRole('columnheader', { name: 'Year', exact: true })).toHaveCount(0)
})

test.describe('narrow window, scroll bar', () => {
  test.use({ viewport: { width: 1280, height: 720 } })

  test('a table wider than the window shows a horizontal scroll bar', async ({ page }) => {
    await open(page, '/festivals', 'Festivals')
    // A permanent (non-overlay) bar takes room: the box is higher than its
    // content area by the bar's height.
    const bar = () => box(page).evaluate((el) => (el as HTMLElement).offsetHeight - el.clientHeight)
    expect(await bar()).toBe(12)
    // Counter-check: without the class the browser draws its own bar - 0 px
    // where macOS shows overlay bars ("Automatic"), 15 px where it is set to
    // "Always" (measured on the dev machine). Either way not 12, so the 12 px
    // above come from the style.
    await box(page).evaluate((el) => el.classList.remove('table-scroll'))
    expect([0, 15]).toContain(await bar())
  })
})

test('contacts: the columns of the 4D list, extras in the picker, a row opens the contact', async ({ page }) => {
  await open(page, '/parties', 'Contacts')
  const names = (await headers(page).allTextContents()).map((t) => t.replace(/[▲▼\s]+$/, '').trim()).filter(Boolean)
  expect(names.map((n) => n.toUpperCase())).toEqual(['PICTURE', 'NAME', 'KIND', 'COMPANY / CONTACT', 'CITY', 'COUNTRY', 'E-MAIL', 'PHONE'])

  // The table scrolls in its own box, as the other lists do.
  const b = await box(page).evaluate((el) => ({ scroll: el.scrollHeight, client: el.clientHeight }))
  expect(b.scroll).toBeGreaterThan(b.client)

  await page.getByRole('button', { name: 'Columns' }).click()
  await page.getByLabel('Source').check()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('columnheader', { name: 'Source' })).toHaveCount(1)

  // A click expands the row; the button in the panel opens the contact.
  await dataRows(page).first().click()
  await page.getByRole('button', { name: 'Open contact' }).click()
  await expect(page).toHaveURL(/\/parties\/[^/]+$/)
})
