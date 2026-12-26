import { test, expect } from '@playwright/test'

// The 2026-12-18 complaint: "не видно, что модель думает и ответ ответа со
// звёздочками". Two guarantees, tested against a mocked backend:
//   1. the thinking state is visible DURING the wait, before the first token
//   2. the answer renders as markdown (bold/italic/code/list), never asterisks
// The mock answers the probe instantly and delays the real stream.
const HOST = 'http://127.0.0.1:5273/host.html'
const ND = (chunks: string[]) => chunks.map((d) => JSON.stringify({ delta: d }) + '\n').join('') + '{"ok":true}\n'

test('thinking dots show during the wait, then markdown renders (no asterisks)', async ({ page }) => {
  await page.route('**/api/course/chat', async (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>
    if (body.probe) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"probe":true}' })
      return
    }
    await new Promise((r) => setTimeout(r, 1500)) // the model "thinking"
    await route.fulfill({
      status: 200,
      contentType: 'application/x-ndjson',
      body: ND(['Привет! Вот ', '**жирный** ', 'и *курсив* ', 'и `код`.\n', '- пункт один\n- пункт два']),
    })
  })

  await page.goto(HOST)
  const chat = page.frameLocator('#chat')
  await expect(chat.locator('.cc-log')).toBeVisible({ timeout: 15_000 })
  await expect(chat.locator('textarea, .cc-in')).toBeVisible()
  await chat.locator('textarea, .cc-in').fill('привет')
  await chat.locator('.cc-go').click()

  // 1. the wait is visible — the dots and the law text appear before any token
  await expect(chat.locator('.cc-think')).toBeVisible({ timeout: 5_000 })
  await expect(chat.locator('.cc-think')).toContainText('думает')

  // 2. the answer arrives as formatting, not literal markdown
  await expect(chat.locator('.cc-md strong')).toHaveText('жирный', { timeout: 15_000 })
  await expect(chat.locator('.cc-md em')).toHaveText('курсив')
  await expect(chat.locator('.cc-md code')).toHaveText('код')
  await expect(chat.locator('.cc-md li')).toHaveCount(2)
  const text = await chat.locator('.cc-log').innerText()
  expect(text).not.toContain('**')
  expect(text).not.toContain('*курсив*')
  // the thinking indicator leaves once the stream starts
  await expect(chat.locator('.cc-think')).toHaveCount(0)
})

test('a busy backend retries once instead of dead-ending the message', async ({ page }) => {
  let calls = 0
  await page.route('**/api/course/chat', async (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>
    if (body.probe) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"probe":true}' })
      return
    }
    calls += 1
    if (calls === 1) {
      // the real backend's concurrent-request answer
      await route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: '{"ok":false,"offline":true,"reason":"busy"}\n' })
      return
    }
    await route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: ND(['Ответ после повтора.']) })
  })

  await page.goto(HOST)
  const chat = page.frameLocator('#chat')
  await expect(chat.locator('.cc-log')).toBeVisible({ timeout: 15_000 })
  await chat.locator('textarea, .cc-in').fill('привет')
  await chat.locator('.cc-go').click()

  // not a dead "занят" line: the retry brings the real answer
  await expect(chat.locator('.cc-md:not(.cc-you)')).toContainText('Ответ после повтора', { timeout: 20_000 })
  expect(calls).toBe(2)
  expect(await chat.locator('.cc-log').innerText()).not.toContain('занят')
})