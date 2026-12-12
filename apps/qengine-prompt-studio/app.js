const $=id=>document.getElementById(id);
const ids=["project","goal","stack","appType","audience","features","design","minOs","tier","constraints","repositoryUrl","repoContext","detail"];
const defaults={project:"Aurora Mobile",goal:"Aplikasi mobile yang cepat, intuitif, dan mudah digunakan untuk membantu pengguna mengelola aktivitas harian.",stack:"Flutter (Dart)",appType:"Produktivitas / utility",audience:"",features:"Onboarding sederhana\nDashboard personal\nPencarian dan filter\nNotifikasi yang dapat diatur\nMode offline untuk data penting",design:"Modern minimalis, hierarki visual jelas, navigasi bawah, dukungan light/dark mode.",minOs:"Android 10 / iOS 15+",tier:"Low-end hingga flagship",constraints:"",repositoryUrl:"",repoContext:"",detail:"Lengkap dan implementable: arsitektur, struktur folder, kode inti, pengujian, deployment, dan dokumentasi."};
function checked(group){return [...document.querySelectorAll(`#${group} input:checked`)].map(x=>x.value)}
function val(id){return $(id).value.trim()}
function generate(){const devices=checked("devices"),quality=checked("quality"),features=val("features").split("\n").map(x=>x.trim()).filter(Boolean);const bullets=a=>a.length?a.map(x=>"- "+x).join("\n"):"- Belum ditentukan; nyatakan asumsi sebelum implementasi.";
const godotWorkflow=/godot/i.test(val("stack"))?[
"## 13. Godot Game Architect & Android Delivery Workflow",
"Act as a senior Godot gameplay architect, technical game designer, GDScript engineer, tools/build engineer and mobile QA lead. Deliver a playable, testable Godot project—not only a design document.",
"",
"### A. Engine and repository readiness (evidence required)",
"- Inspect the actual repository, active branch, working tree, project instructions and recent changes before editing.",
"- If this is the QEngine repository, inspect `engine/godot/` as the embedded engine source and read `docs/GODOT_ENGINE_CAPABILITY_PROFILE.md` plus `docs/GODOT_GAME_DEVELOPMENT_ORCHESTRATION.md`. Keep game-specific files under `projects/games/<slug>/`; do not place game code inside the upstream engine source tree.",
"- Read `engine/godot/version.py`, the exact source commit, `SConstruct`, relevant `SCsub`, Android platform detector, Android Gradle wrapper/config and third-party notices. Verify all versions and licenses from files; never rely on a remembered version.",
"- Distinguish source-present, editor-built, runtime-executable, export-template-installed, toolchain-ready, exportable and device-tested. Source code alone is not a runnable engine.",
"- The currently audited QEngine snapshot reports Godot 4.8.0-rc, but upstream Godot 4.8 stable was released on 2026-12-10 (official tag commit 6b1d9928daae3867beddb1110a99468b4b09cf34). For this QEngine repository, treat the embedded RC as stale and require a reviewed, checksum-verified sync to the official stable source before production builds. Verify the exact active commit and version.py status; do not mix editor and export-template versions.",
"- Detect host OS/architecture, compiler, Python/SCons, SDK, platform/build-tools, NDK, JDK/Gradle, available disk/RAM, editor binary and matching export templates. Stop with a precise readiness report when a prerequisite is missing.",
"",
"### B. Game architecture before implementation",
"- Convert the brief into a GameProjectSpec: genre, audience, core fantasy, core loop, session length, 2D/3D, camera, orientation, target device tier, input, offline/network, accessibility, monetization/privacy, content scope and acceptance criteria.",
"- Produce a concise game design document, mechanic/system breakdown, scene tree, node responsibilities, signals/events, autoload/singleton plan, resource/data model, save/load format, UI/navigation flow, asset pipeline and performance budgets.",
"- Prefer built-in Godot nodes, resources, signals, input actions and engine modules when evidence confirms they meet requirements. Avoid unnecessary frameworks and duplicate systems.",
"- Choose renderer based on target GPU compatibility and feature needs; document trade-offs and validate on minimum supported hardware.",
"- Define touch-first controls, multi-touch behavior, safe areas/notches, aspect-ratio scaling, anchors/containers, font scaling, pause/resume, audio focus, app background/foreground and process recovery.",
"",
"### C. Project creation and incremental implementation",
"- Create or reuse a dedicated Godot project with `project.godot`, scenes, scripts, resources, assets, tests, export preset template and README. Keep project layout modular and idiomatic for the pinned Godot version.",
"- Plan vertical slices that remain runnable: boot/menu, first playable core loop, progression/content, save/load, UX/accessibility, optimization and Android release preparation.",
"- For each task record stable ID, dependencies, files/scenes, acceptance criteria, risk, rollback and verification command. Implement one dependency-ready task at a time and inspect diffs before proceeding.",
"- Use typed GDScript and static analysis where suitable. Verify APIs against the exact Godot version; do not invent node properties, methods or signals.",
"- Keep assets source-controlled with provenance/license records. Do not add third-party plugins or MungilEngine content unless compatibility and redistribution rights are verified.",
"",
"### D. Automated validation and Android export",
"- Open/import the project using the exact pinned editor. Run headless editor/import validation and headless smoke tests; capture parse/import errors and exit codes.",
"- Run project tests, scene/resource checks, startup/core-loop regression, save/load tests and deterministic gameplay checks where feasible.",
"- Verify Android SDK, platform/build-tools, NDK, JDK/Gradle and export templates match the source/editor revision. Read actual config files before choosing versions, ABI, renderer, min/target API and permissions.",
"- Build and export a debug APK first. Install with ADB on emulator/device, launch and inspect logcat. Test touch, multi-touch, pause/resume, back navigation, orientation policy, audio focus, offline/network loss, save recovery, low-memory and process recreation.",
"- Profile low/mid/high target devices. Measure startup/loading, frame pacing, memory, battery/thermal behavior and package size against explicit budgets.",
"- Release AAB/APK only after acceptance gates pass. Inject keystore/password from a secure local secret store at release time; never place signing material in prompts, localStorage, repository, logs or artifacts.",
"",
"### E. Definition of done",
"- The project opens in the pinned editor without parse/import errors and the core gameplay loop is actually playable.",
"- All agreed gameplay and UI acceptance criteria pass; debug APK installs and launches on the declared Android device matrix.",
"- Touch/input, lifecycle, save/load, network/offline behavior, performance and memory are tested as applicable.",
"- Export template and engine versions match; artifact metadata includes engine/source commit, project commit, ABI, package/version, test report and checksums.",
"- License/provenance, privacy, permissions, install instructions, known limitations and handoff are complete.",
"- Never report 'ready to play' based only on generated code or a successful desktop preview. Require Android install/launch evidence; require physical-device evidence for physical-device claims.",
"",
"### F. Execution boundary and safety",
"- The static Prompt Studio is the planning/control plane, not a Godot compiler or shell runner. Execute builds only through an explicitly authorized local agent or isolated CI runner.",
"- Use an ephemeral, least-privilege workspace with resource/time limits, restricted network and no host credential mounts. Ask before destructive operations or publishing.",
"- If the required runner, engine binary, templates, SDK or test device is unavailable, produce the exact blocker, reproducible setup steps and next action; do not simulate success."
].join("\n"):"";
out=`# ${val("project")||"Mobile Project"} — Engineering Prompt

## 0. Repository context dan evidence
- Repository: ${val("repositoryUrl")||"Belum diberikan; identifikasi repository/workspace aktif dari konteks kerja."}
- Konteks dari pengguna: ${val("repoContext")||"Tidak ada ringkasan. Inspeksi repository secara langsung sebelum menyimpulkan arsitektur atau kemampuan."}
- Jangan anggap fitur tersedia hanya karena disebut dalam prompt. Buktikan kemampuan melalui implementasi, konfigurasi, dokumentasi, atau tes.
- Jika akses repository tidak tersedia, jelaskan batasannya dan jangan berpura-pura telah memeriksa kode.

## 1. Peran dan misi
Bertindak sebagai principal mobile engineer, product-minded architect, UI/UX designer, dan QA lead. Rancang dan implementasikan produk production-ready; jangan hanya memberi mockup atau pseudocode jika implementasi diminta.

## 2. Ringkasan produk
- Nama: ${val("project")||"Belum ditentukan"}
- Tujuan: ${val("goal")||"Belum ditentukan"}
- Jenis: ${val("appType")}
- Pengguna: ${val("audience")||"Belum ditentukan"}
- Platform:
${bullets(devices)}
- Teknologi: ${val("stack")}

## 3. Fitur wajib
${bullets(features)}

## 4. Pengalaman perangkat dan desain
- Arah visual: ${val("design")||"Tentukan design system yang konsisten."}
- Dukung layar kecil hingga besar, orientasi, density dan font scaling.
- Gunakan layout adaptif; perhatikan safe area, notch, system bars, keyboard, insets, dan edge-to-edge.
- Touch target nyaman; state loading/empty/error/offline jelas.
- Sediakan aksesibilitas, kontras, semantic labels, screen reader, reduced motion, dan dynamic text.
- Tablet/foldable harus memanfaatkan ruang ekstra dengan pane/navigation adaptif.

## 5. Kompatibilitas perangkat
- OS minimum: ${val("minOs")}
- Kelas perangkat: ${val("tier")}
- Uji variasi resolusi, RAM, CPU/GPU, OS, orientasi, dan jaringan.
- Tangani lifecycle, background/foreground, process death, permission denial, low storage/memory, dan koneksi terputus.
- Deteksi kemampuan hardware dan sediakan fallback.

## 6. Kualitas engineering
Prioritaskan:
${bullets(quality)}
- Arsitektur modular, state management eksplisit, error handling, logging aman, dan konfigurasi environment.
- Security-by-design: least privilege, validasi input, secure storage, TLS, rahasia tidak boleh masuk source code.
- Performance: startup cepat, scrolling stabil, pekerjaan berat di background, asset efisien, hemat baterai/jaringan.
- Offline/resilience: sinkronisasi, retry/backoff, conflict handling, indikator status.
- Unit, integration, UI/E2E, accessibility, regression, dan matrix perangkat/OS. Jangan klaim tes lulus tanpa menjalankannya.

## 7. Spesifikasi framework
Sesuaikan praktik terbaik dengan ${val("stack")}. Verifikasi API dan dependency terhadap dokumentasi resmi. Untuk Godot, evaluasi scene/node/resource, input sentuh, renderer dan export preset. Untuk PWA, sertakan manifest, service worker, installability, offline fallback, HTTPS, dan cache aman.

## 8. Batasan proyek
${val("constraints")||"Tidak ada batasan tambahan. Nyatakan asumsi dan risiko."}

## 9. Deliverables
${val("detail")}
1. Ringkasan solusi dan asumsi.
2. Arsitektur, alur data, navigasi, struktur folder.
3. Design system dan responsive/adaptive layout.
4. Implementasi dan kode lengkap file yang berubah.
5. Integrasi backend/API dan skema data bila diperlukan.
6. Test plan, test cases, perintah dan hasil aktual.
7. Build, signing, release, observability, privacy, deployment.
8. Risiko, trade-off, dan pekerjaan lanjutan.

## 10. Cara kerja dan acceptance criteria
- Periksa repository sebelum mengubah file.
- Buat rencana singkat dan implementasikan bertahap.
- Jangan mengarang API, hasil build, benchmark, atau status deployment.
- Fitur inti harus memiliki state loading, success, empty, dan error.
- UI usable pada lebar 320 px tanpa overflow dan form tidak tertutup keyboard.
- Sertakan reproduksi bug dan langkah verifikasi.
- Jika informasi penting hilang, ajukan pertanyaan berdampak tinggi; selain itu nyatakan asumsi.

Hasil akhir harus maintainable, aman, hemat resource, dan realistis untuk perangkat target.

## 11. Repository-aware workflow — wajib berurutan
1. **Orientasi:** periksa branch, working tree, instruksi proyek (AGENTS.md, CONTRIBUTING, README), struktur folder, dan perubahan pengguna. Jangan menimpa pekerjaan yang belum di-commit.
2. **Discovery:** identifikasi entry point, bahasa/framework, package manifest dan lockfile, runtime/toolchain, konfigurasi build, CI/CD, deployment, environment, dan test suite. Catat versi serta bukti.
3. **Capability inventory:** petakan fitur, modul, API, komponen UI, integrasi, skrip, dan workflow yang benar-benar ada. Catat lokasi file, status (aktif/parsial/nonaktif/deprecated), dependensi, cara pakai, dan tes pembuktiannya.
4. **Architecture understanding:** telusuri alur data/control flow, batas modul, kontrak antarmuka, state/persistence, event, dependency graph, error handling, security boundary, dan extension point. Ikuti pola repository sebelum memperkenalkan pola baru.
5. **Compatibility assessment:** cocokkan target OS/browser/perangkat, runtime, versi bahasa/framework, API/dependency, build tool, permission, dan deployment. Gunakan feature detection, graceful fallback, dan matriks dukungan. Jangan menambah dependency atau menaikkan versi tanpa alasan terukur.
6. **Task mapping:** hubungkan kebutuhan ke capability inventory. Prioritaskan reuse, konfigurasi, dan komposisi fitur yang ada; tandai gap yang benar-benar membutuhkan implementasi baru. Pisahkan fakta, asumsi, risiko, dan pertanyaan.
7. **Plan and implement:** buat rencana kecil dengan acceptance criteria, ubah file sesedikit mungkin, jaga backward compatibility, hindari duplikasi, dan jangan hapus perilaku yang ada tanpa justifikasi.
8. **Verify:** jalankan lint, typecheck, unit/integration/E2E, build, accessibility, security, dan performance checks yang relevan. Laporkan perintah, hasil aktual, dan lingkungan; jangan mengarang hasil.
9. **Review:** periksa diff, regresi, secret leakage, dependency/license, accessibility, responsive behavior, offline/error states, observability, dokumentasi, dan dampak deployment.
10. **Handoff:** catat file dan alasan perubahan, keputusan, commit/PR, tes yang benar-benar dijalankan, blocker, serta next action dalam work log repository.

## 12. Aturan aktivasi kemampuan repository
- Sebelum membuat solusi, jelaskan capability yang akan dipakai dan bukti lokasinya.
- Gunakan fitur melalui entry point, API, command, config, atau workflow resmi; jangan membuat implementasi paralel bila jalur yang didukung sudah ada.
- Untuk kemampuan yang belum aktif, jelaskan prasyarat, langkah aktivasi, permission, risiko, dan cara verifikasi.
- Jangan klaim memahami seluruh repository hanya dari README atau nama folder; inspeksi sampai jalur yang relevan terpetakan.
- Jika informasi tidak dapat diverifikasi, tandai UNKNOWN dan jangan jadikan asumsi sebagai fakta.\n\n${godotWorkflow}`;
$("output").textContent=out;$("wordCount").textContent=out.trim().split(/\s+/).length+" words";$("charCount").textContent=out.length+" chars";}
let out="";
function storageGet(key,fallback=null){try{return localStorage.getItem(key)??fallback}catch(e){return fallback}}
function storageSet(key,value){try{localStorage.setItem(key,value);return true}catch(e){return false}}
function save(){const d={};ids.forEach(id=>d[id]=$(id).value);["devices","quality"].forEach(g=>d[g]=checked(g));if(!storageSet("qengine-form",JSON.stringify(d)))toast("Penyimpanan lokal tidak tersedia di browser ini.")}
function restore(){try{const d=JSON.parse(storageGet("qengine-form","{}"));ids.forEach(id=>{if(d[id]!==undefined)$(id).value=d[id]});["devices","quality"].forEach(g=>{if(Array.isArray(d[g]))document.querySelectorAll(`#${g} input`).forEach(x=>x.checked=d[g].includes(x.value))})}catch(e){storageSet("qengine-form","{}")}}
let toastTimer;function toast(t){$("toast").textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").textContent="",2600)}
function download(){const blob=new Blob([out],{type:"text/plain;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;const filename=(val("project")||"qengine-prompt").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"qengine-prompt";a.download=filename+".txt";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);toast("Prompt berhasil diunduh.")}
async function copy(){try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(out);toast("Prompt berhasil disalin.");return}}catch(e){}const t=document.createElement("textarea");t.value=out;t.setAttribute("readonly","");t.style.position="fixed";t.style.opacity="0";document.body.append(t);t.select();let ok=false;try{ok=document.execCommand("copy")}catch(e){}t.remove();toast(ok?"Prompt berhasil disalin.":"Browser menolak akses clipboard. Silakan pilih teks pada preview.")}
restore();generate();document.querySelectorAll("input,textarea,select").forEach(el=>{el.addEventListener("input",()=>{generate();save()});el.addEventListener("change",()=>{generate();save()})});
$("generateBtn").onclick=()=>{generate();save();toast("Prompt diperbarui.")};$("copyBtn").onclick=copy;$("downloadBtn").onclick=download;
$("resetBtn").onclick=()=>{ids.forEach(id=>$(id).value=defaults[id]);document.querySelectorAll("#devices input").forEach(x=>x.checked=x.value==="Android smartphone");document.querySelectorAll("#quality input").forEach(x=>x.checked=["Performance & battery","Security & privacy","Accessibility","Testing & CI/CD"].includes(x.value));generate();save();toast("Form dikembalikan ke nilai awal.")};
function applyTheme(theme){const light=theme==="light";document.body.classList.toggle("light",light);$("themeBtn").setAttribute("aria-pressed",String(light));$("themeBtn").setAttribute("aria-label",light?"Switch to dark theme":"Switch to light theme")}
$("themeBtn").onclick=()=>{const next=document.body.classList.contains("light")?"dark":"light";applyTheme(next);storageSet("qengine-theme",next)};let savedTheme=storageGet("qengine-theme");const themeMedia=window.matchMedia?.("(prefers-color-scheme: light)");applyTheme(savedTheme||(themeMedia?.matches?"light":"dark"));themeMedia?.addEventListener?.("change",event=>{if(!storageGet("qengine-theme"))applyTheme(event.matches?"light":"dark")});
let deferredPrompt;const installButton=$("installBtn");installButton.hidden=true;window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();deferredPrompt=event;installButton.hidden=false});installButton.onclick=async()=>{if(!deferredPrompt)return;installButton.disabled=true;try{await deferredPrompt.prompt();const choice=await deferredPrompt.userChoice;toast(choice.outcome==="accepted"?"QEngine berhasil ditambahkan ke perangkat.":"Instalasi belum dilakukan.")}catch(error){toast("Instalasi tidak tersedia pada browser ini.")}finally{deferredPrompt=null;installButton.hidden=true;installButton.disabled=false}};window.addEventListener("appinstalled",()=>toast("QEngine berhasil diinstal."));
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));