const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("loads the Indonesian Prompt Studio and generates a useful prompt", async ({ page }) => {
  await expect(page).toHaveTitle(/QEngine/);
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
  await expect(page.locator("#output")).toContainText("Engineering Prompt");
  await expect(page.locator("#output")).toContainText("Aurora Mobile");
  await expect(page.locator("#wordCount")).not.toHaveText("0 words");
});

test("updates the preview and restores the draft after reload", async ({ page }) => {
  await page.getByLabel("Nama proyek").fill("Project Uji Otomatis");
  await page.getByLabel("Tujuan aplikasi").fill("Membantu tim melakukan pengujian lintas perangkat.");
  await expect(page.locator("#output")).toContainText("Project Uji Otomatis");
  await expect(page.locator("#output")).toContainText("pengujian lintas perangkat");
  await page.reload();
  await expect(page.getByLabel("Nama proyek")).toHaveValue("Project Uji Otomatis");
  await expect(page.locator("#output")).toContainText("Project Uji Otomatis");
});

test("device and quality selections affect generated content", async ({ page }) => {
  await page.getByRole("checkbox", { name: "PWA / Web" }).check();
  await page.getByRole("checkbox", { name: "Offline-first" }).check();
  await expect(page.locator("#output")).toContainText("Progressive Web App");
  await expect(page.locator("#output")).toContainText("Offline-first & resilience");
});

test("reset restores the initial project defaults", async ({ page }) => {
  await page.getByLabel("Nama proyek").fill("Temporary Name");
  await page.getByRole("button", { name: /Reset/ }).click();
  await expect(page.getByLabel("Nama proyek")).toHaveValue("Aurora Mobile");
  await expect(page.locator("#output")).toContainText("Aurora Mobile");
});

test("theme toggle is accessible and persists", async ({ page }) => {
  const toggle = page.locator("#themeBtn");
  const wasLight = await page.locator("body").evaluate(body => body.classList.contains("light"));
  await toggle.click();
  if (wasLight) await expect(page.locator("body")).not.toHaveClass(/light/);
  else await expect(page.locator("body")).toHaveClass(/light/);
  await page.reload();
  if (wasLight) await expect(page.locator("body")).not.toHaveClass(/light/);
  else await expect(page.locator("body")).toHaveClass(/light/);
});

test("exports the generated prompt as a text file", async ({ page }) => {
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("aurora-mobile.txt");
});

test("manifest references existing install and maskable icons", async ({ page }) => {
  const response = await page.request.get("/manifest.webmanifest");
  expect(response.ok()).toBeTruthy();
  const manifest = await response.json();
  expect(manifest.display).toBe("standalone");
  expect(manifest.scope).toBe("./");
  expect(manifest.icons.some(icon => icon.purpose === "any")).toBeTruthy();
  expect(manifest.icons.some(icon => icon.purpose === "maskable" && icon.sizes === "512x512")).toBeTruthy();
  expect(manifest.icons.some(icon => icon.sizes === "192x192")).toBeTruthy();
  for (const icon of manifest.icons) {
    const iconResponse = await page.request.get("/" + icon.src);
    expect(iconResponse.ok()).toBeTruthy();
    if (icon.type === "image/png") {
      const bytes = await iconResponse.body();
      expect(bytes.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      expect(bytes.readUInt32BE(16)).toBe(Number(icon.sizes.split("x")[0]));
      expect(bytes.readUInt32BE(20)).toBe(Number(icon.sizes.split("x")[1]));
    }
  }
});

test("fits narrow mobile viewport without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth
  }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
  await expect(page.getByRole("button", { name: /Generate prompt/ })).toBeVisible();
});

test("service worker installs and the app shell is cached", async ({ page }) => {
  await page.reload();
  const ready = await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return false;
    await navigator.serviceWorker.ready;
    const names = await caches.keys();
    return names.some(name => name.startsWith("qengine-prompt-studio-"));
  });
  expect(ready).toBeTruthy();
});

test("provides a custom offline fallback for uncached navigation", async ({ page, context }) => {
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  await page.goto("/not-cached-route", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Kamu sedang offline" })).toBeVisible();
  await context.setOffline(false);
});

test("has no critical WCAG A/AA accessibility violations @a11y", async ({ page }) => {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});


test("repository context is incorporated into a verifiable repository-aware workflow", async ({ page }) => {
  await page.getByLabel("URL repository").fill("https://github.com/example/product");
  await page.getByLabel(/Konteks repository/).fill("apps/web/src contains the dashboard; package.json uses React; existing tests cover navigation.");
  const output = page.locator("#output");
  await expect(output).toContainText("https://github.com/example/product");
  await expect(output).toContainText("apps/web/src contains the dashboard");
  await expect(output).toContainText("Capability inventory");
  await expect(output).toContainText("Architecture understanding");
  await expect(output).toContainText("Compatibility assessment");
  await expect(output).toContainText("Handoff");
  await page.reload();
  await expect(page.getByLabel("URL repository")).toHaveValue("https://github.com/example/product");
  await expect(page.locator("#output")).toContainText("Capability inventory");
});

test("repository-aware workflow requires direct inspection when no repository context is supplied", async ({ page }) => {
  await page.getByRole("button", { name: /Reset/ }).click();
  await expect(page.locator("#output")).toContainText("Inspeksi repository secara langsung");
  await expect(page.locator("#output")).toContainText("jangan berpura-pura telah memeriksa kode");
});

test("service worker ignores cache entries owned by unrelated same-origin apps", async ({ page, context }) => {
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.evaluate(async () => {
    const unrelated = await caches.open("unrelated-app-cache");
    await unrelated.put(new Request(new URL("/qengine-uncached-probe", location.origin)), new Response("must-not-be-served"));
  });
  await context.setOffline(true);
  const result = await page.evaluate(async () => {
    try {
      const response = await fetch("/qengine-uncached-probe");
      return await response.text();
    } catch (error) {
      return "network-error";
    }
  });
  expect(result).toBe("network-error");
  await context.setOffline(false);
  await page.evaluate(async () => caches.delete("unrelated-app-cache"));
});


test("Godot selection generates a complete mobile game architect workflow", async ({ page }) => {
  await page.getByLabel("Teknologi utama").selectOption("Godot Engine 4.8 (GDScript)");
  const output = page.locator("#output");
  await expect(output).toContainText("Godot Game Architect & Android Delivery Workflow");
  await expect(output).toContainText("Game architecture before implementation");
  await expect(output).toContainText("Android export");
  await expect(output).toContainText("matching export templates");
  await expect(output).toContainText("projects/games/<slug>");
  await expect(output).toContainText("Definition of done");
  await expect(output).toContainText("physical-device evidence");
});

test("non-Godot stack does not receive the Godot-only build workflow", async ({ page }) => {
  await page.getByLabel("Teknologi utama").selectOption("Flutter (Dart)");
  await expect(page.locator("#output")).not.toContainText("Godot Game Architect & Android Delivery Workflow");
});
