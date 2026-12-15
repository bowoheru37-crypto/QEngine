import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const mainTabs = [
  "Generator",
  "Prompt Studio",
  "Web IDE",
  "Mungil Language",
  "Asset Studio",
  "Workflow",
  "Quality Center",
  "Engine Core",
  "Arcade",
  "Godot Explorer"
];

function slug(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

test("QEngine visual UI audit: navigation, accessible controls, screenshots and backend health", async ({ page, request }, testInfo) => {
  const pageErrors = [];
  const serverErrors = [];

  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("response", response => {
    if (response.url().startsWith(new URL(testInfo.project.use.baseURL || "http://127.0.0.1:3000").origin)
      && response.status() >= 500) {
      serverErrors.push({ status: response.status(), url: response.url() });
    }
  });

  await page.route("https://fonts.googleapis.com/**", route =>
    route.fulfill({ status: 200, contentType: "text/css", body: "" })
  );
  await page.route("https://fonts.gstatic.com/**", route =>
    route.fulfill({ status: 200, body: "" })
  );

  const health = await request.get("/api/health");
  expect(health.status(), "production API health endpoint").toBe(200);
  expect(health.headers()["content-type"] || "").toContain("application/json");

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Mau bikin game apa?" })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Navigasi utama QEngine" });
  await expect(nav).toBeVisible();

  const screenshotDir = "artifacts/qengine-ui-audit/" + testInfo.project.name;
  await mkdir(screenshotDir, { recursive: true });
  await page.screenshot({ path: screenshotDir + "/00-generator.png", fullPage: true });

  for (const [index, label] of mainTabs.entries()) {
    const tab = nav.getByRole("button", { name: label, exact: true });
    await expect(tab, "navigation tab: " + label).toBeVisible();
    await tab.click();
    await expect(tab).toHaveAttribute("aria-current", "page");

    const inventory = await page.evaluate(() => {
      const visible = element => {
        const style = getComputedStyle(element);
        return element.getClientRects().length > 0
          && style.visibility !== "hidden"
          && style.display !== "none";
      };
      const controls = Array.from(document.querySelectorAll(
        "button, [role='button'], a[href], input:not([type='hidden']), textarea, select"
      )).filter(visible);
      return controls.map(element => {
        const labelledBy = element.getAttribute("aria-labelledby");
        const labelledByText = labelledBy
          ? labelledBy.split(/\\s+/).map(id => document.getElementById(id)?.textContent || "").join(" ")
          : "";
        const associatedLabels = element.labels
          ? Array.from(element.labels).map(label => label.textContent || "").join(" ")
          : "";
        const imageAlt = Array.from(element.querySelectorAll("img[alt]"))
          .map(image => image.getAttribute("alt") || "").join(" ");
        const name = [
          element.getAttribute("aria-label"),
          labelledByText,
          element.getAttribute("title"),
          associatedLabels,
          element.getAttribute("placeholder"),
          element.innerText,
          element.textContent,
          imageAlt
        ].filter(Boolean).join(" ").replace(/\\s+/g, " ").trim();
        return {
          tag: element.tagName.toLowerCase(),
          role: element.getAttribute("role") || "",
          type: element.getAttribute("type") || "",
          name: name.slice(0, 120),
          markup: element.outerHTML.slice(0, 320),
          parentText: (element.parentElement?.textContent || "").trim().slice(0, 160)
        };
      });
    });

    const unnamed = inventory.filter(control => !control.name);
    expect(unnamed, "unnamed visible controls on " + label).toEqual([]);

    const overflow = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth
    }));
    expect(overflow.document, "horizontal overflow on " + label)
      .toBeLessThanOrEqual(overflow.viewport + 1);

    await page.screenshot({
      path: screenshotDir + "/" + String(index + 1).padStart(2, "0") + "-" + slug(label) + ".png",
      fullPage: true
    });
  }

  // Exercise keyboard activation and the menu's open/close listener lifecycle.
  const qualityTab = nav.getByRole("button", { name: "Quality Center", exact: true });
  await qualityTab.focus();
  await page.keyboard.press("Enter");
  await expect(qualityTab).toHaveAttribute("aria-current", "page");

  const menuButton = page.getByRole("button", { name: "Menu lainnya" });
  await expect(menuButton).toBeVisible();
  await menuButton.click();
  await expect(page.getByText("Menu Studio")).toBeVisible();
  await page.screenshot({ path: screenshotDir + "/10-studio-menu.png", fullPage: true });
  await page.getByRole("button", { name: "Tutup menu" }).last().click();
  await expect(page.getByText("Menu Studio")).toBeHidden();

  expect(pageErrors, "uncaught browser exceptions").toEqual([]);
  expect(serverErrors, "backend 5xx responses").toEqual([]);
});
