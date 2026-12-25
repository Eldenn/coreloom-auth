// The pages in a real browser, against the stack of docker-compose.yml once `pnpm logto:apply` has
// configured it. People come from a small service that uses
// `packages/adonis`, in the place of Coreloom Crew.
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: process.env.LOGTO_ENDPOINT,
    locale: 'en-US',
    trace: 'retain-on-failure',
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  webServer: {
    command: 'pnpm --filter @coreloom-auth/adonis live',
    url: process.env.CREW_WEB_URL,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], colorScheme: 'dark' } },
    { name: 'phone', use: { ...devices['Pixel 7'], colorScheme: 'light' } },
  ],
})
