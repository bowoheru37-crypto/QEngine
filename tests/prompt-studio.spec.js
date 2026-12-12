import { test, expect } from "@playwright/test";
import AxeBuilderModule from "@axe-core/playwright";

const AxeBuilder = AxeBuilderModule.default;

test.beforeEach(async ({ page }) => {
  page.on("pageerror", error => console.error("[browser pageerror]", error.stack || error.message));
  await page.goto("/");
});

test("loads the Indonesian Web Game Architect and generates a structured blueprint", async ({ page }) => {
  await expect(page).toHaveTitle(/Web Game Architect/);
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
  await expect(page.locator("#output")).toContainText("Web Game Architect Prompt");
  await expect(page.locator("#output")).toContainText("Starfall Quest");
  await expect(page.locator("#output")).toContainText("Phaser + TypeScript");
  await expect(page.locator("#output")).toContainText("Milestones and dependency-aware task plan");
  await expect(page.locator("#wordCount")).not.toHaveText("0 words");
});

test("updates the game brief and restores it after reload", async ({ page }) => {
  await page.getByLabel("Nama game").fill("Project Nebula");
  await page.getByLabel(/High concept/).fill("A cooperative puzzle game in a floating city.");
  await expect(page.locator("#output")).toContainText("Project Nebula");
  await expect(page.locator("#output")).toContainText("cooperative puzzle game");
  await page.reload();
  await expect(page.getByLabel("Nama game")).toHaveValue("Project Nebula");
  await expect(page.locator("#output")).toContainText("Project Nebula");
});

test("technology advisor changes recommendation for 3D games", async ({ page }) => {
  await page.getByLabel("Dimensi").selectOption("3D");
  await expect(page.locator("#output")).toContainText("Babylon.js atau Three.js");
});

test("Godot selection generates repository source and HTML5 export gates", async ({ page }) => {
  await page.getByLabel("Preferensi engine / teknologi").selectOption("Godot Engine dari repository (GDScript → Web)");
  const output = page.locator("#output");
  await expect(output).toContainText("engine/godot/");
  await expect(output).toContainText("WebAssembly + WebGL 2.0");
  await expect(output).toContainText("single-threaded");
  await expect(output).toContainText("COOP/COEP");
  await expect(output).toContainText("projects/games/<slug>/");
  await expect(output).toContainText("C# projects currently cannot be exported to web");
});

test("online multiplayer recommendation adds authoritative server architecture", async ({ page }) => {
  await page.getByLabel("Pemain", { exact: true }).selectOption("Online multiplayer");
  await expect(page.locator("#output")).toContainText("server authoritative");
  await expect(page.locator("#output")).toContainText("anti-cheat");
});

test("reset restores the web game defaults", async ({ page }) => {
  await page.getByLabel("Nama game").fill("Temporary Name");
  await page.getByRole("button", { name: /Reset/ }).click();
  await expect(page.getByLabel("Nama game")).toHaveValue("Starfall Quest");
  await expect(page.locator("#output")).toContainText("Starfall Quest");
});

test("theme toggle persists", async ({ page }) => {
  const toggle = page.locator("#themeBtn");
  const wasLight = await page.locator("body").evaluate(body => body.classList.contains("light"));
  await toggle.click();
  if (wasLight) await expect(page.locator("body")).not.toHaveClass(/light/);
  else await expect(page.locator("body")).toHaveClass(/light/);
  await page.reload();
  if (wasLight) await expect(page.locator("body")).not.toHaveClass(/light/);
  else await expect(page.locator("body")).toHaveClass(/light/);
});

test("exports a game architect prompt as a text file", async ({ page }) => {
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("starfall-quest-game-architect-prompt.txt");
});

test("manifest references existing install and maskable icons", async ({ page }) => {
  const response = await page.request.get("/manifest.webmanifest");
  expect(response.ok()).toBeTruthy();
  const manifest = await response.json();
  expect(manifest.name).toContain("Web Game");
  expect(manifest.display).toBe("standalone");
  expect(manifest.scope).toBe("./");
  expect(manifest.icons.some(icon => icon.purpose === "any")).toBeTruthy();
  expect(manifest.icons.some(icon => icon.purpose === "maskable" && icon.sizes === "512x512")).toBeTruthy();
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
  const dimensions = await page.evaluate(() => ({viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth}));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
  await expect(page.getByRole("button", { name: /Generate game blueprint/ })).toBeVisible();
});

test("service worker installs and caches the updated game architect app shell", async ({ page }) => {
  await page.reload();
  const ready = await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return false;
    await navigator.serviceWorker.ready;
    const names = await caches.keys();
    return names.includes("qengine-prompt-studio-v6");
  });
  expect(ready).toBeTruthy();
});

test("provides an offline fallback for uncached navigation", async ({ page, context }) => {
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  await page.goto("/not-cached-route", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Kamu sedang offline" })).toBeVisible();
  await context.setOffline(false);
});

test("has no critical WCAG A/AA accessibility violations @a11y", async ({ page }) => {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(results.violations).toEqual([]);
});

test("repository context is included and persisted without claiming automatic access", async ({ page }) => {
  await page.getByLabel("URL repository").fill("https://github.com/example/game");
  await page.getByLabel(/Konteks repository/).fill("src/game contains the gameplay loop; assets are loaded from public/assets.");
  const output = page.locator("#output");
  await expect(output).toContainText("https://github.com/example/game");
  await expect(output).toContainText("src/game contains the gameplay loop");
  await expect(output).toContainText("does not fetch arbitrary repositories");
  await expect(output).toContainText("capability inventory");
  await page.reload();
  await expect(page.getByLabel("URL repository")).toHaveValue("https://github.com/example/game");
});

test("service worker does not serve entries owned by unrelated same-origin apps", async ({ page, context }) => {
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.evaluate(async () => {
    const unrelated = await caches.open("unrelated-app-cache");
    await unrelated.put(new Request(new URL("/qengine-uncached-probe", location.origin)), new Response("must-not-be-served"));
  });
  await context.setOffline(true);
  const result = await page.evaluate(async () => { try { return await (await fetch("/qengine-uncached-probe")).text(); } catch { return "network-error"; } });
  expect(result).toBe("network-error");
  await context.setOffline(false);
  await page.evaluate(async () => caches.delete("unrelated-app-cache"));
});


test("3D online multiplayer keeps the server authoritative", async ({ page }) => {
  await page.getByLabel("Dimensi").selectOption("3D");
  await page.getByLabel("Pemain", { exact: true }).selectOption("Online multiplayer");
  await expect(page.locator("#output")).toContainText("Babylon.js atau Three.js (3D) + backend realtime authoritative");
  await expect(page.locator("#output")).toContainText("server authoritative");
  await expect(page.locator("#output")).toContainText("rate limiting");
});

test("2.5D brief explains layered 2D versus 3D scene trade-off", async ({ page }) => {
  await page.getByLabel("Dimensi").selectOption("2.5D");
  await expect(page.locator("#output")).toContainText("Phaser + TypeScript (2D layered) atau Three.js/Babylon.js (3D scene)");
  await expect(page.locator("#output")).toContainText("geometri, lighting, dan kamera ruang 3D");
});

test("undecided dimension stays undecided and requests an evidence-based prototype", async ({ page }) => {
  await page.getByLabel("Dimensi").selectOption("Belum diputuskan — rekomendasikan");
  await expect(page.locator("#output")).toContainText("Belum dikunci");
  await expect(page.locator("#output")).toContainText("Jangan mengasumsikan 2D atau 3D");
});

test("explicit engine preference cannot bypass authoritative multiplayer architecture", async ({ page }) => {
  await page.getByLabel("Preferensi engine / teknologi").selectOption("Phaser + TypeScript");
  await page.getByLabel("Pemain", { exact: true }).selectOption("Online multiplayer");
  await expect(page.locator("#output")).toContainText("Phaser + TypeScript + backend realtime authoritative");
  await expect(page.locator("#output")).toContainText("server authoritative memvalidasi aksi");
});
