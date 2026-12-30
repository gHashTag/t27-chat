import { test, expect } from '@playwright/test'

// E2E for the host page (host/index.html): verifies the compiled .t27 core
// loads and runs via makeProgram().call(), the UI responds at both viewport
// sizes, and screenshots are captured for the record.
//
// The page is served from the dev server on port 5275
// (scripts/dev-server.py), which proxies POST /mock/chat to the mock NDJSON
// API on port 5276 (scripts/mock-chat-api.py).
//
// Real NDNG streaming + history merge after reload are exercised manually
// against the live dev server; this automated test covers the parts that run
// deterministically in a headless browser.

const HOST = 'http://127.0.0.1:5275/host/index.html'

test('E2E: host page loads compiled .t27 core, works at 1280 and 390', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', (e) => errors.push(String(e)))

  await page.goto(HOST, { waitUntil: 'networkidle' })

  // ---- Desktop 1280x800 ----
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'test-results/e2e-desktop-1280-initial.png', fullPage: true })

  // Verify compiled .t27 functions loaded and ran via makeProgram().call()
  await expect(page.locator('#log')).toContainText('Compiled .t27 functions', { timeout: 10_000 })
  await expect(page.locator('#log')).toContainText('thread_kind(self) = 0')
  await expect(page.locator('#log')).toContainText('thread_kind(client) = 1')
  await expect(page.locator('#log')).toContainText('thread_kind(agent+conv) = 3')
  await expect(page.locator('#log')).toContainText('send_or_queue(5,0,false,false) = 1')
  await expect(page.locator('#log')).toContainText('send_or_queue(5,0,true,false) = 2')
  await expect(page.locator('#log')).toContainText('classify({\"delta\":\"hi\"}) = 1')
  await expect(page.locator('#log')).toContainText('should_adopt_history(identical, not busy) = false')

  // ---- Type a message and send ----
  await page.fill('#text', 'Привет, агент!')
  await page.click('#send')
  await expect(page.locator('#log')).toContainText('Привет, агент!', { timeout: 10_000 })

  // ---- Screenshot 2: desktop after send ----
  await page.screenshot({ path: 'test-results/e2e-desktop-1280-after-send.png', fullPage: true })

  // ---- Switch to mobile 390px ----
  await page.setViewportSize({ width: 390, height: 812 })
  await page.waitForTimeout(500)

  // ---- Screenshot 3: mobile 390px ----
  await page.screenshot({ path: 'test-results/e2e-mobile-390-final.png', fullPage: true })

  // Verify message still visible at mobile width
  await expect(page.locator('#log')).toContainText('Привет, агент!')

  // No fatal console errors.
  const fatal = errors.filter((e) => /321|404|Failed to fetch|Minified React/.test(e))
  expect(fatal, `console errors: ${errors.join(' | ')}`).toEqual([])
})

test('E2E mobile 390: independent send flow', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })

  await page.setViewportSize({ width: 390, height: 812 })
  await page.goto(HOST, { waitUntil: 'networkidle' })

  await page.fill('#text', 'Тест на 390')
  await page.click('#send')
  await expect(page.locator('#log')).toContainText('Тест на 390', { timeout: 10_000 })

  const fatal = errors.filter((e) => /321|404|Failed to fetch|Minified React/.test(e))
  expect(fatal, `console errors: ${errors.join(' | ')}`).toEqual([])
})
