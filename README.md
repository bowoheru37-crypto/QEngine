# QEngine

QEngine is a mobile-first engineering prompt workspace. This repository import contains the Prompt Studio PWA and project documentation.

## Prompt Studio
The app is in `apps/qengine-prompt-studio/`. It generates device-aware engineering prompts for Android, iOS, tablets, foldables, PWA, and Godot projects.

Run locally (no build step or API key required):
```bash
cd apps/qengine-prompt-studio
python3 -m http.server 8080
```
Open http://localhost:8080. For PWA installation and offline caching, serve over HTTPS or localhost.

Features include live prompt preview, copy, .txt export, local form persistence, light/dark theme, responsive layout, and service-worker caching. Prompt generation happens locally in the browser; form content is not sent to an AI service.

## Repository import status
- [x] Prompt Studio PWA and core documentation imported.
- [ ] Godot Engine source tree from the supplied archive.
- [ ] MungilEngine plugin pack from the supplied archive.

The full source trees are not yet present in this GitHub repository. The supplied ZIP contains approximately 7,036 Godot files plus the MungilEngine plugin pack. Transfer remains pending and will be marked complete only after the files are committed and verified.

## Licensing
See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Confirm redistribution permission for MungilEngine before publishing its contents publicly.
