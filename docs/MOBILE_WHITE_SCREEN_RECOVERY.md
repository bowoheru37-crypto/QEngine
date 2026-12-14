# QEngine Mobile White-Screen Recovery

**Status:** Root cause confirmed from live production HTML; corrective patch prepared for governed review.  
**Affected URL:** https://bowoheru37-crypto.github.io/QEngine/  
**Target device:** Android / itel A70 (physical verification still required).

## Evidence

A live production scrape of the affected URL returned HTTP 200 but the served document contained:

- An empty `<div id="root"></div>`.
- A module script pointing to `https://bowoheru37-crypto.github.io/src/main.tsx`.
- Manifest and icon URLs rooted at `/`, outside the project-site path `/QEngine/`.

The TypeScript/TSX source entry point is not a browser-ready production bundle. GitHub Pages serves static files and does not run Vite's development transform. The root-relative paths also resolve outside the project-site directory. Either failure prevents the application from mounting; together they explain the observed blank screen.

## Corrective changes in this patch

1. Build the canonical root Vite application with the locked Bun dependencies.
2. Set Vite's production base to `/QEngine/` only in the Pages build; keep `/` for local/server deployments.
3. Publish `dist/`, never raw repository source or the legacy Prompt Studio folder.
4. Add a lightweight HTML startup fallback so a failed module load no longer produces a completely blank page.
5. Register the service worker under the project path and make offline caching best-effort; optional missing assets cannot abort installation.
6. Make the web manifest paths relative to its own project-site location.
7. Add CI artifact checks that reject uncompiled TSX entry points and incorrect asset prefixes.
8. Trigger deployment when the root application, public assets, build configuration or lockfile changes.

## Boundaries and follow-up

- The static Pages host does not provide the QEngine server API. API-backed generation/authentication features still require their configured backend and must be tested separately.
- Automated build success does not prove physical-device compatibility. The final acceptance test must be performed on Android Chrome, including cold load, reload, navigation, and a low-memory/reduced-network pass.
- No user browser storage is cleared by this patch.
- The legacy `apps/qengine-prompt-studio/` source remains in the repository; this deployment workflow no longer publishes it as the root QEngine application.

## Acceptance criteria

- [ ] CI installs exactly from `bun.lock` and runs the existing production build/typecheck.
- [ ] The Pages artifact contains `index.html`, hashed assets, manifest, service worker, offline page and icons.
- [ ] Production HTML references compiled `/QEngine/assets/*` files and contains no `/src/main.tsx` reference.
- [ ] The deployment workflow runs only after the reviewed change is merged to `main`.
- [ ] Live HTML and every referenced CSS/JS asset return successful responses after deployment.
- [ ] itel A70 renders QEngine instead of a white screen; physical verification is recorded separately.
