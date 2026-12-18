import { defineConfig } from '@playwright/test'

// The regression that matters: the chat mounted INSIDE an iframe, from the
// BUILT embed artefact — exactly what hosts embed. Builds first, then serves
// dist/embed statically on 5273.
export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  use: {
    headless: true,
    viewport: { width: 1280, height: 800 },
  },
  webServer: {
    command: 'npm run build:embed && cp tests/host.html dist/embed/host.html && python3 -m http.server 5273 --directory dist/embed',
    url: 'http://127.0.0.1:5273/embed.html',
    reuseExistingServer: false,
    timeout: 120_000,
  },
})