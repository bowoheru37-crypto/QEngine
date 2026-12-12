const $=id=>document.getElementById(id);
const ids=["project","goal","stack","appType","audience","features","design","minOs","tier","constraints","detail"];
const defaults={project:"Aurora Mobile",goal:"Aplikasi mobile yang cepat, intuitif, dan mudah digunakan untuk membantu pengguna mengelola aktivitas harian.",stack:"Flutter (Dart)",appType:"Produktivitas / utility",audience:"",features:"Onboarding sederhana\nDashboard personal\nPencarian dan filter\nNotifikasi yang dapat diatur\nMode offline untuk data penting",design:"Modern minimalis, hierarki visual jelas, navigasi bawah, dukungan light/dark mode.",minOs:"Android 10 / iOS 15+",tier:"Low-end hingga flagship",constraints:"",detail:"Lengkap dan implementable: arsitektur, struktur folder, kode inti, pengujian, deployment, dan dokumentasi."};
function checked(group){return [...document.querySelectorAll(`#${group} input:checked`)].map(x=>x.value)}
function val(id){return $(id).value.trim()}
function generate(){const devices=checked("devices"),quality=checked("quality"),features=val("features").split("\n").map(x=>x.trim()).filter(Boolean);const bullets=a=>a.length?a.map(x=>"- "+x).join("\n"):"- Belum ditentukan; nyatakan asumsi sebelum implementasi.";
out=`# ${val("project")||"Mobile Project"} — Engineering Prompt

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

Hasil akhir harus maintainable, aman, hemat resource, dan realistis untuk perangkat target.`;
$("output").textContent=out;$("wordCount").textContent=out.trim().split(/\s+/).length+" words";$("charCount").textContent=out.length+" chars";}
let out="";
function save(){const d={};ids.forEach(id=>d[id]=$(id).value);["devices","quality"].forEach(g=>d[g]=checked(g));try{localStorage.setItem("qengine-form",JSON.stringify(d))}catch(e){}}
function restore(){try{const d=JSON.parse(localStorage.getItem("qengine-form")||"{}");ids.forEach(id=>{if(d[id]!==undefined)$(id).value=d[id]});["devices","quality"].forEach(g=>{if(d[g])document.querySelectorAll(`#${g} input`).forEach(x=>x.checked=d[g].includes(x.value))})}catch(e){}}
function toast(t){$("toast").textContent=t;setTimeout(()=>$("toast").textContent="",2200)}
function download(){const blob=new Blob([out],{type:"text/plain;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=(val("project")||"qengine-prompt").toLowerCase().replace(/[^a-z0-9]+/g,"-")+".txt";a.click();URL.revokeObjectURL(url);toast("Prompt berhasil diunduh.")}
async function copy(){try{await navigator.clipboard.writeText(out);toast("Prompt berhasil disalin.")}catch(e){const t=document.createElement("textarea");t.value=out;document.body.append(t);t.select();document.execCommand("copy");t.remove();toast("Prompt disalin.")}}
restore();generate();document.querySelectorAll("input,textarea,select").forEach(el=>{el.addEventListener("input",()=>{generate();save()});el.addEventListener("change",()=>{generate();save()})});
$("generateBtn").onclick=()=>{generate();save();toast("Prompt diperbarui.")};$("copyBtn").onclick=copy;$("downloadBtn").onclick=download;
$("resetBtn").onclick=()=>{ids.forEach(id=>$(id).value=defaults[id]);document.querySelectorAll("#devices input").forEach(x=>x.checked=x.value==="Android smartphone");document.querySelectorAll("#quality input").forEach(x=>x.checked=["Performance & battery","Security & privacy","Accessibility","Testing & CI/CD"].includes(x.value));generate();save();toast("Form dikembalikan ke nilai awal.")};
$("themeBtn").onclick=()=>{document.body.classList.toggle("light");localStorage.setItem("qengine-theme",document.body.classList.contains("light")?"light":"dark")};if(localStorage.getItem("qengine-theme")==="light")document.body.classList.add("light");
let deferredPrompt;$("installBtn").hidden=true;window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;$("installBtn").hidden=false});$("installBtn").onclick=async()=>{if(deferredPrompt){deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$("installBtn").hidden=true}};
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));