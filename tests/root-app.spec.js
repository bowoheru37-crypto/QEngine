import { test, expect } from "@playwright/test";
import JSZip from "jszip";
import { mkdir, readFile } from "node:fs/promises";

const modules = [
  "engine/godot/drivers/gles3/rasterizer_scene_gles3.h",
  "engine/godot/drivers/gles3/environment/fog.h",
  "engine/godot/drivers/gles3/environment/gi.h",
  "engine/godot/drivers/gles3/storage/mesh_storage.h",
  "engine/godot/drivers/gles3/storage/light_storage.h",
  "engine/godot/drivers/gles3/storage/material_storage.h",
  "engine/godot/core/math/transform_3d.h",
  "engine/godot/core/math/quaternion.h",
  "engine/godot/core/math/basis.h",
  "engine/godot/core/math/aabb.h",
  "engine/godot/core/math/geometry_3d.h",
  "engine/godot/core/math/delaunay_3d.h",
  "engine/godot/drivers/gles3/shaders/scene.glsl",
  "engine/godot/drivers/gles3/shaders/sky.glsl",
  "engine/godot/drivers/gles3/shaders/tonemap_inc.glsl",
  "engine/godot/drivers/gles3/shaders/effects/glow.glsl"
];

function pngCrc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const typeBytes = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(pngCrc32(Buffer.concat([typeBytes, data])), 0);
  return Buffer.concat([length, typeBytes, data, checksum]);
}

function appendPngQuotaTextChunk(png, payloadBytes) {
  let offset = 8;
  let iendOffset = -1;
  while (offset + 12 <= png.length) {
    const chunkLength = png.readUInt32BE(offset);
    const chunkType = png.toString("ascii", offset + 4, offset + 8);
    if (chunkLength > png.length - offset - 12) {
      throw new Error("Invalid PNG fixture chunk length");
    }
    if (chunkType === "IEND") {
      iendOffset = offset;
      break;
    }
    offset += chunkLength + 12;
  }
  if (iendOffset < 0) throw new Error("PNG fixture is missing IEND");
  const text = Buffer.concat([
    Buffer.from("QuotaFixture", "latin1"),
    Buffer.from([0]),
    Buffer.alloc(payloadBytes, 0x41)
  ]);
  return Buffer.concat([
    png.subarray(0, iendOffset),
    makePngChunk("tEXt", text),
    png.subarray(iendOffset)
  ]);
}

const gameHtml = [
  "<!doctype html>",
  '<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">',
  "<title>QEngine 3D Regression Fixture</title>",
  "<style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#07101d;color:#edf3ff;font:16px system-ui}main{height:100%;display:grid;place-items:center;gap:12px}.scene{width:180px;height:180px;perspective:500px;display:grid;place-items:center}.cube{width:110px;height:110px;background:linear-gradient(135deg,#a4f36c,#1687a7);transform:rotateX(55deg) rotateY(35deg);box-shadow:0 0 45px #a4f36666}button{min-height:52px;padding:0 22px;border:0;border-radius:12px;background:#a4f36c;color:#07101d;font-weight:800}#touchSurface{width:220px;height:60px;border:1px solid #a4f36c;border-radius:12px;display:grid;place-items:center;touch-action:none}</style></head>",
  "<body><main><div class='scene' aria-label='Visual 3D'><div class='cube'></div></div><button id='start' type='button'>Mulai</button><button id='reset' type='button'>Reset skor</button><div id='touchSurface' role='button' aria-label='Area kontrol sentuh'>Sentuh untuk bergerak</div></main>",
  "<script>(()=>{let active=false;const send=(score)=>{try{window.parent.postMessage({type:'qengine-score',score},'*')}catch(_){}};send(0);document.getElementById('start').addEventListener('click',()=>{active=true;send(0)});document.getElementById('reset').addEventListener('click',()=>send(0));window.addEventListener('keydown',(event)=>{if(active&&event.key==='ArrowRight')send(135)});document.getElementById('touchSurface').addEventListener('pointerdown',()=>{if(active)send(135)});})();</script></body></html>"
].join("\n");

const fixture = {
  title: "QEngine Deterministic 3D Fixture",
  dimension: "3D",
  genre: "3D Regression",
  summary: "Deterministic 3D game fixture for mobile touch and keyboard regression.",
  controls: ["ArrowRight", "Touch surface"],
  announcerLine: "Fixture ready.",
  assetManifest: ["Perspective cube", "Touch control", "Score event"],
  htmlGame: gameHtml,
  godotProject: 'config_version=5\n[application]\nconfig/name="QEngine Fixture"\nrun/main_scene="res://scenes/main.tscn"\n[rendering]\nrenderer/rendering_method="gl_compatibility"\nanti_aliasing/quality/msaa_3d=0\n',
  godotMainScene: [
    '[gd_scene load_steps=4 format=3]',
    '[ext_resource type="Shader" path="res://shaders/mobile_fx.gdshader" id="1_shader"]',
    '[sub_resource type="ShaderMaterial" id="ShaderMaterial_fixture"]',
    'shader = ExtResource("1_shader")',
    '[sub_resource type="BoxMesh" id="BoxMesh_fixture"]',
    'size = Vector3(1, 1, 1)',
    'material = SubResource("ShaderMaterial_fixture")',
    '[node name="Main" type="Node3D"]',
    '[node name="WorldEnvironment" type="WorldEnvironment" parent="."]',
    '[node name="Camera3D" type="Camera3D" parent="."]',
    'position = Vector3(0, 1.5, 4)',
    'current = true',
    '[node name="DirectionalLight3D" type="DirectionalLight3D" parent="."]',
    '[node name="MeshInstance3D" type="MeshInstance3D" parent="."]',
    'mesh = SubResource("BoxMesh_fixture")'
  ].join("\n"),
  godotMainScript: "extends Node3D\n@onready var cube: MeshInstance3D = $MeshInstance3D\nfunc _process(delta: float) -> void:\n    cube.rotate_y(delta)\n",
  godotAssetsScript: "extends Node\nfunc create_material() -> StandardMaterial3D:\n return StandardMaterial3D.new()\n",
  godotShader: "shader_type spatial;\nrender_mode diffuse_lambert, specular_schlick_ggx;\nvoid fragment() { ALBEDO = vec3(0.2, 0.8, 0.4); }\n",
  godotExportPreset: [
    '[preset.0]',
    'name="Web"',
    'platform="Web"',
    'runnable=true',
    'advanced_options=false',
    'dedicated_server=false',
    'custom_features=""',
    'export_filter="all_resources"',
    'include_filter=""',
    'exclude_filter=""',
    'export_path="build/web/index.html"',
    'patches=PackedStringArray()',
    'encryption_include_filters=""',
    'encryption_exclude_filters=""',
    'encrypt_pck=false',
    'encrypt_directory=false',
    'script_export_mode=2',
    '',
    '[preset.0.options]',
    'custom_template/debug=""',
    'custom_template/release=""',
    'variant/extensions_support=false',
    'variant/thread_support=false',
    'vram_texture_compression/for_desktop=true',
    'vram_texture_compression/for_mobile=true',
    'html/export_icon=true',
    'html/custom_html_shell=""',
    'html/head_include=""',
    'html/canvas_resize_policy=2',
    'html/focus_canvas_on_start=true',
    'html/experimental_virtual_keyboard=true',
    'progressive_web_app/enabled=false',
    'progressive_web_app/ensure_cross_origin_isolation_headers=false',
    'progressive_web_app/offline_page=""',
    'progressive_web_app/display=0',
    'progressive_web_app/orientation=1',
    'progressive_web_app/icon_144x144=""',
    'progressive_web_app/icon_180x180=""',
    'progressive_web_app/icon_512x512=""',
    'progressive_web_app/background_color=Color(0, 0, 0, 1)'
  ].join("\n"),
  engineeringPrompt: "Deterministic fixture.",
  godotModules: modules,
  promptUsed: "Deterministic mobile 3D test fixture."
};

async function mockExternalServices(page) {
  await page.route("https://fonts.googleapis.com/**", route => route.fulfill({ status: 200, contentType: "text/css", body: "" }));
  await page.route("https://fonts.gstatic.com/**", route => route.fulfill({ status: 200, body: "" }));
  await page.route("https://firestore.googleapis.com/**", route => route.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
  await page.route("https://identitytoolkit.googleapis.com/**", route => route.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
  await page.route("https://securetoken.googleapis.com/**", route => route.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
}

test("root React app generates a 3D fixture, receives keyboard/touch score and exports the Godot ZIP", async ({ page }) => {
  const consoleErrors = [];
  const pageErrors = [];
  const authEntryRequests = [];
  const authSdkRequests = [];
  page.on("request", request => {
    const requestPath = new URL(request.url()).pathname;
    if (requestPath.includes("/assets/firebaseAuth-") && requestPath.endsWith(".js")) {
      authEntryRequests.push(request.url());
    }
    if (requestPath.includes("/assets/index.esm-") && requestPath.endsWith(".js")) {
      authSdkRequests.push(request.url());
    }
  });
  page.on("console", message => { if (message.type() === "error") consoleErrors.push(message.text()); });
  page.on("pageerror", error => pageErrors.push(error.message));
  await mockExternalServices(page);
  await page.route("**/api/games/generate-stream", route => {
    const body = [
      'event: progress\ndata: {"id":"indexing","status":"done","label":"Fixture modules indexed"}',
      'event: complete\ndata: ' + JSON.stringify({ game: fixture })
    ].join("\n\n") + "\n\n";
    return route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      headers: { "cache-control": "no-cache" },
      body
    });
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Mau bikin game apa?" })).toBeVisible();
  // The guest generator must not download the Firebase Auth entry chunk on
  // initial page load or while using a local game workspace. Opening the Studio menu below is the explicit account workflow.
  expect(authEntryRequests).toHaveLength(0);
  await page.getByPlaceholder("Tulis ide game Anda di sini...").fill("Generate deterministic 3D fixture");
  await page.getByRole("button", { name: "Buat Game" }).click();

  const game = page.frameLocator("iframe");
  await expect(game.getByRole("button", { name: "Mulai" })).toBeVisible();
  // The local workspace stays usable while the configured app may restore
  // Firebase's persisted session in the background after the initial paint.
  await game.getByRole("button", { name: "Mulai" }).click();
  await expect(page.getByTestId("game-score")).toHaveText("0");

  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("game-score")).toHaveText("135");

  await game.getByRole("button", { name: "Reset skor" }).click();
  await expect(page.getByTestId("game-score")).toHaveText("0");
  await game.locator("#touchSurface").tap();
  await expect(page.getByTestId("game-score")).toHaveText("135");

  await page.getByRole("button", { name: "Menu lainnya" }).click();
  await expect(page.getByText("Menu Studio")).toBeVisible();
  await expect.poll(() => authEntryRequests.length).toBe(1);
  await expect.poll(() => authSdkRequests.length).toBe(1);
  const downloadPromise = page.waitForEvent("download");
  await page.getByText("Unduh Proyek Godot 4 (.zip)").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toContain("godot4.zip");
  await mkdir("artifacts", { recursive: true });
  await download.saveAs("artifacts/qengine-godot4-fixture.zip");
  const zip = await JSZip.loadAsync(await readFile("artifacts/qengine-godot4-fixture.zip"));
  for (const file of ["project.godot", "scenes/main.tscn", "scripts/main.gd", "scripts/assets.gd", "shaders/mobile_fx.gdshader", "export_presets.cfg", "engine-modules/manifest.json"]) {
    expect(zip.file(file), "missing ZIP entry " + file).not.toBeNull();
  }
  const project = await zip.file("project.godot").async("string");
  const scene = await zip.file("scenes/main.tscn").async("string");
  expect(project).toContain('renderer/rendering_method="gl_compatibility"');
  expect(project).toContain("anti_aliasing/quality/msaa_3d=0");
  for (const node of ["Node3D", "Camera3D", "WorldEnvironment", "DirectionalLight3D"]) expect(scene).toContain('type="' + node + '"');
  const moduleManifest = JSON.parse(await zip.file("engine-modules/manifest.json").async("string"));
  expect(moduleManifest.modules).toHaveLength(16);
  expect(moduleManifest.bundledSourceFiles).toBe(true);
  expect(moduleManifest.modules.map(file => file.path)).toEqual(modules);
  for (const path of modules) {
    expect(zip.file(path), "missing full Godot source module " + path).not.toBeNull();
    expect((await zip.file(path).async("string")).length).toBeGreaterThan(100);
  }

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});


test("Project Asset Studio imports, previews, downloads, deletes and releases project URLs", async ({ page }) => {
  await page.addInitScript(() => {
    const audit = { created: [], revoked: [] };
    window.__qengineAssetUrlAudit = audit;
    const createObjectUrl = URL.createObjectURL.bind(URL);
    const revokeObjectUrl = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (blob) => {
      const url = createObjectUrl(blob);
      audit.created.push(url);
      return url;
    };
    URL.revokeObjectURL = (url) => {
      audit.revoked.push(url);
      revokeObjectUrl(url);
    };
  });
  await mockExternalServices(page);
  await page.route("**/api/games/generate-stream", route => {
    const body = [
      'event: progress\ndata: {"id":"generating","status":"done","label":"Fixture ready"}',
      'event: complete\ndata: ' + JSON.stringify({ game: fixture })
    ].join("\n\n") + "\n\n";
    return route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      headers: { "cache-control": "no-cache" },
      body
    });
  });

  await page.goto("/");
  // Warm the lazy-loaded Asset Studio views without a project. ProjectAssetLibrary
  // returns its empty-project guidance here and does not open the IndexedDB store.
  await page.getByRole("button", { name: "Asset Studio" }).click();
  await expect(page.getByRole("heading", { name: "Pustaka Aset Proyek" })).toBeVisible();
  await expect(page.getByText(/Pilih atau buat game yang memiliki ID proyek tetap/)).toBeVisible();
  await page.getByRole("button", { name: "Generator", exact: true }).click();

  await page.getByPlaceholder("Tulis ide game Anda di sini...").fill("Project asset workspace fixture");
  await page.getByRole("button", { name: "Buat Game" }).click();
  await expect(page.frameLocator("iframe").getByRole("button", { name: "Mulai" })).toBeVisible();

  // Generated games open in workspace view; return to home while retaining the active project.
  await page.getByRole("button", { name: "Buat game baru" }).click();
  // Returning from the game workspace selects the home prompt view. Reopen Asset Studio
  // explicitly before asserting or exercising the project-scoped asset controls.
  await page.getByRole("button", { name: "Asset Studio" }).click();
  await expect(page.getByRole("heading", { name: "Pustaka Aset Proyek" })).toBeVisible();
  // Install the quota override before ProjectAssetLibrary opens IndexedDB.
  // This mirrors the isolated asset-store quota regression and tests the real UI recovery path.
  const cdp = await page.context().newCDPSession(page);
  const origin = new URL(page.url()).origin;
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAAWgmWQ0AAAAASUVORK5CYII=",
    "base64"
  );
  const input = page.locator("label").filter({ hasText: "Tambah aset" }).locator('input[type="file"]');
  await expect(input).toHaveAttribute("accept", ".png,.webp,.gif,.svg,.mp3,.ogg,.wav,.aac,.mid,.midi");

  // Browser accept filters are only a UX hint: a crafted file selection must
  // still be rejected by byte-level format inspection before IndexedDB writes.
  await input.setInputFiles({
    name: "untrusted.html",
    mimeType: "text/html",
    buffer: Buffer.from("<!doctype html><script>alert(1)</script>")
  });
  await expect(page.getByRole("alert")).toContainText("Format file belum didukung");
  await expect(page.getByText("Belum ada aset pada proyek ini.")).toBeVisible();

  try {
    await cdp.send("Storage.overrideQuotaForOrigin", { origin, quotaSize: 1 });
    const limitedQuota = await cdp.send("Storage.getUsageAndQuota", { origin });
    expect(limitedQuota.overrideActive).toBe(true);
    expect(limitedQuota.quota).toBe(1);

    await page.getByRole("button", { name: "Asset Studio" }).click();
    await expect(page.getByRole("heading", { name: "Pustaka Aset Proyek" })).toBeVisible();

    // Add a valid CRC-protected ancillary PNG text chunk so the file remains
    // structurally valid while exceeding the enforced one-byte origin quota.
    const quotaPng = appendPngQuotaTextChunk(png, 64 * 1024);
    await input.setInputFiles({ name: "quota-blocked.png", mimeType: "image/png", buffer: quotaPng });
    await expect(page.getByRole("alert")).toContainText("Penyimpanan browser penuh");
    await expect(page.getByRole("alert")).toContainText("pilih Tambah aset untuk mencoba lagi");
    await expect(page.getByText("Belum ada aset pada proyek ini.")).toBeVisible();
  } finally {
    // Restore quota before asserting a successful retry.
    await cdp.send("Storage.overrideQuotaForOrigin", { origin }).catch(() => {});
    await cdp.detach();
  }

  // Retry through the real UI after quota recovery, then exercise preview/download/delete.
  await input.setInputFiles({ name: "quota-retry.png", mimeType: "image/png", buffer: png });
  await expect(page.getByRole("button", { name: "quota-retry.png" })).toBeVisible();
  const preview = page.locator('img[alt="quota-retry.png"]');
  await expect(preview).toBeVisible();
  await expect.poll(() => preview.evaluate((image) => image.complete && image.naturalWidth === 1 && image.naturalHeight === 1)).toBe(true);
  const previewUrl = await preview.evaluate((image) => image.src);

  const bundleDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Ekspor aset ZIP" }).click();
  const bundleDownload = await bundleDownloadPromise;
  expect(bundleDownload.suggestedFilename()).toMatch(/^qengine-assets-.*\.zip$/);
  const bundlePath = await bundleDownload.path();
  expect(bundlePath).toBeTruthy();
  const bundleBytes = await readFile(bundlePath);

  const previewPanel = page.getByTestId("project-asset-preview");
  const downloadPromise = page.waitForEvent("download");
  await previewPanel.getByRole("button", { name: "Unduh" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("quota-retry.png");
  const createdUrls = await page.evaluate(() => window.__qengineAssetUrlAudit.created);
  let downloadUrls = createdUrls.filter((url) => url !== previewUrl);
  expect(createdUrls).toContain(previewUrl);
  expect(downloadUrls).toHaveLength(2);

  page.once("dialog", dialog => dialog.accept());
  await previewPanel.getByRole("button", { name: "Hapus" }).click();
  await expect(page.getByText("Belum ada aset pada proyek ini.")).toBeVisible();
  await expect.poll(() => page.evaluate((url) => window.__qengineAssetUrlAudit.revoked.includes(url), previewUrl)).toBe(true);

  // Re-import the exported project ZIP to verify manifest, CRC, SHA and atomic storage end to end.
  const zipInput = page.locator("label").filter({ hasText: "Impor aset ZIP" }).locator('input[type="file"]');
  await zipInput.setInputFiles({
    name: bundleDownload.suggestedFilename(),
    mimeType: "application/zip",
    buffer: bundleBytes
  });
  await expect(page.getByRole("button", { name: "quota-retry.png" })).toBeVisible();
  await expect(page.getByText(/Impor bundle selesai: 1 aset baru/)).toBeVisible();

  // Persist a graph containing the imported asset, then export graph + binaries.
  await page.getByRole("button", { name: "Simpan graph" }).click();
  await expect(page.getByText(/Snapshot graph tersimpan · revision 1 · 1 aset/)).toBeVisible();

  // Create all canonical world document kinds in the schema editor and persist them.
  const worldEditor = page.getByRole("region", { name: "Editor Dokumen Scene / Map / Level" });
  await worldEditor.getByRole("button", { name: "+ Scene" }).click();
  await worldEditor.getByRole("button", { name: "+ Map" }).click();
  await worldEditor.getByRole("button", { name: "+ Level" }).click();
  await worldEditor.getByRole("button", { name: "Validasi & Simpan" }).click();
  await expect(worldEditor.getByText(/Graph tersimpan · revision 2 · 3 dokumen/)).toBeVisible();
  await worldEditor.getByRole("button", { name: "Muat ulang" }).click();
  await expect(worldEditor.getByText("New Scene")).toBeVisible();
  await expect(worldEditor.getByText("New Map")).toBeVisible();
  await expect(worldEditor.getByText("New Level")).toBeVisible();
  const graphDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Ekspor graph ZIP" }).click();
  const graphDownload = await graphDownloadPromise;
  expect(graphDownload.suggestedFilename()).toMatch(/^qengine-project-.*\.zip$/);
  const graphPath = await graphDownload.path();
  expect(graphPath).toBeTruthy();
  const graphBytes = await readFile(graphPath);
  downloadUrls = (await page.evaluate(() => window.__qengineAssetUrlAudit.created)).filter((url) => url !== previewUrl);

  // Removing a binary also advances the graph revision and removes its manifest record.
  page.once("dialog", dialog => dialog.accept());
  await previewPanel.getByRole("button", { name: "Hapus" }).click();
  await expect(page.getByText("Belum ada aset pada proyek ini.")).toBeVisible();
  await expect(page.getByText(/Graph proyek: tersimpan · revision 3/)).toBeVisible();

  // Restore the project graph archive; IDs, metadata, references and bytes must survive.
  const graphInput = page.locator("label").filter({ hasText: "Impor graph ZIP" }).locator('input[type="file"]');
  page.once("dialog", dialog => dialog.accept());
  await graphInput.setInputFiles({
    name: graphDownload.suggestedFilename(),
    mimeType: "application/zip",
    buffer: graphBytes
  });
  await expect(page.getByRole("button", { name: "quota-retry.png" })).toBeVisible();
  await expect(page.getByText(/Impor graph selesai: 1 aset baru, 0 aset yang sudah ada digunakan. Graph tersimpan revision 4/)).toBeVisible();
  await expect(page.locator('img[alt="quota-retry.png"]')).toBeVisible();
  await expect(worldEditor.getByText("New Scene")).toBeVisible();
  await expect(worldEditor.getByText("New Map")).toBeVisible();
  await expect(worldEditor.getByText("New Level")).toBeVisible();

  // Delete once more, save an empty graph, then verify revision recovery after remount.
  page.once("dialog", dialog => dialog.accept());
  await previewPanel.getByRole("button", { name: "Hapus" }).click();
  await expect(page.getByText("Belum ada aset pada proyek ini.")).toBeVisible();
  await expect(page.getByText(/Graph proyek: tersimpan · revision 5/)).toBeVisible();
  await page.getByRole("button", { name: "Simpan graph" }).click();
  await expect(page.getByText(/Snapshot graph tersimpan · revision 6 · 0 aset/)).toBeVisible();
  await page.getByRole("button", { name: "Generator", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pustaka Aset Proyek" })).toHaveCount(0);
  await page.getByRole("button", { name: "Asset Studio" }).click();
  await expect(page.getByRole("heading", { name: "Pustaka Aset Proyek" })).toBeVisible();
  await expect(page.getByText(/Graph proyek: tersimpan · revision 6/)).toBeVisible();

  // Switching tabs unmounts ProjectAssetLibrary and releases the pending download URL.
  await page.getByRole("button", { name: "Generator", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pustaka Aset Proyek" })).toHaveCount(0);
  await expect.poll(() => page.evaluate((urls) =>
    urls.every((url) => window.__qengineAssetUrlAudit.revoked.includes(url)), downloadUrls
  )).toBe(true);

});

test("Godot source endpoint serves 16 full allowlisted modules and rejects traversal", async ({ request }) => {
  const valid = await request.post("/api/godot/modules", { data: { paths: modules } });
  expect(valid.ok()).toBe(true);
  const payload = await valid.json();
  expect(payload.files).toHaveLength(16);
  expect(payload.files.map(file => file.path)).toEqual(modules);
  expect(payload.files.every(file => typeof file.content === "string" && file.content.length > 100)).toBe(true);
  expect(payload.files.reduce((sum, file) => sum + file.size, 0)).toBeLessThan(2 * 1024 * 1024);

  const traversal = await request.post("/api/godot/modules", {
    data: { paths: [...modules.slice(0, 15), "engine/godot/../../package.json"] }
  });
  expect(traversal.status()).toBe(400);
});

test("Godot source snippet endpoint enforces a per-IP request limit", async ({ request }) => {
  const url = "/api/godot/source?file=engine/godot/core/math/transform_3d.h";
  let response;
  for (let index = 0; index < 30; index += 1) {
    response = await request.get(url);
    expect(response.ok()).toBe(true);
  }
  const limited = await request.get(url);
  expect(limited.status()).toBe(429);
  expect(Number(limited.headers()["retry-after"])).toBeGreaterThan(0);
});

test("production reference URLs reject private destinations and unapproved public hosts", async ({ request }) => {
  const privateUrls = [
    "http://127.0.0.1",
    "http://10.0.0.1",
    "http://169.254.169.254",
    "http://192.168.1.1",
    "http://[::1]",
    "http://metadata.google.internal",
    "https://example.com"
  ];
  for (const referenceUrl of privateUrls) {
    const response = await request.post("/api/games/generate-stream", {
      data: { prompt: "Validate this reference safely", referenceUrl }
    });
    expect(response.status(), "private URL should be rejected: " + referenceUrl).toBe(400);
  }
});

test("expensive refinement API is rate limited per client IP", async ({ request }) => {
  for (let index = 0; index < 12; index += 1) {
    const response = await request.post("/api/games/refine", { data: { instruction: "x" } });
    expect(response.status()).toBe(400);
  }
  const limited = await request.post("/api/games/refine", { data: { instruction: "x" } });
  expect(limited.status()).toBe(429);
  expect(Number(limited.headers()["retry-after"])).toBeGreaterThan(0);
});

test("production PWA shell is controlled by the service worker and reloads offline", async ({ page, context }) => {
  await mockExternalServices(page);
  await page.goto("/");
  const registered = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return Boolean(registration.active);
  });
  expect(registered).toBe(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Mau bikin game apa?" })).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Mau bikin game apa?" })).toBeVisible();
});

test("Prompt Studio hands the complete browser-game engineering brief to the browser-only generator and refiner", async ({ page }) => {
  let generationPayload;
  let refinementPayload;
  await mockExternalServices(page);
  await page.route("**/api/games/generate-stream", async route => {
    generationPayload = route.request().postDataJSON();
    const browserOnlyGame = {
      ...fixture,
      godotProject: "",
      godotMainScene: "",
      godotMainScript: "",
      godotAssetsScript: "",
      godotShader: "",
      godotExportPreset: "",
      godotModules: []
    };
    const body = [
      'event: progress\ndata: {"id":"generating","status":"done","label":"Fixture ready"}',
      'event: complete\ndata: ' + JSON.stringify({ game: browserOnlyGame })
    ].join("\n\n") + "\n\n";
    await route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      headers: { "cache-control": "no-cache" },
      body
    });
  });
  await page.route("**/api/games/refine", async route => {
    refinementPayload = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        title: "Refined Browser Fixture",
        summary: "Browser-only refinement succeeded.",
        changeNotes: "Added a pause affordance.",
        htmlGame: gameHtml,
        godotMainScene: "",
        godotMainScript: ""
      })
    });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Prompt Studio" }).click();
  await page.getByLabel("Nama Proyek").fill("Complete Brief Regression");
  await page.getByLabel("Tujuan Aplikasi / Game").fill("Browser game with a deterministic touch-first loop");
  await page.getByLabel("Jenis Produk").selectOption("Simulation / Visualization");
  await page.getByLabel("Target Audiens").fill("Educators and science learners");
  await page.getByLabel("Minimum OS / Browser").fill("Android Chrome 120+ and current desktop browsers");
  await page.getByLabel("Kelas Perangkat / Resource Budget").fill("Low-memory Android; target 30-60fps with bounded memory");
  await page.getByLabel("Batasan & Prioritas").fill("No paid dependencies; offline-first; ship a small initial bundle");
  await page.getByLabel("Kedalaman & Deliverable").fill("Implementation plan, source code, automated tests, deployment and rollback evidence");
  await page.getByLabel("URL Repository (Opsional)").fill("https://github.com/example/browser-game");
  await page.getByLabel("Konteks Repository (Opsional)").fill("Existing React/Vite app; preserve current API contracts.");
  await page.getByLabel("Fitur Inti (satu per baris)").fill("Touch controls\nKeyboard controls\nOffline recovery");
  await page.getByRole("button", { name: "Generate Playable Game dari Brief Ini" }).click();

  await expect.poll(() => generationPayload?.prompt || "").toContain("Complete Brief Regression");
  expect(generationPayload.prompt).toContain("Repository & Architecture Context");
  expect(generationPayload.prompt).toContain("https://github.com/example/browser-game");
  expect(generationPayload.prompt).toContain("Existing React/Vite app; preserve current API contracts.");
  expect(generationPayload.prompt).toContain("Touch controls");
  expect(generationPayload.prompt).toContain("Keyboard controls");
  expect(generationPayload.prompt).toContain("Quality Attributes");
  expect(generationPayload.prompt).toContain("Performance & battery");
  expect(generationPayload.prompt).toContain("Jenis: Simulation / Visualization");
  expect(generationPayload.prompt).toContain("Educators and science learners");
  expect(generationPayload.prompt).toContain("Android Chrome 120+ and current desktop browsers");
  expect(generationPayload.prompt).toContain("Low-memory Android; target 30-60fps with bounded memory");
  expect(generationPayload.prompt).toContain("No paid dependencies; offline-first; ship a small initial bundle");
  expect(generationPayload.prompt).toContain("Implementation plan, source code, automated tests, deployment and rollback evidence");
  expect(generationPayload.prompt).toContain("browser-first");
  expect(generationPayload.prompt).toContain("native Android/desktop");
  expect(generationPayload.prompt.length).toBeGreaterThan(2000);
  expect(generationPayload.prompt.length).toBeLessThanOrEqual(12000);
  expect(generationPayload.targetPlatform).toContain("Browser");
  expect(generationPayload.includeGodot).toBe(false);
  await expect(page.getByPlaceholder("Ubah gameplay atau tambah fitur...")).toBeVisible();

  await page.getByPlaceholder("Ubah gameplay atau tambah fitur...").fill("Add a pause button");
  await page.getByRole("button", { name: "Terapkan perubahan" }).click();
  await expect.poll(() => refinementPayload?.instruction || "").toBe("Add a pause button");
  expect(refinementPayload.currentGame.htmlGame).toContain("<!doctype html>");
  expect(refinementPayload.currentGame.godotMainScene).toBe("");
  expect(refinementPayload.currentGame.godotMainScript).toBe("");
});



test("Prompt Studio runs local GGUF refinement and routes the reviewed result to offline generation only", async ({ page }) => {
  const localRequests = [];
  let completionPayload;
  let hostedGenerationCalls = 0;
  await page.route("http://127.0.0.1:9931/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    localRequests.push({ method: request.method(), path: url.pathname, headers: request.headers() });

    if (request.method() === "OPTIONS") {
      await route.fulfill({
        status: 204,
        headers: {
          "access-control-allow-origin": "http://127.0.0.1:3000",
          "access-control-allow-methods": "GET, POST, OPTIONS",
          "access-control-allow-headers": "content-type",
          "access-control-max-age": "600"
        },
        body: ""
      });
      return;
    }

    if (url.pathname === "/health" && request.method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "access-control-allow-origin": "http://127.0.0.1:3000" },
        body: JSON.stringify({ status: "ok" })
      });
      return;
    }

    if (url.pathname === "/v1/chat/completions" && request.method() === "POST") {
      completionPayload = request.postDataJSON();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "access-control-allow-origin": "http://127.0.0.1:3000" },
        body: JSON.stringify({
          model: "qengine-test-gguf",
          choices: [{
            message: {
              role: "assistant",
              content: "# Add a moonlit waterfall, layered fog, stone bridge and village silhouettes\n\nBuild a playable forest platformer with distinct platforms, a moving camera, readable touch controls, and locally generated offline assets. Preserve all project constraints."
            },
            finish_reason: "stop"
          }]
        })
      });
      return;
    }

    await route.fulfill({ status: 404, headers: { "access-control-allow-origin": "http://127.0.0.1:3000" }, body: "" });
  });
  page.on("request", request => {
    if (request.url().includes("/api/games/generate-stream")
      || request.url().includes("/api/ai/assist")) hostedGenerationCalls += 1;
  });

  // Chrome 160 enforces Loopback Network Access. Grant only this test origin so the mocked llama-server can be reached after the explicit button gesture.
  await page.context().grantPermissions(["local-network-access"], { origin: "http://127.0.0.1:3000" });
  await page.goto("/");
  await page.getByRole("button", { name: "Prompt Studio" }).click();
  const panel = page.getByTestId("local-gguf-assistant");
  await expect(panel).toBeVisible();
  expect(localRequests).toHaveLength(0); // No local-network requests are made before an explicit button click.

  const refineButton = panel.getByRole("button", { name: "Perkaya prompt secara lokal" });
  await page.getByLabel("Nama Proyek").fill("ghp_12345678901234567890");
  await expect(refineButton).toBeDisabled();
  await page.getByLabel("Nama Proyek").fill("Offline Forest Platformer");

  await panel.getByRole("button", { name: "Periksa model lokal" }).click();
  await expect(panel.getByText("Model siap")).toBeVisible();

  await refineButton.click();
  const candidate = panel.locator("pre");
  await expect(candidate).toContainText("moonlit waterfall", { timeout: 20_000 });
  expect(completionPayload?.stream).toBe(false);
  expect(completionPayload?.messages?.[1]?.content).toContain("Offline Forest Platformer");
  expect(localRequests.some(request => request.path === "/health" && request.method === "GET")).toBe(true);
  expect(localRequests.some(request => request.path === "/v1/chat/completions" && request.method === "POST")).toBe(true);
  expect(localRequests.some(request => Object.keys(request.headers).some(name => name.toLowerCase() === "authorization"))).toBe(false);

  await panel.getByRole("button", { name: "Gunakan catatan & generate game offline" }).click();

  // The refined candidate asks for an unsupported offline platformer. The
  // offline preflight must stop and ask for an explicit supported genre rather
  // than silently substituting a generic game.
  const clarification = page.getByRole("region", { name: "Konfirmasi spesifikasi game" });
  await expect(clarification).toBeVisible();
  await page.getByLabel("Genre offline yang dipilih").selectOption({ label: "Top-down shooter" });
  await clarification.getByRole("button", { name: "Konfirmasi & buat" }).click();

  await expect(page.frameLocator("iframe").locator("canvas").first()).toBeVisible({ timeout: 30_000 });
  await expect(page.frameLocator("iframe").locator("#mode")).toContainText(/shooter/i);
  expect(hostedGenerationCalls).toBe(0);
  const settings = await page.evaluate(() => JSON.parse(localStorage.getItem("qengine-local-ai-settings-v1") || "{}"));
  expect(settings.languageModelBaseUrl).toBe("http://127.0.0.1:9931");
});

test("Prompt Studio selects verified repository capabilities and hands the compiled brief to the game generator", async ({ page }) => {
  const submitted = [];
  await page.route("**/api/games/generate-stream", async route => {
    submitted.push(route.request().postDataJSON());
    const body = [
      'event: progress\ndata: {"id":"indexing","status":"done","label":"Fixture modules indexed"}',
      'event: complete\ndata: ' + JSON.stringify({ game: fixture })
    ].join("\n\n") + "\n\n";
    await route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      headers: { "cache-control": "no-cache" },
      body
    });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Prompt Studio" }).click();
  await expect(page.getByText("Modul Kapabilitas Repository QEngine")).toBeVisible();

  const offlineModule = page.locator("label").filter({ hasText: "Offline procedural game & asset generation" });
  const memoryModule = page.locator("label").filter({ hasText: "User-scoped Local AI Learning Memory" });
  const diffusionModule = page.locator("label").filter({ hasText: "Local diffusion image & media generation" });
  await expect(offlineModule.locator('input[type="checkbox"]')).toBeChecked();
  await expect(memoryModule.locator('input[type="checkbox"]')).toBeChecked();
  await diffusionModule.locator('input[type="checkbox"]').check();

  const planningModule = page.locator("label").filter({ hasText: "Mungil concept planning adapter" });
  await planningModule.locator('input[type="checkbox"]').check();
  const preview = page.locator("pre").first();
  await expect(preview).toContainText("src/lib/offlineGameGenerator.ts");
  await expect(preview).toContainText("src/lib/aiLearningMemory.ts");
  await expect(preview).toContainText("src/lib/localDiffusionTurnaround.ts");
  await expect(preview).toContainText("not LLM/diffusion inference");
  await expect(preview).toContainText("retrieval memory, not model fine-tuning");
  await expect(preview).toContainText("eight generated frames are currently stored individually");
  await expect(preview).toContainText("server/mungilPlanningAdapter.ts");
  await expect(preview).toContainText("QENGINE_MUNGIL_PLANNING_ENABLED=true");
  await expect(preview).toContainText("Disabled by default");
  await expect(page.getByRole("button", { name: /Generate Playable Game dari Brief Ini/ })).toBeEnabled();

  await page.getByRole("button", { name: /Generate Playable Game dari Brief Ini/ }).click();
  await expect(page.frameLocator("iframe").getByRole("button", { name: "Mulai" })).toBeVisible();
  expect(submitted).toHaveLength(1);
  expect(submitted[0].prompt).toContain("Selected repository capability modules");
  expect(submitted[0].prompt).toContain("src/lib/offlineGameGenerator.ts");
  expect(submitted[0].prompt).toContain("src/lib/aiLearningMemory.ts");
  expect(submitted[0].prompt).toContain("src/lib/localDiffusionTurnaround.ts");
  expect(submitted[0].prompt).toContain("server/mungilPlanningAdapter.ts");
  expect(submitted[0].prompt).toContain("QENGINE_MUNGIL_PLANNING_ENABLED=true");
  expect(submitted[0].prompt).toContain("A repository URL is not proof of access");
});

test("Firebase auth stays code-split after first paint and quick prompt presets stay intent-loaded", async ({ page }) => {
  const firebaseChunkRequests = [];
  const presetChunkRequests = [];
  page.on("request", request => {
    if (request.url().includes("firebaseAuth-") || request.url().includes("firebase-")) firebaseChunkRequests.push(request.url());
    if (/promptPresets-[^/]+\.js/.test(request.url())) presetChunkRequests.push(request.url());
  });

  await mockExternalServices(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Mau bikin game apa?" })).toBeVisible();
  // The auth SDK remains a separate chunk; a configured app may load it after
  // the first paint to recover a Firebase-persisted session without a UI action.
  expect(presetChunkRequests).toHaveLength(0);

  await page.getByRole("button", { name: "Tampilkan preset cepat" }).click();
  await expect(page.getByRole("button", { name: "Space Boss Shooter" })).toBeVisible();
  await expect.poll(() => presetChunkRequests.length, { timeout: 5000 }).toBe(1);

  await page.getByRole("button", { name: "Menu lainnya" }).click();
  await expect(page.getByText("Menu Studio")).toBeVisible();
  await expect.poll(() => firebaseChunkRequests.length, { timeout: 5000 }).toBe(1);
});

test("starter game payload is fetched only after the user selects the starter game", async ({ page }) => {
  const starterChunkRequests = [];
  page.on("request", request => {
    if (request.url().includes("starterGame-") && request.url().endsWith(".js")) starterChunkRequests.push(request.url());
  });

  await mockExternalServices(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Mau bikin game apa?" })).toBeVisible();
  expect(starterChunkRequests).toHaveLength(0);

  await page.getByRole("button", { name: "Menu lainnya" }).click();
  await page.getByRole("button", { name: "Orbital Core Defender" }).click();

  await expect(page.locator('iframe[title="Orbital Core Defender"]')).toBeVisible();
  await expect(page.frameLocator('iframe[title="Orbital Core Defender"]').getByRole("button", { name: "Start Game" })).toBeVisible();
  await expect.poll(() => starterChunkRequests.length).toBe(1);
});

test("Project Asset Library imports MIDI as event data and preserves it in a ZIP export", async ({ page }) => {
  await mockExternalServices(page);
  await page.route("**/api/games/generate-stream", route => {
    const body = [
      'event: progress\ndata: {"id":"generating","status":"done","label":"Fixture ready"}',
      'event: complete\ndata: ' + JSON.stringify({ game: fixture })
    ].join("\n\n") + "\n\n";
    return route.fulfill({ status: 200, contentType: "text/event-stream", headers: { "cache-control": "no-cache" }, body });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Asset Studio" }).click();
  await page.getByRole("button", { name: "Generator", exact: true }).click();
  await page.getByPlaceholder("Tulis ide game Anda di sini...").fill("MIDI project asset fixture");
  await page.getByRole("button", { name: "Buat Game" }).click();
  await expect(page.frameLocator("iframe").getByRole("button", { name: "Mulai" })).toBeVisible();
  await page.getByRole("button", { name: "Buat game baru" }).click();
  await page.getByRole("button", { name: "Asset Studio" }).click();
  await expect(page.getByText("Tambahkan gambar, audio, atau MIDI ke pustaka proyek. Pratinjau MIDI tersedia secara sederhana.")).toBeVisible();

  const midi = Buffer.from([
    0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 1, 0xe0,
    0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, 13,
    0, 0x90, 60, 100, 0x83, 0x60, 0x80, 60, 0, 0, 0xff, 0x2f, 0,
  ]);
  const input = page.locator("label").filter({ hasText: "Tambah aset" }).locator('input[type="file"]');
  await input.setInputFiles({ name: "score.mid", mimeType: "audio/midi", buffer: midi });
  const row = page.getByRole("button", { name: /score\.mid/ });
  await expect(row).toBeVisible();
  await expect(row).toContainText("Musik MIDI");
  await row.click();
  await expect(page.getByText("Pratinjau nada sintetis sederhana · maksimal 30 detik.")).toBeVisible();
  const playPreview = page.getByRole("button", { name: "Putar pratinjau" });
  await expect(playPreview).toBeEnabled();
  await playPreview.click();
  const stopPreview = page.getByRole("button", { name: "Hentikan pratinjau" });
  await expect(stopPreview).toBeVisible();
  await stopPreview.click();
  await expect(page.getByRole("button", { name: "Putar pratinjau" })).toBeVisible();

  const jpeg = Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAUDBAQEAwUEBAQFBQUGBwwIBwcHBw8LCwkMEQ8SEhEPERETFhwXExQaFRERGCEYGh0dHx8fExciJCIeJBweHx7/2wBDAQQUFBQcGBw4ICA4eFBEUHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh7/wAARCAABAAEDAREAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDgq+iPBP/Z", "base64");
  await input.setInputFiles({ name: "portrait.jpg", mimeType: "image/jpeg", buffer: jpeg });
  const jpegRow = page.getByRole("button", { name: /portrait\.jpg/ });
  await expect(jpegRow).toBeVisible();
  await jpegRow.click();
  await expect(page.locator('img[alt="portrait.jpg"]')).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Ekspor aset ZIP" }).click();
  const download = await downloadPromise;
  const archive = await JSZip.loadAsync(await readFile(await download.path()));
  const manifest = JSON.parse(await archive.file("qengine-assets.json").async("string"));
  expect(manifest.assets).toHaveLength(2);
  const midiRecord = manifest.assets.find(asset => asset.name === "score.mid");
  const jpegRecord = manifest.assets.find(asset => asset.name === "portrait.jpg");
  expect(midiRecord).toMatchObject({ kind: "midi", format: "midi", mimeType: "audio/midi", preview: { available: true, mode: "midi" } });
  expect(jpegRecord).toMatchObject({ kind: "image", format: "jpeg", mimeType: "image/jpeg", preview: { available: true, mode: "image" }, width: 1, height: 1 });
  expect(Buffer.from(await archive.file(midiRecord.path).async("uint8array"))).toEqual(midi);
  expect(Buffer.from(await archive.file(jpegRecord.path).async("uint8array"))).toEqual(jpeg);
});

test("Project Asset Studio remains usable on a narrow mobile viewport and detects Low-RAM devices", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "deviceMemory", { configurable: true, value: 2 });
  });
  await mockExternalServices(page);
  await page.route("**/api/games/generate-stream", route => {
    const body = [
      'event: progress\ndata: {"id":"generating","status":"done","label":"Fixture ready"}',
      'event: complete\ndata: ' + JSON.stringify({ game: fixture })
    ].join("\n\n") + "\n\n";
    return route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      headers: { "cache-control": "no-cache" },
      body
    });
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Mau bikin game apa?" })).toBeVisible();
  await page.getByPlaceholder("Tulis ide game Anda di sini...").fill("Mobile project asset workspace fixture");
  await page.getByRole("button", { name: "Buat Game" }).click();
  await expect(page.frameLocator("iframe").getByRole("button", { name: "Mulai" })).toBeVisible();
  await page.getByRole("button", { name: "Buat game baru" }).click();
  await page.getByRole("button", { name: "Asset Studio" }).click();

  const library = page.getByRole("heading", { name: "Pustaka Aset Proyek" });
  await expect(library).toBeVisible();
  await expect(page.getByRole("button", { name: "Low-RAM: ON" })).toBeVisible();
  await page.getByRole("button", { name: "Local AI", exact: true }).click();
  await expect(page.getByLabel("Base denoising steps")).toHaveValue("4");
  await expect(page.getByLabel("Second-pass refinement")).toHaveValue("off");
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAAWgmWQ0AAAAASUVORK5CYII=",
    "base64"
  );
  const input = page.locator("label").filter({ hasText: "Tambah aset" }).locator('input[type="file"]');
  await expect(input).toHaveAttribute("accept", ".png,.webp,.gif,.svg,.mp3,.ogg,.wav,.aac,.mid,.midi");
  await input.setInputFiles({ name: "mobile.png", mimeType: "image/png", buffer: png });
  await expect(page.getByRole("button", { name: "mobile.png" })).toBeVisible();
  await expect(page.locator('img[alt="mobile.png"]')).toBeVisible();

  const preview = page.getByTestId("project-asset-preview");
  await expect(preview.getByRole("button", { name: "Unduh" })).toBeVisible();
  await expect(preview.getByRole("button", { name: "Hapus" })).toBeVisible();
  const overflow = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
    preview: document.querySelector('[data-testid="project-asset-preview"]')?.getBoundingClientRect().right ?? 0
  }));
  expect(overflow.document).toBeLessThanOrEqual(overflow.viewport);
  expect(overflow.preview).toBeLessThanOrEqual(overflow.viewport + 1);

  const downloadPromise = page.waitForEvent("download");
  await preview.getByRole("button", { name: "Unduh" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("mobile.png");

  page.once("dialog", dialog => dialog.accept());
  await preview.getByRole("button", { name: "Hapus" }).click();
  await expect(page.getByText("Belum ada aset pada proyek ini.")).toBeVisible();
});


test("Asset Studio generates an image through a mocked private local diffusion runtime", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockExternalServices(page);
  const webp = "UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEAAUAmJaQAA3AA/v89";
  let generationRequest = null;
  let failNextImageGeneration = false;
  let delayNextImageGeneration = false;
  await page.route("http://127.0.0.1:8368/**", async route => {
    const corsHeaders = {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type",
      "access-control-allow-private-network": "true"
    };
    if (route.request().method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: corsHeaders });
    }
    const url = new URL(route.request().url());
    if (url.pathname === "/sdcpp/v1/capabilities") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: corsHeaders,
        body: JSON.stringify({ supported_modes: ["img_gen"], model: { name: "local-fixture" }, output_formats_by_mode: { img_gen: ["png", "webp"] }, features_by_mode: { img_gen: { hires: true } }, upscalers: [{ name: "Latent", model: false }] })
      });
    }
    if (url.pathname === "/v1/images/generations") {
      generationRequest = route.request().postDataJSON();
      if (failNextImageGeneration) {
        failNextImageGeneration = false;
        return route.fulfill({ status: 503, contentType: "text/plain", headers: corsHeaders, body: "runtime fixture unavailable" });
      }
      if (delayNextImageGeneration) {
        delayNextImageGeneration = false;
        await new Promise(resolve => setTimeout(resolve, 1400));
        try {
          await route.fulfill({ status: 200, contentType: "application/json", headers: corsHeaders, body: JSON.stringify({ data: [{ b64_json: webp }] }) });
        } catch {
          // The browser aborted this request; a late fixture response must not stage an asset.
        }
        return;
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: corsHeaders,
        body: JSON.stringify({ data: [{ b64_json: webp }] })
      });
    }
    return route.fulfill({ status: 404, headers: corsHeaders, body: "not found" });
  });
  await page.route("**/api/games/generate-stream", route => {
    const body = [
      'event: progress\ndata: {"id":"generating","status":"done","label":"Fixture ready"}',
      'event: complete\ndata: ' + JSON.stringify({ game: fixture })
    ].join("\n\n") + "\n\n";
    return route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      headers: { "cache-control": "no-cache" },
      body
    });
  });

  await page.goto("/");
  await page.getByPlaceholder("Tulis ide game Anda di sini...").fill("Local diffusion asset fixture");
  await page.getByRole("button", { name: "Buat Game" }).click();
  await expect(page.frameLocator("iframe").getByRole("button", { name: "Mulai" })).toBeVisible();
  await page.getByRole("button", { name: "Buat game baru" }).click();
  await page.getByRole("button", { name: "Asset Studio" }).click();
  await page.getByRole("button", { name: "Local AI", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Local Diffusion Studio" })).toBeVisible();
  await page.getByRole("button", { name: "Hubungkan" }).click();
  await expect(page.getByText("Terhubung", { exact: true })).toBeVisible();
  await page.getByLabel("Prompt visual aset").fill("A detailed fantasy ranger character, full body, neutral studio lighting");
  await page.getByLabel("Negative prompt").fill("blurry, malformed anatomy, watermark");
  await page.getByLabel("Peran aset").selectOption("character");
  for (const role of ["sprite", "spritesheet", "tile", "atlas", "vfx"]) {
    await expect(page.getByLabel("Peran aset").locator(`option[value="${role}"]`)).toHaveCount(1);
  }
  await page.getByLabel("Arah / kamera").selectOption("right-90");
  await page.getByLabel("Base denoising steps").selectOption("8");
  await page.getByLabel("Second-pass refinement").selectOption("balanced");
  await page.getByLabel("Seed (kosong = acak)").fill("4242");

  // Runtime failure must not stage or persist a partial asset.
  failNextImageGeneration = true;
  await page.getByRole("button", { name: "Generate lokal" }).click();
  await expect(page.getByRole("button", { name: "Generate lokal" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Inspektor (0)" })).toBeVisible();

  // Cancellation aborts the in-flight fetch and must leave the Inspector unchanged.
  delayNextImageGeneration = true;
  await page.getByRole("button", { name: "Generate lokal" }).click();
  await expect(page.getByRole("button", { name: "Batalkan generasi gambar" })).toBeVisible();
  await page.getByRole("button", { name: "Batalkan generasi gambar" }).click();
  await expect(page.getByText("Generasi gambar dibatalkan. Tidak ada aset yang ditambahkan.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Inspektor (0)" })).toBeVisible();
  await page.waitForTimeout(1500);

  // Only this successful request may add an item to the temporary Inspector queue.
  await page.getByRole("button", { name: "Generate lokal" }).click();
  await expect(page.getByText("Aset character berhasil dibuat secara lokal. Seed: 4242.")).toBeVisible();
  expect(generationRequest).not.toBeNull();
  expect(generationRequest.output_format).toBe("webp");
  expect(generationRequest.size).toBe("512x512");

  // Local diffusion stages generated files in Asset Studio's inspector queue;
  // it does not silently write them into the separate Project Asset Library.
  await page.getByRole("button", { name: "Inspektor (1)" }).click();
  const generatedAssetRow = page.getByTestId("asset-studio-inspector-assets")
    .getByTestId("asset-studio-inspector-asset")
    .filter({ hasText: "qengine-character-right-90-4242-s8-r6.webp" }).first();
  await expect(generatedAssetRow).toBeVisible();
  await expect(generatedAssetRow).toContainText(/Local diffusion · character · right-90 · 512×512 · 8 base steps \+ 6 second-pass steps · seed 4242/);
  const extraArgsMatch = generationRequest.prompt.match(/<sd_cpp_extra_args>([\s\S]*?)<\/sd_cpp_extra_args>/);
  expect(extraArgsMatch).not.toBeNull();
  const extraArgsText = (extraArgsMatch?.[1] || '').replaceAll('\\"', '"');
  const extraArgs = JSON.parse(extraArgsText);
  expect(extraArgs.seed).toBe(4242);
  expect(extraArgs.negative_prompt).toMatch(/^blurry, malformed anatomy, watermark,/);
  expect(extraArgs.negative_prompt).toContain('plastic skin');
  expect(extraArgs.sample_params.sample_steps).toBe(8);
  expect(extraArgs.hires.enabled).toBe(true);
  expect(extraArgs.hires.denoising_strength).toBe(0.28);
  expect(extraArgs.hires.target_width).toBe(512);
  expect(extraArgs.hires.target_height).toBe(512);
  expect(extraArgs.hires.steps).toBe(6);
  expect(generationRequest.prompt).toContain("QEngine asset role: character");
  expect(generationRequest.prompt).toContain("right side view, 90 degree yaw");

  const assetName = "qengine-character-right-90-4242-s8-r6.webp";
  const pendingAssets = page.getByTestId("inspector-pending-assets");
  await expect(pendingAssets).toContainText(assetName);
  await pendingAssets.getByRole("button", { name: `Simpan ${assetName} ke pustaka` }).click();
  await expect(page.getByText(/1 file berhasil diimpor; 0 duplikat dilewati/)).toBeVisible();

  const projectLibrary = page.getByTestId("project-asset-library");
  const savedRow = projectLibrary.getByTestId("project-asset-library-list").locator("li").filter({ hasText: assetName });
  await expect(savedRow).toHaveAttribute("data-asset-source", "generated");
  await savedRow.getByRole("button").click();
  const preview = projectLibrary.getByTestId("project-asset-preview");
  await expect(preview.locator(`img[alt="${assetName}"]`)).toBeVisible();

  const storedDownloadPromise = page.waitForEvent("download");
  await preview.getByRole("button", { name: "Unduh" }).click();
  const storedDownload = await storedDownloadPromise;
  const storedChunks = [];
  for await (const chunk of await storedDownload.createReadStream()) storedChunks.push(chunk);
  const expectedWebpBytes = Buffer.from(webp, "base64");
  expect(Buffer.concat(storedChunks).equals(expectedWebpBytes)).toBe(true);

  // The PBR path must bake, validate, persist and export through the same project asset store.
  await page.getByRole("button", { name: "Ekspor & Budget" }).click();
  await page.getByRole("button", { name: "Bake & simpan 6 peta PBR" }).click();
  await expect(page.getByText(/6 peta tersimpan/)).toBeVisible({ timeout: 45000 });
  const pbrDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Unduh paket Godot PBR + .tres" }).click();
  const pbrDownload = await pbrDownloadPromise;
  expect(pbrDownload.suggestedFilename()).toMatch(/-godot-pbr\.zip$/);
  const pbrZipChunks = [];
  for await (const chunk of await pbrDownload.createReadStream()) pbrZipChunks.push(chunk);
  const pbrZipBytes = Buffer.concat(pbrZipChunks);
  expect(pbrZipBytes.length).toBeGreaterThan(1024);
  expect(pbrZipBytes.subarray(0, 2).toString()).toBe("PK");

  // Full reload, reopen the same local game, then verify persisted metadata, preview and exact Blob bytes.
  await page.reload();
  await page.getByRole("button", { name: "Arcade", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Riwayat Lokal Perangkat" })).toBeVisible();
  await page.getByRole("button", { name: "Buka di Studio" }).first().click();
  await expect(page.getByRole("button", { name: "Buat game baru" })).toBeVisible();
  await page.getByRole("button", { name: "Buat game baru" }).click();
  await page.getByRole("button", { name: "Asset Studio", exact: true }).click();
  const recoveredLibrary = page.getByTestId("project-asset-library");
  const recoveredRow = recoveredLibrary.getByTestId("project-asset-library-list").locator("li").filter({ hasText: assetName });
  await expect(recoveredRow).toHaveAttribute("data-asset-source", "generated");
  const recoveredPbrManifest = recoveredLibrary.getByTestId("project-asset-library-list")
    .locator("li").filter({ hasText: /qengine-pbrset-.*\.json/ }).first();
  await expect(recoveredPbrManifest).toBeVisible();
  await expect(recoveredPbrManifest).toContainText("JSON");
  await expect(recoveredPbrManifest).toContainText("Data");
  const recoveredPbrMap = recoveredLibrary.getByTestId("project-asset-library-list")
    .locator("li").filter({ hasText: /qengine-.*-albedo-\d+\.png/ }).first();
  await expect(recoveredPbrMap).toBeVisible();
  await recoveredRow.getByRole("button").click();
  const recoveredPreview = recoveredLibrary.getByTestId("project-asset-preview");
  await expect(recoveredPreview.locator(`img[alt="${assetName}"]`)).toBeVisible();
  const recoveredDownloadPromise = page.waitForEvent("download");
  await recoveredPreview.getByRole("button", { name: "Unduh" }).click();
  const recoveredDownload = await recoveredDownloadPromise;
  const recoveredChunks = [];
  for await (const chunk of await recoveredDownload.createReadStream()) recoveredChunks.push(chunk);
  expect(Buffer.concat(recoveredChunks).equals(expectedWebpBytes)).toBe(true);

  const overflow = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth
  }));
  expect(overflow.document).toBeLessThanOrEqual(overflow.viewport);
});

test("Project Asset Library lets users repair an unresolved legacy game asset reference", async ({ page }) => {
  await mockExternalServices(page);
  await page.route("**/api/games/generate-stream", route => {
    const body = [
      'event: progress\ndata: {"id":"generating","status":"done","label":"Fixture ready"}',
      'event: complete\ndata: ' + JSON.stringify({
        game: { ...fixture, id: "legacy_repair_fixture", assetManifest: ["missing-old-name.png"] }
      })
    ].join("\n\n") + "\n\n";
    return route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      headers: { "cache-control": "no-cache" },
      body
    });
  });

  await page.goto("/");
  await page.getByPlaceholder("Tulis ide game Anda di sini...").fill("Legacy game asset repair fixture");
  await page.getByRole("button", { name: "Buat Game" }).click();
  await expect(page.frameLocator("iframe").getByRole("button", { name: "Mulai" })).toBeVisible();
  await page.getByRole("button", { name: "Buat game baru" }).click();
  await page.getByRole("button", { name: "Asset Studio" }).click();

  const input = page.locator("label").filter({ hasText: "Tambah aset" }).locator('input[type="file"]');
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAAWgmWQ0AAAAASUVORK5CYII=",
    "base64"
  );
  await input.setInputFiles({ name: "replacement.png", mimeType: "image/png", buffer: png });
  await expect(page.getByRole("button", { name: "replacement.png" })).toBeVisible();

  await page.getByRole("button", { name: "Simpan graph" }).click();
  const repair = page.getByTestId("legacy-asset-repair");
  await expect(repair).toBeVisible();
  await expect(repair).toContainText("missing-old-name.png");
  await repair.getByLabel("Aset pengganti untuk missing-old-name.png").selectOption({ label: "replacement.png · PNG" });
  await repair.getByRole("button", { name: "Hubungkan" }).click();
  await expect(repair).toBeHidden();
  await expect(page.locator('p[role="status"]')).toContainText("berhasil dihubungkan");

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Ekspor graph ZIP" }).click();
  const download = await downloadPromise;
  const chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  const archive = await JSZip.loadAsync(Buffer.concat(chunks));
  const graph = JSON.parse(await archive.file("qengine-project.json").async("string"));
  expect(graph.assetManifest.legacyEntries || []).toEqual([]);
  expect(graph.assetManifest.references).toContainEqual({
    assetId: graph.assetManifest.assets[0].id,
    ownerType: "game",
    ownerId: "legacy_repair_fixture",
    role: "legacy-manifest"
  });
});

test("Project Asset Library migrates legacy assets when world documents create the graph first", async ({ page }) => {
  await mockExternalServices(page);
  await page.route("**/api/games/generate-stream", route => {
    const body = [
      'event: progress\ndata: {"id":"generating","status":"done","label":"Fixture ready"}',
      'event: complete\ndata: ' + JSON.stringify({
        game: { ...fixture, id: "legacy_existing_graph_fixture", assetManifest: ["preexisting-graph.png"] }
      })
    ].join("\n\n") + "\n\n";
    return route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      headers: { "cache-control": "no-cache" },
      body
    });
  });

  await page.goto("/");
  await page.getByPlaceholder("Tulis ide game Anda di sini...").fill("Legacy migration with existing graph fixture");
  await page.getByRole("button", { name: "Buat Game" }).click();
  await expect(page.frameLocator("iframe").getByRole("button", { name: "Mulai" })).toBeVisible();
  await page.getByRole("button", { name: "Buat game baru" }).click();
  await page.getByRole("button", { name: "Asset Studio" }).click();

  const editor = page.getByRole("region", { name: "Editor Dokumen Scene / Map / Level" });
  await editor.getByRole("button", { name: "+ Scene" }).click();
  await editor.getByRole("button", { name: "Validasi & Simpan" }).click();
  await expect(editor.locator('p[role="status"]')).toContainText("Graph tersimpan · revision 1 · 1 dokumen.");

  const input = page.locator("label").filter({ hasText: "Tambah aset" }).locator('input[type="file"]');
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAAWgmWQ0AAAAASUVORK5CYII=",
    "base64"
  );
  await input.setInputFiles({ name: "preexisting-graph.png", mimeType: "image/png", buffer: png });
  await expect(page.getByRole("button", { name: /^preexisting-graph\.png PNG/ })).toBeVisible();

  await page.getByRole("button", { name: "Simpan graph" }).click();
  await expect(page.getByText(/Snapshot graph tersimpan.*1 referensi aset lama dipetakan/)).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Ekspor graph ZIP" }).click();
  const download = await downloadPromise;
  const chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  const archive = await JSZip.loadAsync(Buffer.concat(chunks));
  const graph = JSON.parse(await archive.file("qengine-project.json").async("string"));
  expect(graph.assetManifest.legacyEntries || []).toEqual([]);
  expect(graph.assetManifest.references).toContainEqual({
    assetId: graph.assetManifest.assets[0].id,
    ownerType: "game",
    ownerId: "legacy_existing_graph_fixture",
    role: "legacy-manifest"
  });
});

test("Project Asset Library migrates uniquely matched legacy game asset names into graph ZIP", async ({ page }) => {
  await mockExternalServices(page);
  await page.route("**/api/games/generate-stream", route => {
    const body = [
      'event: progress\ndata: {"id":"generating","status":"done","label":"Fixture ready"}',
      'event: complete\ndata: ' + JSON.stringify({
        game: { ...fixture, id: "legacy_game_fixture", assetManifest: ["legacy-mobile.png"] }
      })
    ].join("\n\n") + "\n\n";
    return route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      headers: { "cache-control": "no-cache" },
      body
    });
  });

  await page.goto("/");
  await page.getByPlaceholder("Tulis ide game Anda di sini...").fill("Legacy game asset migration fixture");
  await page.getByRole("button", { name: "Buat Game" }).click();
  await expect(page.frameLocator("iframe").getByRole("button", { name: "Mulai" })).toBeVisible();
  await page.getByRole("button", { name: "Buat game baru" }).click();
  await page.getByRole("button", { name: "Asset Studio" }).click();

  const input = page.locator("label").filter({ hasText: "Tambah aset" }).locator('input[type="file"]');
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAAWgmWQ0AAAAASUVORK5CYII=",
    "base64"
  );
  await input.setInputFiles({ name: "legacy-mobile.png", mimeType: "image/png", buffer: png });
  await expect(page.getByRole("button", { name: /^legacy-mobile\.png PNG/ })).toBeVisible();

  await page.getByRole("button", { name: "Simpan graph" }).click();
  await expect(page.locator('p[role="status"]')).toContainText("1 referensi aset lama dipetakan");

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Ekspor graph ZIP" }).click();
  const download = await downloadPromise;
  const chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  const archive = await JSZip.loadAsync(Buffer.concat(chunks));
  const graph = JSON.parse(await archive.file("qengine-project.json").async("string"));
  expect(graph.assetManifest.references).toContainEqual({
    assetId: graph.assetManifest.assets[0].id,
    ownerType: "game",
    ownerId: "legacy_game_fixture",
    role: "legacy-manifest"
  });
  expect(graph.assetManifest.legacyEntries || []).toEqual([]);
});


test("low-entry Android cold start avoids remote fonts and fits a 320px viewport", async ({ page }) => {
  const fontRequests = [];
  page.on("request", request => {
    if (/fonts\.(googleapis|gstatic)\.com/i.test(request.url())) fontRequests.push(request.url());
  });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Mau bikin game apa?" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(fontRequests).toEqual([]);

  await page.getByRole("button", { name: "Engine Core" }).click();
  await page.getByRole("button", { name: "Preset & Akses" }).click();
  await expect(page.locator("#target-fps-select")).toHaveValue("30");
});


test("optional runtime rejections do not cover an already mounted app", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Mau bikin game apa?" })).toBeVisible();
  await page.evaluate(() => {
    const event = new Event("unhandledrejection");
    Object.defineProperty(event, "reason", { value: new Error("optional background task failed") });
    window.dispatchEvent(event);
  });
  await expect(page.locator("#qengine-runtime-fallback")).toBeHidden();
});

test("mobile studio drawer keeps its action footer reachable while the list scrolls", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Mau bikin game apa?" })).toBeVisible();
  await page.getByRole("button", { name: "Menu lainnya" }).click();
  const drawer = page.locator("aside").filter({ hasText: "Menu Studio" });
  await expect(drawer).toBeVisible();
  await expect(drawer.locator(".overscroll-contain")).toHaveCSS("overflow-y", "auto");
  await expect(drawer.getByRole("button", { name: /Mode Terang|Mode Gelap/ })).toBeVisible();
  expect(await page.locator("body").evaluate(element => element.scrollWidth <= window.innerWidth)).toBe(true);
});



test("starter Orbital Core Defender remains playable with mobile touch aiming", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu lainnya" }).click();
  await page.getByRole("button", { name: "Orbital Core Defender" }).click();
  const game = page.frameLocator('iframe[title="Orbital Core Defender"]');
  const canvas = game.locator("canvas");
  await canvas.evaluate((element) => { Math.random = () => 0.5; });
  await game.getByRole("button", { name: "Start Game" }).click();
  await expect(game.locator("#hpEl")).toHaveText("HP 5/5");
  await canvas.evaluate((element) => {
    const y = window.innerHeight / 2;
    element.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch", clientX: 1, clientY: y }));
    element.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "touch", buttons: 1, clientX: 1, clientY: y }));
  });
  await expect.poll(() => game.locator("#scoreEl").textContent(), { timeout: 12000 }).toContain("SCORE 10");
  await expect(game.locator("#hpEl")).toHaveText("HP 5/5");
});

test("proof gallery media resolve under the configured deployment base", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Menu lainnya" }).click();
  await page.getByRole("button", { name: "Bukti Uji 3D & Video" }).click();
  const image = page.locator('img[alt="1. Layar Prompt Minimalis"]');
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((element) => element.complete && element.naturalWidth > 0)).toBe(true);
});

test("Godot Explorer loads its generated static index on project Pages builds", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Godot Explorer" }).click();
  await expect(page.getByText("Total File Godot")).toBeVisible();
  const count = page.getByTestId("godot-stat-total-files");
  await expect.poll(async () => (await count.locator("div").nth(1).textContent())?.replace(/[^0-9]/g, "")).toMatch(/^[1-9][0-9]*$/);
});

test("Quality Center never reports an unmeasured 60 FPS on first render", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Quality Center" }).click();
  await expect(page.getByText("FPS Browser (monitor)")).toBeVisible();
  await expect(page.getByText("Belum diukur")).toBeVisible();
  await expect(page.getByText(/Target preset Low-Entry: 30 FPS/)).toBeVisible();
});

test("Web IDE compiles, exports and re-imports Mungil source and MGB2 bytecode", async ({ page }) => {
  await mockExternalServices(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Mau bikin game apa?" })).toBeVisible();

  await page.getByRole("button", { name: "Web IDE", exact: true }).click();
  await page.getByRole("button", { name: "Muat Starter Game ke Workspace" }).click();

  // The compiler action is scoped to the active logic.mgl tab; select it before asserting.
  const sourceTab = page.getByRole("button", { name: "logic.mgl", exact: true }).first();
  await expect(sourceTab).toBeVisible();
  await sourceTab.click();
  const editor = page.getByRole("textbox", { name: "Editor kode logic.mgl" });
  await expect(editor).toBeVisible();
  await expect(page.getByRole("button", { name: "Compile MGB2 + WASM" })).toBeVisible();

  await page.getByLabel("Impor sumber Mungil atau biner MGB").setInputFiles({
    name: "mobile-regression.mgl",
    mimeType: "text/plain",
    buffer: Buffer.from("fn main() -> f64 { return (20 + 22) * 1; }", "utf8")
  });
  await expect(editor).toHaveValue("fn main() -> f64 { return (20 + 22) * 1; }");

  await page.getByRole("button", { name: "Compile MGB2 + WASM" }).click();
  const output = page.locator("div").filter({ hasText: /MGB2 .*B vs MGB1/ }).last();
  await expect(output).toContainText(/VM=42/);
  await expect(output).toContainText(/WASM=42/);

  const mgbDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Unduh .mgb2" }).click();
  const mgbDownload = await mgbDownloadPromise;
  expect(mgbDownload.suggestedFilename()).toBe("logic.mgb2");
  const mgbPath = await mgbDownload.path();
  expect(mgbPath).toBeTruthy();

  const wasmDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Unduh .wasm" }).click();
  const wasmDownload = await wasmDownloadPromise;
  expect(wasmDownload.suggestedFilename()).toBe("logic.wasm");
  const wasmBytes = await readFile(await wasmDownload.path());
  expect(wasmBytes.subarray(0, 4)).toEqual(Buffer.from([0x00, 0x61, 0x73, 0x6d]));

  // Preserve the download's suggested filename; a temporary path uses a random basename.
  await page.getByLabel("Impor sumber Mungil atau biner MGB").setInputFiles({
    name: mgbDownload.suggestedFilename(),
    mimeType: "application/octet-stream",
    buffer: await readFile(mgbPath)
  });
  await expect(page.getByText(/Inspeksi Biner logic\.mgb2 \(MGB2 v2\)/)).toBeVisible();
  await expect(page.getByText(/Disassembly Bytecode/)).toBeVisible();
});


test("Mungil workbench compiles, previews, imports and exports source, bytecode and WASM", async ({ page }) => {
  await mockExternalServices(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Mungil Language" }).click();
  await expect(page.getByText("Mungil Language Workbench")).toBeVisible();

  const source = "fn main() -> f64 { return (12 + 8) * 2 - 6 / 3; }";
  await page.getByLabel("Mungil source editor").fill(source);
  await page.getByRole("button", { name: "Compile & Run" }).click();
  await expect(page.locator("aside").getByText("38", { exact: true })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Program berhasil dijalankan.");

  const compactSource = "fn main() -> f64 { let mut total = 0; for step in 0..4 { total += step; } return total; }";
  await page.getByLabel("Mungil source editor").fill(compactSource);
  await page.getByRole("button", { name: "Compile & Run" }).click();
  await expect(page.getByRole("status")).toHaveText("Program berhasil dijalankan.");
  await expect(page.locator("aside").getByText("6", { exact: true })).toBeVisible();

  await page.getByLabel("Mungil source editor").fill(source);
  await page.getByRole("button", { name: "Compile & Run" }).click();
  await expect(page.getByRole("status")).toHaveText("Program berhasil dijalankan.");

  const sourceDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Source · .mungil/ }).click();
  const sourceDownload = await sourceDownloadPromise;
  expect(sourceDownload.suggestedFilename()).toBe("main.mungil");
  const sourcePath = await sourceDownload.path();
  expect(sourcePath).toBeTruthy();
  await page.locator('input[type="file"]').setInputFiles({ name: sourceDownload.suggestedFilename(), mimeType: "text/plain", buffer: await readFile(sourcePath) });
  await expect(page.getByRole("status")).toHaveText("File berhasil dimuat dan dijalankan.");

  const bytecodeDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Binary bytecode/ }).click();
  const bytecodeDownload = await bytecodeDownloadPromise;
  expect(bytecodeDownload.suggestedFilename()).toBe("main.mbc");
  const bytecodePath = await bytecodeDownload.path();
  expect(bytecodePath).toBeTruthy();
  await page.locator('input[type="file"]').setInputFiles({ name: bytecodeDownload.suggestedFilename(), mimeType: "application/octet-stream", buffer: await readFile(bytecodePath) });
  await expect(page.getByRole("status")).toHaveText("File program berhasil diperiksa.");

  await page.getByRole("button", { name: "Compile & Run" }).click();
  const wasmDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /WebAssembly/ }).click();
  const wasmDownload = await wasmDownloadPromise;
  expect(wasmDownload.suggestedFilename()).toBe("main.wasm");
  const wasmPath = await wasmDownload.path();
  expect(wasmPath).toBeTruthy();
  await page.locator('input[type="file"]').setInputFiles({ name: wasmDownload.suggestedFilename(), mimeType: "application/wasm", buffer: await readFile(wasmPath) });
  await expect(page.getByRole("status")).toHaveText("File berhasil diperiksa.");
});


test("offline generator asks for a primary genre instead of silently choosing arena for racing prompts", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await mockExternalServices(page);
  await page.route("**/api/games/generate-stream", route => route.fulfill({
    status: 404,
    contentType: "application/json",
    body: JSON.stringify({ error: "not found" }),
  }));
  await page.goto("/");
  await page.getByPlaceholder("Tulis ide game Anda di sini...").fill(
    "Create a racing game with puzzle-like navigation tiles and a neon HUD."
  );
  await page.getByRole("button", { name: "Buat Game" }).click();

  const clarification = page.getByRole("region", { name: "Konfirmasi spesifikasi game" });
  await expect(clarification).toBeVisible();
  await expect(clarification).toContainText(/genre racing/i);
  await expect(clarification.getByRole("combobox", { name: "Genre offline yang dipilih" })).toBeVisible();
  await expect(clarification.getByRole("button", { name: "Ubah prompt" })).toBeVisible();
  await expect(clarification.getByRole("button", { name: "Konfirmasi & buat" })).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("Space Boss Shooter runtime clears enemy waves, changes boss phases and records a boss defeat", async ({ page }) => {
  test.setTimeout(150000);
  await page.setViewportSize({ width: 390, height: 844 });
  await mockExternalServices(page);
  await page.route("**/api/games/generate-stream", route => route.fulfill({
    status: 404,
    contentType: "application/json",
    body: JSON.stringify({ error: "not found" }),
  }));

  await page.goto("/");
  await page.getByPlaceholder("Tulis ide game Anda di sini...").fill([
    "Create a Space Boss Shooter.",
    "Top-down arcade combat with touch movement, player-fired laser projectiles, enemy formations and a multi-phase boss.",
    "Do not create a puzzle or matching game.",
  ].join(" "));
  // Pin only the next creative seed so this acceptance scenario uses the same difficulty every run.
  // Production generation continues to use fresh Web Crypto seeds by default.
  await page.evaluate(() => {
    const cryptoPrototype = Object.getPrototypeOf(window.crypto);
    const originalGetRandomValues = cryptoPrototype.getRandomValues;
    let seedConsumed = false;
    Object.defineProperty(cryptoPrototype, "getRandomValues", {
      configurable: true,
      writable: true,
      value: function (array) {
        if (!seedConsumed && array instanceof Uint32Array && array.length === 1) {
          array[0] = 1;
          seedConsumed = true;
          return array;
        }
        return originalGetRandomValues.call(this, array);
      }
    });
  });
  await page.getByRole("button", { name: "Buat Game" }).click();

  const game = page.frameLocator("iframe");
  await expect(game.locator("#mode")).toHaveText("Arena Shooter");
  const canvas = game.locator("#game");
  await expect(canvas).toBeVisible();
  await expect.poll(() => canvas.evaluate(el => Number(el.dataset.qeEnemies || 0)), { timeout: 5000 }).toBeGreaterThan(0);

  await canvas.evaluate(el => {
    const rect = el.getBoundingClientRect();
    // Synthetic pointer events exercise the same production handlers used by touch.
    el.setPointerCapture = () => {};
    const send = (type, x, y, buttons) => el.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 19, pointerType: "touch",
      isPrimary: true, clientX: rect.left + x, clientY: rect.top + y,
      button: 0, buttons,
    }));
    // Use the full 2-axis touch control: move closer to the boss to shorten hostile-projectile travel and widen dodge windows.
    const y = rect.height * 0.45;
    const state = { result: null };
    window.__qengineShooterAcceptance = state;
    const deadline = performance.now() + 110000;
    const finish = () => {
      send("pointerup", rect.width * 0.5, y, 0);
      state.result = {
        kills: Number(el.dataset.qeKills || 0),
        wave: Number(el.dataset.qeWave || 0),
        bossDefeats: Number(el.dataset.qeBossDefeats || 0),
        bossPhases: (el.dataset.qeBossPhases || "").split(",").filter(Boolean).map(Number),
        gameOver: el.dataset.qeGameOver === "true",
      };
    };
    const tick = () => {
      if (
        performance.now() >= deadline ||
        Number(el.dataset.qeBossDefeats || 0) >= 1 ||
        el.dataset.qeGameOver === "true"
      ) {
        finish();
        return;
      }
      const bossAim = Number(el.dataset.qeBossAimX);
      const enemyAim = Number(el.dataset.qeEnemyAimX);
      let targetX = el.dataset.qeBossAimX !== "" && Number.isFinite(bossAim)
        ? bossAim
        : el.dataset.qeEnemyAimX !== "" && Number.isFinite(enemyAim)
          ? enemyAim
          : rect.width * 0.5;
      if (el.dataset.qeBossAimX !== "" && Number.isFinite(bossAim)) {
        // Stay inside the boss hitbox while choosing the lane furthest from
        // hostile projectiles projected to the player's current Y position.
        const threats = (el.dataset.qeHostileThreatXs || "")
          .split(",").map(value => value.trim())
          .filter(value => value.length > 0)
          .map(Number)
          .filter(Number.isFinite);
        const clearance = x => threats.length
          ? Math.min(...threats.map(threat => Math.abs(x - threat)))
          : Infinity;
        const bossLanes = [-60, -45, -30, 30, 45, 60]
          .map(offset => Math.max(18, Math.min(rect.width - 18, bossAim + offset)))
          .sort((a, b) => clearance(b) - clearance(a));
        const safestBossLane = bossLanes[0];
        // Keep the player inside the boss firing lane whenever at least one
        // candidate clears the actual 14px player + 5px projectile collision envelope.
        const safestScreenLane = Array.from(
          { length: Math.ceil((rect.width - 36) / 12) + 1 },
          (_, i) => Math.min(rect.width - 18, 18 + i * 12),
        ).sort((a, b) => clearance(b) - clearance(a))[0];
        targetX = threats.length && clearance(safestBossLane) < 20
          ? safestScreenLane
          : safestBossLane;
      }
      send("pointermove", Math.max(18, Math.min(rect.width - 18, targetX)), y, 1);
      window.setTimeout(tick, 24);
    };
    send("pointerdown", rect.width * 0.5, y, 1);
    tick();
  });

  await expect.poll(() => canvas.evaluate(el => Number(el.dataset.qeKills || 0)), { timeout: 45000 }).toBeGreaterThanOrEqual(8);
  await expect.poll(() => canvas.evaluate(el => Number(el.dataset.qeBossPhase || 0)), { timeout: 15000 }).toBe(1);
  // Boss admission is a clean encounter boundary: no leftover wave enemies may overlap the boss fight.
  await expect.poll(() => canvas.evaluate(el => Number(el.dataset.qeEnemies || 0)), { timeout: 5000 }).toBe(0);
  await expect.poll(() => canvas.evaluate(el => (el.dataset.qeBossPhases || "").split(",").includes("2") || el.dataset.qeGameOver === "true"), { timeout: 30000 }).toBe(true);
  await expect.poll(() => canvas.evaluate(el => Number(el.dataset.qeBossDefeats || 0) >= 1 || el.dataset.qeGameOver === "true"), { timeout: 110000 }).toBe(true);

  const result = await canvas.evaluate(el => ({
    kills: Number(el.dataset.qeKills || 0),
    wave: Number(el.dataset.qeWave || 0),
    bossDefeats: Number(el.dataset.qeBossDefeats || 0),
    bossPhases: (el.dataset.qeBossPhases || "").split(",").filter(Boolean).map(Number),
    gameOver: el.dataset.qeGameOver === "true",
    lives: Number(el.dataset.qeLives || 0),
    difficulty: Number(el.dataset.qeDifficulty || 0),
    enemyDamage: Number(el.dataset.qeEnemyDamage || 0),
    hostileDamage: Number(el.dataset.qeHostileDamage || 0),
    playerX: Number(el.dataset.qePlayerX || 0),
    bossPhase: Number(el.dataset.qeBossPhase || 0),
  }));
  expect(result.kills).toBeGreaterThanOrEqual(8);
  expect(result.bossPhases).toEqual(expect.arrayContaining([1, 2, 3]));
  expect(result.bossDefeats, JSON.stringify(result)).toBeGreaterThanOrEqual(1);
  expect(result.wave).toBeGreaterThanOrEqual(2);
  expect(result.lives, JSON.stringify(result)).toBeGreaterThan(0);
  expect(result.gameOver, JSON.stringify(result)).toBe(false);
  expect(result.difficulty).toBe(1);
});

test("offline Space Boss Shooter fallback mounts a real touch-first shooter instead of a tile puzzle", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await mockExternalServices(page);
  await page.route("**/api/games/generate-stream", route => route.fulfill({
    status: 404,
    contentType: "application/json",
    body: JSON.stringify({ error: "not found" }),
  }));

  await page.goto("/");
  await page.getByPlaceholder("Tulis ide game Anda di sini...").fill([
    "Create a Space Boss Shooter.",
    "Top-down arcade combat with touch movement, player-fired laser projectiles, enemy formations, power-ups and a multi-phase boss.",
    "Use small tile assets only for the HUD inventory; do not create a puzzle or matching game.",
  ].join(" "));
  await page.getByRole("button", { name: "Buat Game" }).click();

  const game = page.frameLocator("iframe");
  await expect(game.locator("#mode")).toHaveText("Arena Shooter");
  await expect(game.locator("#hint")).toContainText("Hold touch or Space to fire");
  await expect(game.locator("#hint")).toContainText("multi-phase boss");
  const canvas = game.locator("#game");
  await expect(canvas).toBeVisible();
  await canvas.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const pointer = (type, x, y, buttons) => element.dispatchEvent(new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 7,
      pointerType: "touch",
      isPrimary: true,
      clientX: rect.left + x,
      clientY: rect.top + y,
      buttons,
    }));
    pointer("pointerdown", rect.width * 0.5, rect.height * 0.72, 1);
    pointer("pointermove", rect.width * 0.62, rect.height * 0.64, 1);
    pointer("pointerup", rect.width * 0.62, rect.height * 0.64, 0);
  });
  await game.locator("body").evaluate(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    window.dispatchEvent(new KeyboardEvent("keyup", { key: " ", bubbles: true }));
  });
  await expect(game.locator("#mode")).toHaveText("Arena Shooter");
  await expect(game.locator("#hint")).not.toContainText("matching tiles");
  const dimensions = await canvas.evaluate(element => ({ width: element.width, height: element.height }));
  expect(dimensions.width).toBeGreaterThan(0);
  expect(dimensions.height).toBeGreaterThan(0);
});
