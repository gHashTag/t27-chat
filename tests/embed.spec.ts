import { test, expect } from '@playwright/test'

// Host page with the chat iframe — the exact integration contract the hosts use.
const HOST = `data:text/html,${encodeURIComponent(`
  <!doctype html><html><body style="margin:0">
  <iframe id="chat" style="width:340px;height:520px;border:0"
    src="http://127.0.0.1:5273/embed.html?v=blackglass2&bg=1&lang=ru#/course-chat?course=vibecoding&lessonNo=1"></iframe>
  </body></html>
`)}`

test('chat mounts inside the iframe: input, footer, no console errors', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', (e) => errors.push(String(e)))

  await page.goto(HOST)
  const chat = page.frameLocator('#chat')

  // The chat boots: header message + composer + footer controls.
  await expect(chat.locator('.cc-log')).toBeVisible({ timeout: 15_000 })
  await expect(chat.locator('.cc-form')).toBeVisible()
  await expect(chat.locator('textarea, .cc-in')).toBeVisible()
  await expect(chat.getByText('1 agent')).toBeVisible()

  // The boot spinner must be gone (chat-boot removed on mount).
  await expect(chat.locator('html')).toHaveClass('', { timeout: 5_000 })

  // No React #321 / no module 404s.
  const fatal = errors.filter((e) => /321|404|Failed to fetch|Minified React/.test(e))
  expect(fatal, `console errors: ${errors.join(' | ')}`).toEqual([])
})

test('host contract: chat posts t27-chat:ready to the parent', async ({ page }) => {
  await page.goto(HOST)
  const ready = await page.evaluate(
    () => new Promise((resolve) => {
      window.addEventListener('message', (e) => {
        if (e.data && e.data.type === 't27-chat:ready') resolve(e.data)
      })
    })
  )
  expect(ready).toMatchObject({ type: 't27-chat:ready' })
})