# Source archive manifest

The repository contains the supplied Godot Engine 4.8.0 RC source archive and its extracted source tree.

- Original archive: `Compressedfile.zip`.
- Extracted source: `engine/godot/`.
- GitHub Actions extraction workflow: `.github/workflows/import-godot-source.yml`.
- Extraction was verified by the successful workflow run recorded in repository Actions.

The MungilEngine plugin pack is not represented as an approved public redistribution. Its supplied archive did not declare a license; obtain permission before publishing its contents.

The current development focus is the QEngine Prompt Studio web/PWA at `apps/qengine-prompt-studio/`. Godot source is retained in the repository but is not included in the web deployment.


## Godot 4.8 stable source synchronization

The currently extracted `engine/godot/` tree and `Compressedfile.zip` are the supplied Godot 4.8.0 RC source snapshot. Upstream Godot 4.8 stable was released on 2026-12-10. The official stable tag is `4.8-stable`, commit `6b1d9928daae3867beddb1110a99468b4b09cf34`; official source archive `godot-4.8-stable.tar.xz` SHA-256: `c2686fa37cee39830d25424722d9d17a2c942e062efab5792cc0faeae43303d4`.

**Status: not yet synchronized.** The stable source replacement must happen on a dedicated branch after checksum verification, archive path validation, source/license review and local-diff assessment. Build the editor and matching Android export templates from the same stable commit before declaring engine readiness. See [Godot Engine Capability Profile](docs/GODOT_ENGINE_CAPABILITY_PROFILE.md).
