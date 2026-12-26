# Third-party notices and provenance

## Godot Engine source
The supplied archive identifies its snapshot as Godot Engine 4.8.0 RC. Godot Engine is distributed under the MIT license. Consult and retain upstream notices: https://github.com/godotengine/godot/blob/master/LICENSE.txt

## MungilEngine plugin pack
The supplied MungilEngine archive references bowoheru37-crypto/MungilEngine but does not declare a license. Confirm redistribution permission before publishing its contents publicly.

## QEngine Prompt Studio
The Prompt Studio integration code is provided under the MIT License unless a file states otherwise.

## Mungil Engine V7 anatomical humanoid geometry (MIT)

Source repository: https://github.com/bowoheru37-crypto/Mungil-engine-prompt-

Source file: `src/engine/humanoid3d.ts` (the pure `buildAnatomicalHumanMeshData` / lofted-ring geometry approach).

Adapted portions in QEngine: the offline 7.5-head anatomical mesh construction, lofted torso/limb/head forms and prompt-conditioned low-poly profile choices in `src/lib/offlineGameGenerator.ts`. The QEngine adaptation is a clean, dependency-free geometry implementation. The source's Three.js runtime rig, renderer, and other generator modules were not copied.

MIT License

Copyright (c) 2026 Mungil Engine V7 Contributors (Bowo: Guardian of Light)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

