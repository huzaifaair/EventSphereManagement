import { test, expect } from "@playwright/test";

test("attendee can discover an expo, sign in and bookmark a session", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /where ambitious events/i })).toBeVisible();
  await page.getByRole("link", { name: /explore expos/i }).click();
  await expect(page.getByText("FutureTech Expo 2026")).toBeVisible();
  await page.getByRole("link", { name: /sign in/i }).first().click();
  await page.getByLabel("Email address").fill("attendee@eventsphere.dev");
  await page.getByLabel("Password").fill("Password123!");
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page.getByText(/welcome back, aisha/i)).toBeVisible();
  await page.getByRole("link", { name: /open expo/i }).click();
  const existingBookmark = page.getByRole("button", { name: /remove bookmark robotics that leave the lab/i });
  if (await existingBookmark.count()) {
    await existingBookmark.click();
    await expect(page.getByText(/bookmark removed/i)).toBeVisible();
  }
  const addBookmark = page.getByRole("button", { name: "Bookmark Robotics that leave the lab", exact: true });
  await expect(addBookmark).toBeEnabled();
  await addBookmark.click();
  await expect(page.getByText(/session bookmarked/i)).toBeVisible();
});

test("organizer can approve an exhibitor application", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email address").fill("organizer@eventsphere.dev");
  await page.getByLabel("Password").fill("Password123!");
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page.getByRole("heading", { name: /command center/i })).toBeVisible();
  await page.getByRole("button", { name: /applications/i }).click();
  await expect(page.getByText("Nova Robotics")).toBeVisible();
  await page.getByRole("button", { name: /approve nova robotics/i }).click();
  await expect(page.getByText(/application approved/i)).toBeVisible();
});

test("new attendee sees password guidance, signs up, and can log back in", async ({ page }) => {
  const email = `browser-auth-${Date.now()}@example.test`;
  const password = "WindowsTest123!";

  await page.goto("/register");
  await page.getByLabel("Full name").fill("Huzaifa Browser Test");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("short1");
  await page.getByLabel("Confirm password").fill("short1");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Use at least 8 characters.")).toBeVisible();

  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.locator(".route-loader")).toBeVisible();
  await expect(page.getByRole("heading", { name: "My expo journey" })).toBeVisible();

  await page.getByRole("button", { name: "Log out" }).click();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "My expo journey" })).toBeVisible();
});
