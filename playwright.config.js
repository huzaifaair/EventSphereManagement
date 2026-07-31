import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "on"
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } }
  ],
  webServer: [
    {
      command: "npm run dev:api:mongo",
      url: "http://127.0.0.1:5001/api/health",
      env: {
        PORT: "5001",
        USE_MEMORY_DB: "false",
        MONGO_URI: "mongodb://127.0.0.1:27017/eventsphere_e2e",
        SEED_DATA: "true",
        JWT_SECRET: "e2e-test-secret-eventsphere",
        CLIENT_URL: "http://127.0.0.1:4173"
      },
      reuseExistingServer: false,
      timeout: 120_000
    },
    {
      command: "npm run preview -w client -- --host 127.0.0.1",
      url: "http://127.0.0.1:4173",
      reuseExistingServer: false,
      timeout: 120_000
    }
  ]
});
