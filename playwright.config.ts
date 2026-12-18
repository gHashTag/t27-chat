import { defineConfig } from '@playwright/test'

// The regression that matters: the chat mounted INSIDE an iframe.
// opens a host page with the chat iframe and asserts the chat is alive:
// input present, no console errors, footer controls visible.
export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  use: {
    headless: true,
    viewport: { width: 1280, height: 800 },
  },
  webServer: {
    command: 'npx vite --port 5273 --host 127.0.0.1',
    url: 'http://127.0.0.1:5273/embed.html',
    reuseExistingServer: false,
  },
})