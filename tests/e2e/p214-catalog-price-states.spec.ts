import { expect, test } from '@playwright/test'
import { installFakeSession } from './support/fake-session'

test('catalog distinguishes lookup failure from a missing NOK market price', async ({ page }) => {
  await installFakeSession(page)
  const cardId = '11111111-4444-4444-8444-111111111111'
  let calls = 0
  let finishFirstLookup!: () => void
  const firstLookup = new Promise<void>((resolve) => {
    finishFirstLookup = resolve
  })
  await page.route('http://127.0.0.1:54321/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/search_cards')) {
      await route.fulfill({
        json: [
          {
            card_id: cardId,
            name: 'Fauxosaur EX',
            local_id: '049',
            set_id: '22222222-4444-4444-8444-222222222222',
            set_name: 'Synthetic Set',
            language: 'en',
            variant_count: 2,
            total_count: 1,
          },
        ],
      })
    } else if (path.endsWith('/search-prices')) {
      calls += 1
      if (calls === 1) {
        await firstLookup
        await route.fulfill({ status: 503, json: { ok: false } })
      } else {
        await route.fulfill({ json: { ok: true, results: [] } })
      }
    } else {
      await route.fulfill({ status: 404, json: {} })
    }
  })

  await page.goto('/catalog')
  await page.getByRole('searchbox', { name: 'Search for cards' }).fill('Fauxosaur')
  const tile = page.getByRole('link', { name: /Fauxosaur EX/ })
  try {
    await expect(tile.getByText('Loading market price…')).toBeVisible()
  } finally {
    finishFirstLookup()
  }
  await expect(tile.getByText('Market price unavailable')).toBeVisible()
  await page.getByRole('button', { name: 'Retry market prices' }).click()
  await expect(tile.getByText('No NOK market price')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Retry market prices' })).toHaveCount(0)
  expect(calls).toBe(2)
})
