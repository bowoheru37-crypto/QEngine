# QEngine

QEngine is a local-first **Web Game Architect & Prompt Studio**: a static Progressive Web App (PWA) for designing and planning browser-playable 2D/3D games.

## Live web application

> **Repository scope note:** the repository root also contains a separate Vite/React/Express/Firebase/Gemini web application (`index.html`, `src/`, `server.ts`, and `server/`). It is not the same runtime as this static PWA, and the current GitHub Pages workflow publishes only `apps/qengine-prompt-studio/`. The two web surfaces have not been consolidated; do not remove or merge either implementation as cleanup without a separate architecture decision.

- Source: [apps/qengine-prompt-studio](apps/qengine-prompt-studio/)
- Local preview:
  ```bash
  cd apps/qengine-prompt-studio
  python3 -m http.server 8080
  ```
  Then open http://localhost:8080.
- No build step, API key, backend, or account is required.
- For PWA installation and service-worker features, use HTTPS or localhost.

## Features

- Game brief for genre, dimension, camera, core loop, controls, players, browser targets, performance and network/save requirements.
- Requirement-driven recommendations for Canvas, Phaser, Three.js, Babylon.js, DOM and Godot Web.
- Structured Game Architect prompt with design, architecture, milestones, role-specific workflows, QA, optimization, release and handoff.
- Repository-aware workflow that requires evidence, includes compatibility and verification gates, and explicitly states the limits of the static PWA.
- Automatic local draft persistence (browser storage).
- Copy generated prompt and export it as a .txt file.
- Conditional Godot Web export pathway: source/editor/template readiness, GDScript, WebAssembly/WebGL2, threading/COOP-COEP, MIME and browser validation.
- Light/dark theme.
- Responsive layout for narrow phone screens through desktop.
- Offline app shell after the first successful load.

All prompt generation and form handling happen in the browser. Form contents are not transmitted to a QEngine server.

## Development history

- Persistent project handoff, completed work, verification results, blockers, and next steps: [docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md). Read this log before continuing development.
- Repository-aware prompt workflow and capability activation contract: [docs/REPOSITORY_AWARE_PROMPT_WORKFLOW.md](docs/REPOSITORY_AWARE_PROMPT_WORKFLOW.md).

## Validation and deployment

- GitHub Actions validates JavaScript syntax, the web manifest, and local asset references.
- The `Deploy QEngine Prompt Studio` workflow publishes the contents of `apps/qengine-prompt-studio/` to GitHub Pages when changes are pushed to `main`.
- Deployment requires GitHub Pages to be configured to use **GitHub Actions** in repository Settings → Pages. The workflow reports deployment status and URL when GitHub accepts the deployment.

## Repository layout

- `apps/qengine-prompt-studio/` — static Web Game Architect PWA and current GitHub Pages deployment target.
- Repository root (`src/`, `server.ts`, `server/`) — separate Vite/React/Express/Firebase/Gemini web application; not published by the current Pages workflow.
- `engine/godot/` — Godot Engine source snapshot; usable as a source reference for a reviewed Web export workflow, but not itself a prebuilt editor or export template.
- `Compressedfile.zip` — original supplied source archive.
- `SOURCE_ARCHIVES.md` — archive provenance and import status.
- `THIRD_PARTY_NOTICES.md` — third-party licensing notes.

## Product direction and scope

Active scope is browser games and the QEngine website/PWA. Godot Web is supported as an engine choice when justified. Native Android/iOS, APK/AAB, and native build pipelines are deferred. See [Web Game Architect roadmap](docs/WEB_GAME_PROMPT_STUDIO.md).

## Licensing

See [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The MungilEngine plugin pack has no confirmed redistribution license; do not publish its contents until permission is verified.

## Browser testing

The web app has Playwright end-to-end tests for desktop Chromium and Pixel 7 emulation.

```bash
npm --prefix tests install
./tests/node_modules/.bin/playwright install chromium
NODE_PATH=./tests/node_modules ./tests/node_modules/.bin/playwright test
```

The test workflow runs automatically for web app, test, and Playwright configuration changes, and on pull requests targeting `main`.

### Accessibility and performance audits

Run the browser suite and focused accessibility scan:

```bash
npm --prefix tests install
./tests/node_modules/.bin/playwright install chromium
NODE_PATH=./tests/node_modules/.bin/playwright test
NODE_PATH=./tests/node_modules/.bin/playwright test --grep @a11y
```

The E2E workflow also runs Lighthouse for Performance, Accessibility, Best Practices, and SEO, then uploads the HTML/JSON report as the `qengine-lighthouse-report` artifact. For a local Lighthouse run, serve `apps/qengine-prompt-studio` on port `4174`, then run `./tests/node_modules/.bin/lighthouse http://127.0.0.1:4174 --chrome-flags='--headless --no-sandbox' --only-categories=performance,accessibility,best-practices,seo --output=html,json --output-path=./artifacts/lighthouse`.

## Firebase security

The Firebase browser configuration is supplied through `VITE_FIREBASE_*` build variables; do not commit a populated Firebase config file. These variables are visible in the browser bundle and are not secret storage. Restrict the Firebase API key by HTTP referrer and allowed APIs in Google Cloud Console. Keep `GEMINI_API_KEY` server-only. See [Firebase and credential security](docs/SECURITY_FIREBASE.md) for the exposure finding, containment steps, and verification checklist.
