import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  page.on("pageerror", error => console.error("[asset store pageerror]", error.stack || error.message));
  await page.goto("/tests/asset-store-harness.html");
  await expect(page.locator("html")).toHaveAttribute("data-ready", "true");
});

test("stores the asset blob and metadata atomically in project-scoped namespaces", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const api = window.qengineAssetStore;
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x01, 0x02]);
    const blob = new Blob([bytes], { type: "image/png" });
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const sha256 = Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, "0")).join("");
    const assetId = "asset_shared-0001";
    const asset = {
      id: assetId,
      name: "sprite.png",
      path: "assets/image/" + assetId + ".png",
      kind: "image",
      format: "png",
      mimeType: "image/png",
      sizeBytes: blob.size,
      sha256,
      importedAt: new Date().toISOString(),
      source: "user-import",
      validation: "validated",
      preview: { available: true, mode: "image" },
      dependencies: []
    };

    await api.saveStoredAsset("project_alpha", asset, blob);
    await api.saveStoredAsset("project_beta", asset, blob);

    const alpha = await api.getStoredAsset("project_alpha", assetId);
    const beta = await api.getStoredAsset("project_beta", assetId);
    const alphaTotals = await api.getStoredAssetTotals("project_alpha");
    const betaTotals = await api.getStoredAssetTotals("project_beta");
    const readBytes = Array.from(new Uint8Array(await alpha.blob.arrayBuffer()));

    await api.deleteStoredAsset("project_alpha", assetId);
    const alphaAfterDelete = await api.listStoredAssets("project_alpha");
    await api.clearStoredProjectAssets("project_beta");
    const betaAfterClear = await api.listStoredAssets("project_beta");

    return {
      alphaPresent: !!alpha,
      betaPresent: !!beta,
      alphaBytes: readBytes,
      alphaTotals,
      betaTotals,
      alphaAfterDelete: alphaAfterDelete.length,
      betaAfterClear: betaAfterClear.length
    };
  });

  expect(result.alphaPresent).toBeTruthy();
  expect(result.betaPresent).toBeTruthy();
  expect(result.alphaBytes).toEqual([0x89, 0x50, 0x4e, 0x47, 0x01, 0x02]);
  expect(result.alphaTotals).toEqual({ count: 1, sizeBytes: 6 });
  expect(result.betaTotals).toEqual({ count: 1, sizeBytes: 6 });
  expect(result.alphaAfterDelete).toBe(0);
  expect(result.betaAfterClear).toBe(0);
});

test("rejects checksum, MIME and oversized-blob mismatches before persistence", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const api = window.qengineAssetStore;
    const bytes = new Uint8Array([1, 2, 3, 4]);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const validHash = Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, "0")).join("");
    const assetId = "asset_invalid-0001";
    const base = {
      id: assetId,
      name: "sprite.png",
      path: "assets/image/" + assetId + ".png",
      kind: "image",
      format: "png",
      mimeType: "image/png",
      sizeBytes: bytes.byteLength,
      sha256: validHash,
      importedAt: new Date().toISOString(),
      source: "user-import",
      validation: "validated",
      preview: { available: true, mode: "image" },
      dependencies: []
    };

    const capture = async operation => {
      try {
        await operation();
        return "NO_ERROR";
      } catch (error) {
        return error instanceof Error ? error.message : String(error);
      }
    };

    const checksumError = await capture(() => api.saveStoredAsset(
      "project_invalid",
      { ...base, sha256: "0".repeat(64) },
      new Blob([bytes], { type: "image/png" })
    ));
    const mimeError = await capture(() => api.saveStoredAsset(
      "project_invalid",
      { ...base, id: "asset_invalid-0002", path: "assets/image/asset_invalid-0002.png" },
      new Blob([bytes], { type: "text/plain" })
    ));
    const oversizedError = await capture(() => api.saveStoredAsset(
      "project_invalid",
      { ...base, id: "asset_invalid-0003", path: "assets/image/asset_invalid-0003.png", sizeBytes: 50 * 1024 * 1024 + 1 },
      { size: 50 * 1024 * 1024 + 1 }
    ));
    const totals = await api.getStoredAssetTotals("project_invalid");
    return { checksumError, mimeError, oversizedError, totals };
  });

  expect(result.checksumError).toBe("ASSET_CHECKSUM_MISMATCH");
  expect(result.mimeError).toBe("ASSET_MIME_MISMATCH");
  expect(result.oversizedError).toBe("ASSET_FILE_LIMIT");
  expect(result.totals).toEqual({ count: 0, sizeBytes: 0 });
});

test("serializes concurrent writes across two tabs and enforces the project asset-count limit", async ({ page, context }) => {
  const secondPage = await context.newPage();
  await secondPage.goto("/tests/asset-store-harness.html");
  await expect(secondPage.locator("html")).toHaveAttribute("data-ready", "true");

  const createBatch = async (targetPage, prefix, count) => targetPage.evaluate(async ({ prefix, count }) => {
    const api = window.qengineAssetStore;
    const projectId = "project_concurrent";
    return Promise.all(Array.from({ length: count }, async (_, index) => {
      const seed = (prefix === "tab-b" ? 101 : 0) + index;
      const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, seed & 0xff, (seed >> 8) & 0xff]);
      const blob = new Blob([bytes], { type: "image/png" });
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const sha256 = Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, "0")).join("");
      const assetId = "asset_" + prefix + "-" + String(index).padStart(4, "0");
      const asset = {
        id: assetId,
        name: assetId + ".png",
        path: "assets/image/" + assetId + ".png",
        kind: "image",
        format: "png",
        mimeType: "image/png",
        sizeBytes: blob.size,
        sha256,
        importedAt: new Date().toISOString(),
        source: "user-import",
        validation: "validated",
        preview: { available: true, mode: "image" },
        dependencies: []
      };
      try {
        await api.saveStoredAsset(projectId, asset, blob);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) };
      }
    }));
  }, { prefix, count });

  const [firstBatch, secondBatch] = await Promise.all([
    createBatch(page, "tab-a", 101),
    createBatch(secondPage, "tab-b", 100)
  ]);
  const totals = await page.evaluate(() => window.qengineAssetStore.getStoredAssetTotals("project_concurrent"));
  const successes = [...firstBatch, ...secondBatch].filter(result => result.ok).length;
  const failures = [...firstBatch, ...secondBatch].filter(result => !result.ok);

  expect(successes).toBe(200);
  expect(failures).toHaveLength(1);
  expect(failures[0].error).toBe("ASSET_PROJECT_COUNT_LIMIT");
  expect(totals).toEqual({ count: 200, sizeBytes: 1200 });
  await secondPage.close();
});

test("honors an already-aborted import signal without writing data", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const api = window.qengineAssetStore;
    const bytes = new Uint8Array([1, 2, 3, 4]);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const sha256 = Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, "0")).join("");
    const assetId = "asset_abort-0001";
    const asset = {
      id: assetId,
      name: "abort.png",
      path: "assets/image/" + assetId + ".png",
      kind: "image",
      format: "png",
      mimeType: "image/png",
      sizeBytes: bytes.byteLength,
      sha256,
      importedAt: new Date().toISOString(),
      source: "user-import",
      validation: "validated",
      preview: { available: true, mode: "image" },
      dependencies: []
    };
    const controller = new AbortController();
    controller.abort();
    try {
      await api.saveStoredAsset("project_abort", asset, new Blob([bytes], { type: "image/png" }), { signal: controller.signal });
      return { error: "NO_ERROR" };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  });

  expect(result.error).toBe("ASSET_STORAGE_ABORTED");
  const totals = await page.evaluate(() => window.qengineAssetStore.getStoredAssetTotals("project_abort"));
  expect(totals).toEqual({ count: 0, sizeBytes: 0 });
});

test("aborts when the signal changes state while the transaction listener is attached", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const api = window.qengineAssetStore;
    const bytes = new Uint8Array([5, 6, 7, 8]);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const sha256 = Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, "0")).join("");
    const assetId = "asset_abort-race-0001";
    const asset = {
      id: assetId,
      name: "race.png",
      path: "assets/image/" + assetId + ".png",
      kind: "image",
      format: "png",
      mimeType: "image/png",
      sizeBytes: bytes.byteLength,
      sha256,
      importedAt: new Date().toISOString(),
      source: "user-import",
      validation: "validated",
      preview: { available: true, mode: "image" },
      dependencies: []
    };

    let aborted = false;
    const signal = {
      get aborted() { return aborted; },
      addEventListener(type) {
        if (type === "abort") aborted = true;
      },
      removeEventListener() {}
    };

    try {
      await api.saveStoredAsset("project_abort_race", asset, new Blob([bytes], { type: "image/png" }), { signal });
      return { error: "NO_ERROR" };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  });

  expect(result.error).toBe("ASSET_STORAGE_ABORTED");
  const totals = await page.evaluate(() => window.qengineAssetStore.getStoredAssetTotals("project_abort_race"));
  expect(totals).toEqual({ count: 0, sizeBytes: 0 });
});

test("maps a real browser storage quota exhaustion to a recoverable error without partial writes", async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  const origin = new URL(page.url()).origin;
  try {
    await cdp.send("Storage.overrideQuotaForOrigin", { origin, quotaSize: 1 });
    const quota = await cdp.send("Storage.getUsageAndQuota", { origin });
    expect(quota.overrideActive).toBe(true);
    expect(quota.quota).toBe(1);

    const result = await page.evaluate(async () => {
      const api = window.qengineAssetStore;
      const bytes = new Uint8Array(64 * 1024).fill(0x5a);
      const blob = new Blob([bytes], { type: "image/png" });
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const sha256 = Array.from(new Uint8Array(digest))
        .map(value => value.toString(16).padStart(2, "0"))
        .join("");
      const assetId = "asset_quota-0001";
      const asset = {
        id: assetId,
        name: "quota.png",
        path: "assets/image/" + assetId + ".png",
        kind: "image",
        format: "png",
        mimeType: "image/png",
        sizeBytes: blob.size,
        sha256,
        importedAt: new Date().toISOString(),
        source: "user-import",
        validation: "validated",
        preview: { available: true, mode: "image" },
        dependencies: []
      };

      try {
        await api.saveStoredAsset("project_quota_failure", asset, blob);
        return { error: "NO_ERROR", rows: await api.listStoredAssets("project_quota_failure") };
      } catch (error) {
        return {
          error: error instanceof Error ? error.message : String(error),
          rows: await api.listStoredAssets("project_quota_failure").catch(() => [])
        };
      }
    });

    expect(result.error).toBe("ASSET_STORAGE_QUOTA_EXCEEDED");
    expect(result.rows).toHaveLength(0);
  } finally {
    // Omit quotaSize to restore the browser's normal origin quota for this test context.
    await cdp.send("Storage.overrideQuotaForOrigin", { origin });
    await cdp.detach();
  }
});

test("detects same-size blob corruption when reading a stored asset", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const api = window.qengineAssetStore;
    const original = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x01, 0x02]);
    const digest = await crypto.subtle.digest("SHA-256", original);
    const sha256 = Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, "0")).join("");
    const assetId = "asset_corrupt-0001";
    const asset = {
      id: assetId,
      name: "sprite.png",
      path: "assets/image/" + assetId + ".png",
      kind: "image",
      format: "png",
      mimeType: "image/png",
      sizeBytes: original.byteLength,
      sha256,
      importedAt: new Date().toISOString(),
      source: "user-import",
      validation: "validated",
      preview: { available: true, mode: "image" },
      dependencies: []
    };

    await api.saveStoredAsset("project_corrupt", asset, new Blob([original], { type: "image/png" }));

    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open("qengine-project-assets", 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise((resolve, reject) => {
      const transaction = database.transaction("project-assets", "readwrite");
      const store = transaction.objectStore("project-assets");
      const request = store.get(["project_corrupt", assetId]);
      request.onsuccess = () => {
        const row = request.result;
        row.blob = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0xff, 0xff])], { type: "image/png" });
        store.put(row);
      };
      request.onerror = () => reject(request.error);
      transaction.oncomplete = resolve;
      transaction.onabort = () => reject(transaction.error);
    });
    database.close();

    try {
      await api.getStoredAsset("project_corrupt", assetId);
      return "NO_ERROR";
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  });

  expect(result).toBe("ASSET_CHECKSUM_MISMATCH");
});



test("persists project bundle batches atomically and rejects duplicate IDs without partial writes", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const api = window.qengineAssetStore;
    const bytes = new Uint8Array([9, 8, 7, 6, 5, 4]);
    const blob = new Blob([bytes], { type: "image/png" });
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const sha256 = Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, "0")).join("");
    const makeEntry = (id, name, hash = sha256) => ({
      asset: {
        id,
        name,
        path: "assets/image/" + id + ".png",
        kind: "image",
        format: "png",
        mimeType: "image/png",
        sizeBytes: blob.size,
        sha256: hash,
        importedAt: new Date().toISOString(),
        source: "project-import",
        validation: "partial",
        preview: { available: true, mode: "image" },
        dependencies: []
      },
      blob
    });

    await api.saveStoredAssets("project_batch", [
      makeEntry("asset_batch-0001", "one.png"),
      makeEntry("asset_batch-0002", "two.png")
    ]);

    let duplicateError = "NO_ERROR";
    try {
      await api.saveStoredAssets("project_batch", [
        makeEntry("asset_batch-0003", "three.png"),
        makeEntry("asset_batch-0001", "duplicate.png")
      ]);
    } catch (error) {
      duplicateError = error instanceof Error ? error.message : String(error);
    }
    const afterDuplicate = await api.getStoredAssetTotals("project_batch");

    let checksumError = "NO_ERROR";
    try {
      await api.saveStoredAssets("project_batch", [
        makeEntry("asset_batch-0004", "four.png"),
        makeEntry("asset_batch-0005", "bad.png", "0".repeat(64))
      ]);
    } catch (error) {
      checksumError = error instanceof Error ? error.message : String(error);
    }
    const afterChecksum = await api.getStoredAssetTotals("project_batch");

    return { duplicateError, checksumError, afterDuplicate, afterChecksum };
  });

  expect(result.duplicateError).toBe("ASSET_DUPLICATE_ID");
  expect(result.checksumError).toBe("ASSET_CHECKSUM_MISMATCH");
  expect(result.afterDuplicate).toEqual({ count: 2, sizeBytes: 12 });
  expect(result.afterChecksum).toEqual({ count: 2, sizeBytes: 12 });
});


test("prevents identical content from being stored concurrently in two tabs", async ({ page, context }) => {
  const secondPage = await context.newPage();
  await secondPage.goto("/tests/asset-store-harness.html");
  await expect(secondPage.locator("html")).toHaveAttribute("data-ready", "true");

  const writeSameAsset = targetPage => targetPage.evaluate(async () => {
    const api = window.qengineAssetStore;
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x2a, 0x2b]);
    const blob = new Blob([bytes], { type: "image/png" });
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const sha256 = Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, "0")).join("");
    const assetId = "asset_same-content-" + Math.random().toString(16).slice(2, 12);
    const asset = {
      id: assetId,
      name: "same-content.png",
      path: "assets/image/" + assetId + ".png",
      kind: "image",
      format: "png",
      mimeType: "image/png",
      sizeBytes: blob.size,
      sha256,
      importedAt: new Date().toISOString(),
      source: "user-import",
      validation: "validated",
      preview: { available: true, mode: "image" },
      dependencies: []
    };
    try {
      await api.saveStoredAsset("project_duplicate_race", asset, blob);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  });

  const results = await Promise.all([writeSameAsset(page), writeSameAsset(secondPage)]);
  const totals = await page.evaluate(() => window.qengineAssetStore.getStoredAssetTotals("project_duplicate_race"));
  expect(results.filter(result => result.ok)).toHaveLength(1);
  expect(results.filter(result => !result.ok)).toEqual([{ ok: false, error: "ASSET_DUPLICATE_CHECKSUM" }]);
  expect(totals).toEqual({ count: 1, sizeBytes: 6 });
  await secondPage.close();
});


test("enforces checksum uniqueness for atomic asset batches, including concurrent tabs", async ({ page, context }) => {
  const secondPage = await context.newPage();
  await secondPage.goto("/tests/asset-store-harness.html");
  await expect(secondPage.locator("html")).toHaveAttribute("data-ready", "true");

  const createEntry = async (targetPage, assetId) => targetPage.evaluate(async ({ assetId }) => {
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x31, 0x32]);
    const blob = new Blob([bytes], { type: "image/png" });
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const sha256 = Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, "0")).join("");
    return {
      asset: {
        id: assetId,
        name: assetId + ".png",
        path: "assets/image/" + assetId + ".png",
        kind: "image",
        format: "png",
        mimeType: "image/png",
        sizeBytes: blob.size,
        sha256,
        importedAt: new Date().toISOString(),
        source: "project-import",
        validation: "validated",
        preview: { available: true, mode: "image" },
        dependencies: []
      },
      blob
    };
  }, { assetId });

  const internalDuplicate = await page.evaluate(async () => {
    const api = window.qengineAssetStore;
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x31, 0x32]);
    const blob = new Blob([bytes], { type: "image/png" });
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const sha256 = Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, "0")).join("");
    const makeEntry = id => ({
      asset: {
        id, name: id + ".png", path: "assets/image/" + id + ".png",
        kind: "image", format: "png", mimeType: "image/png", sizeBytes: blob.size,
        sha256, importedAt: new Date().toISOString(), source: "project-import",
        validation: "validated", preview: { available: true, mode: "image" }, dependencies: []
      },
      blob
    });
    try {
      await api.saveStoredAssets("project_batch_internal_duplicate", [
        makeEntry("asset_batch_duplicate_a"),
        makeEntry("asset_batch_duplicate_b")
      ]);
      return "NO_ERROR";
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  });
  expect(internalDuplicate).toBe("ASSET_DUPLICATE_CHECKSUM");
  expect(await page.evaluate(() => window.qengineAssetStore.getStoredAssetTotals("project_batch_internal_duplicate")))
    .toEqual({ count: 0, sizeBytes: 0 });

  const [firstEntry, secondEntry] = await Promise.all([
    createEntry(page, "asset_batch_race_a"),
    createEntry(secondPage, "asset_batch_race_b")
  ]);
  const writeBatch = (targetPage, entry) => targetPage.evaluate(async entry => {
    try {
      await window.qengineAssetStore.saveStoredAssets("project_batch_duplicate_race", [entry]);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  }, entry);

  const results = await Promise.all([
    writeBatch(page, firstEntry),
    writeBatch(secondPage, secondEntry)
  ]);
  expect(results.filter(result => result.ok)).toHaveLength(1);
  expect(results.filter(result => !result.ok)).toEqual([
    { ok: false, error: "ASSET_DUPLICATE_CHECKSUM" }
  ]);
  expect(await page.evaluate(() => window.qengineAssetStore.getStoredAssetTotals("project_batch_duplicate_race")))
    .toEqual({ count: 1, sizeBytes: 6 });
  await secondPage.close();
});
