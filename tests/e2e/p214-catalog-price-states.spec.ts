import { expect, test } from '@playwright/test'
import { installFakeSession } from './support/fake-session'

test('catalog distinguishes lookup failure from a missing NOK market price', async ({ page }) => {
  await installFakeSession(page)
  let calls = 0
  let finishFirstLookup!: () => void
  const firstLookup = new Promise<void>((resolve) => {
    finishFirstLookup = resolve
  })
  await page.exposeFunction('p214PriceLookupStatus', async () => {
    calls += 1
    if (calls !== 1) return 200
    await firstLookup
    return 503
  })
  // Stub the placeholder backend at the fetch boundary. WebKit performs the
  // real CORS preflight before Playwright can intercept the authenticated POST.
  await page.addInitScript(() => {
    const fetchOriginal = window.fetch.bind(window)
    const testWindow = window as typeof window & { p214PriceLookupStatus?: () => Promise<number> }
    window.fetch = async (input, init) => {
      const url = new URL(
        input instanceof Request ? input.url : String(input),
        window.location.href,
      )
      if (url.origin !== 'http://127.0.0.1:54321') return fetchOriginal(input, init)
      if (url.pathname === '/rest/v1/rpc/search_cards') {
        return Response.json([
          {
            card_id: '11111111-4444-4444-8444-111111111111',
            name: 'Fauxosaur EX',
            local_id: '049',
            set_id: '22222222-4444-4444-8444-222222222222',
            set_name: 'Synthetic Set',
            language: 'en',
            variant_count: 2,
            total_count: 1,
          },
        ])
      }
      if (url.pathname === '/functions/v1/search-prices') {
        const statusForLookup = testWindow.p214PriceLookupStatus
        if (!statusForLookup) throw new Error('Missing price lookup fixture')
        const status = await statusForLookup()
        return status === 200
          ? Response.json({ ok: true, results: [] })
          : Response.json({ ok: false }, { status })
      }
      return Response.json({}, { status: 404 })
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
