QEngine Web Audiovisual Multi-File Bundle — KopiNusantara Sim

Struktur paket:
- index.html           (entry point HTML5)
- styles.css           (styling responsif & motion CSS)
- app.js               (logika game, Canvas/WebGL 2D/3D & Web Audio)
- manifest.webmanifest (metadata PWA)
- media-manifest.json  (deklarasi kapabilitas Audio, Image, Video & WebGL)
- assets/visual-*.svg  (2 aset vektor diekstrak)

Jalankan lokal dengan HTTP static server:
  npx serve .   atau   python3 -m http.server 8080