# QEngine mobile runtime recovery — 2026-12-15

## User-visible evidence

The itel A70 / Android Chrome screenshot shows the main QEngine UI and Studio drawer mounted, but the static HTML runtime fallback is displayed over the application. This is materially different from the earlier white-screen bootstrap failure fixed by PR #66.

## Root cause in the fallback behavior

The HTML shell registered global `error` and `unhandledrejection` listeners that always enabled the fatal-looking overlay. They did not check whether `src/main.tsx` had already mounted the application. Consequently, an optional/background rejection after startup could show a fatal reload prompt over a still-interactive application. The screenshot is consistent with this false-positive overlay; the exact originating rejection cannot be identified from a screenshot alone.

## Changes on `perf/low-entry-android-mobile-budget`

- `index.html`: only show the fatal fallback before `qengine-app-ready`; ignore later background errors for purposes of the bootstrap overlay. Preserve a short, bounded startup diagnostic and the reload action.
- `src/components/StudioDrawer.tsx`: constrain the drawer to a flex column, put the menu list in its own overscroll-contained scroll region, and keep the action footer from being pushed into the scrollable content.
- `tests/root-app.spec.js`: add browser regression coverage for post-mount unhandled rejections and narrow mobile drawer scrolling/footer visibility.

## Validation status

- Source edits committed to the existing low-entry Android optimization branch.
- Automated tests and physical itel A70 verification have **not yet been run** for these latest commits.
- The source-level fix prevents optional post-mount errors from triggering the HTML bootstrap banner; it does not claim to fix the underlying optional request/rejection.
- Next: run locked install, production build/typecheck, Playwright desktop/mobile E2E, inspect any remaining console/page errors, verify the live Pages deployment, then repeat cold-load/menu/game navigation on the physical itel A70.

## Constraints

Preserve the repository directory structure. Do not change Mungil Language. Do not clear user browser storage as a troubleshooting step.
