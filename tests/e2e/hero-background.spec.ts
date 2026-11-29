import { expect, test } from "@playwright/test";

test.setTimeout(120_000);

test("preserves the homepage layout while switching and pausing its background", async ({ page }) => {
  await page.goto("/en", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".discovery-hero h1")).toHaveText("The right oilfor every drive.");
  await expect(page.locator(".discovery-hero-frame")).toHaveCSS("border-radius", page.viewportSize()!.width <= 720 ? "24px" : "30px");
  await expect(page.locator(".halo-action-primary").first()).toBeVisible();
  await expect(page.locator("#quick-oil-selector")).toBeVisible();
  const video = page.locator(".discovery-hero-video");
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime), { timeout: 30_000 }).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Pause background video" }).click();
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.paused)).toBe(true);
  await page.getByRole("button", { name: "Drive", exact: true }).click();
  await expect(video).toHaveAttribute("data-src", "/videos/cinematic-motorsport.mp4");
  await page.getByRole("button", { name: "Play background video" }).click();
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime), { timeout: 30_000 }).toBeGreaterThan(0);
  await page.screenshot({ path: `test-results/restored-hero-${test.info().project.name}.png` });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("reduced motion shows the poster without requesting the film", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const requests: string[] = [];
  page.on("request", (request) => { if (request.url().includes("/videos/cinematic-")) requests.push(request.url()); });
  await page.goto("/en", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".hero-film-controls [role=status]")).toHaveText("Still image mode");
  await expect(page.locator(".discovery-hero-video-shell")).toHaveCSS("background-image", /cinematic-oil-pour.jpg/);
  expect(requests).toEqual([]);
});

test("failed video retains the poster and original hero actions", async ({ page }) => {
  await page.route("**/videos/cinematic-*.mp4", (route) => route.abort());
  await page.goto("/en", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".hero-film-controls [role=status]")).toHaveText("Video unavailable. Still image shown.", { timeout: 30_000 });
  await expect(page.locator(".discovery-hero-video-shell")).toHaveCSS("background-image", /cinematic-oil-pour.jpg/);
  await expect(page.locator(".hero-conversion-actions")).toBeVisible();
});
