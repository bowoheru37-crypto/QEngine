# QEngine Visual Lexicon v2 — 170 istilah

> **Integration status — 2026-12-28:** v2 is integrated across online creative variation, offline game planning, Asset Studio local image/video conditioning, eight-view turnaround and PBR paths in combined Draft PR #122. Negative constraints, role-aware tags, audio-task bypass and device-tier budgets are preserved. Exact-head CI passed on code head `9e91c2e4aafdfd671637c679ac4ac6d96960f089` and docs head `c90da2fb7509040aac9d8cbb2769b5c9c2f0ab45`; manual perceptual/local-model/low-end Android acceptance remain tracked in `docs/WEB_EXECUTION_LEDGER.md`.


Mode: o=off f=fake/palsu b=baked r=real/asli p=prompt-only. Cost & impact 0-10.


## material (22)

| Istilah | Token prompt | Cost | Impact | Potato | Balanced | Cinematic | Implementasi QEngine |
|---|---|---:|---:|---|---|---|---|
| **Procedural Noise** | procedural noise texture detail, multi-scale surface variation | 0 | 8 | b | b | b | bake 256, fBm 3 oktaf, seed deterministik |
| **Normal Mapping** | normal mapped surface detail, cracked relief | 1 | 8 | b | b | r | Sobel dari height, XY saja Z dihitung ulang |
| **Roughness Map** | roughness variation, polished beside matte surfaces | 0 | 8 | b | b | r | channel G ORM, jangan tekstur terpisah |
| **Albedo / Base Color** | clean albedo base color, no baked lighting | 0 | 7 | b | b | b | sRGB, tanpa shadow/highlight terbakar |
| **Bump Map** | fine bump micro-relief | 1 | 4 | b | b | b | pengganti normal untuk detail sangat halus |
| **Metallic Map** | metallic mask, bare metal versus dielectric | 0 | 6 | b | b | r | channel B ORM, nilai hampir biner 0/1 |
| **Height / Parallax Occlusion** | parallax occlusion depth in stone and brick | 3 | 6 | f | r | r | potato: offset UV 1 langkah saja |
| **Displacement / Tessellation** | displaced geometry silhouette detail | 8 | 5 | o | f | r | potato off, siluet dari mesh LOD |
| **Curvature Map** | curvature-driven edge highlighting | 0 | 6 | b | b | b | mask induk untuk edge wear dan grime |
| **Cavity Map** | darkened cavities and recesses | 0 | 5 | b | b | b | turunan AO radius kecil |
| **Thickness Map** | thickness-driven light transmission | 0 | 5 | b | b | r | mengendalikan kuat SSS per area |
| **Emissive Map** | emissive map glowing details | 1 | 6 | r | r | r | pasangan wajib bloom/glow sprite |
| **Alpha Cutout / Scissor** | alpha cutout foliage and fences | 2 | 6 | r | r | r | opaque pipeline, shadow benar, waspada overdraw |
| **Detail Normal Map** | tileable micro detail normal, skin pores, fabric weave | 1 | 6 | b | r | r | tile kecil 128 diulang, fade by distance |
| **Triplanar Mapping** | triplanar rock texturing, no stretched UVs | 4 | 5 | f | r | r | potato: proyeksi sumbu dominan saja |
| **Anti-Tiling Breakup** | non-repeating texture breakup, macro variation | 1 | 7 | b | b | r | macro noise skala besar di atas tile kecil |
| **Vertex Paint / Splat Map** | vertex painted material blending, worn paths | 1 | 7 | r | r | r | 4 material 1 draw, mask di vertex color |
| **Clearcoat** | clearcoat lacquer over paint and wet surfaces | 3 | 6 | f | r | r | potato: specular lobe kedua murah |
| **Cloth Sheen** | fabric sheen, velvet rim glow | 2 | 5 | f | r | r | Charlie sheen, palsu: fresnel berwarna kain |
| **Anisotropic Specular** | anisotropic brushed metal and hair highlights | 3 | 6 | f | r | r | highlight memanjang mengikuti arah serat |
| **Iridescence** | iridescent oil slick and insect wing sheen | 2 | 4 | f | r | r | geser hue dari fresnel |
| **Transmission** | transmissive glass and liquid volume | 7 | 6 | f | f | r | potato: alpha + refraction offset palsu |

## lighting (20)

| Istilah | Token prompt | Cost | Impact | Potato | Balanced | Cinematic | Implementasi QEngine |
|---|---|---:|---:|---|---|---|---|
| **Ambient Occlusion** | ambient occlusion in crevices, contact grounding | 0 | 9 | b | b | r | bake cavity, SSAO dilarang di potato |
| **Subsurface Scattering** | subsurface scattering, backlit translucency | 1 | 7 | f | f | r | wrap lighting 0.4-0.6 + tint backlit |
| **Fresnel Rim Light** | fresnel rim light tracing silhouettes | 1 | 8 | r | r | r | pow(1-NdotV,3), termurah berdampak besar |
| **Hemisphere Ambient Light** | hemisphere sky-ground ambient light | 0 | 7 | r | r | r | langit atas, tanah bawah, pengganti ambient flat |
| **Image-Based Lighting (IBL)** | image based lighting from environment panorama | 2 | 8 | f | r | r | potato: gradien langit 3 warna sebagai env |
| **Sky Light** | soft skylight fill from above | 0 | 6 | r | r | r | pasangan matahari keras |
| **Baked Lightmap GI** | baked global illumination lightmaps | 0 | 8 | b | b | b | GI gratis runtime, bake saat generate |
| **Light Probes / Irradiance Volume** | light probe ambient for moving characters | 1 | 6 | f | r | r | potato: 1 probe global dari warna langit |
| **Color Bleeding** | color bleeding bounce light between surfaces | 0 | 6 | f | b | r | tint ambient dari warna tanah/dinding dominan |
| **SSAO** | screen space ambient occlusion | 6 | 6 | o | f | r | Godot: Forward+ saja, Mobile/Compatibility tidak |
| **SSIL / SSGI** | screen space indirect lighting | 8 | 5 | o | o | r | Godot Forward+ saja |
| **SDFGI / VoxelGI** | real-time signed distance field global illumination | 9 | 5 | o | o | p | prompt saja di browser, asli hanya desktop Godot |
| **Path Tracing** | path traced global illumination, multi-bounce light | 10 | 6 | p | p | p | token prompt gambar, tidak pernah runtime |
| **Area Lights** | soft area light window glow | 4 | 6 | f | r | r | potato: quad emissive + point light |
| **Physical Light Falloff** | inverse square light falloff, practical lamps | 1 | 6 | r | r | r | lampu terasa nyata, bukan lingkaran flat |
| **Bounce Fill Light** | warm bounce fill from ground | 0 | 6 | f | f | r | directional kedua lemah dari bawah |
| **GGX Microfacet Specular** | GGX microfacet specular highlight with long tail | 2 | 7 | f | r | r | potato: Blinn-Phong exponent dari roughness |
| **Burley / Disney Diffuse** | energy conserving rough diffuse, retroreflection | 1 | 5 | f | r | r | penting untuk tanah/kain kasar |
| **Oren-Nayar Rough Diffuse** | rough diffuse clay and sand shading | 2 | 4 | f | f | r | alternatif Burley, pilih satu |
| **Specular Occlusion** | specular occlusion in crevices | 0 | 5 | b | r | r | AO juga menekan specular, bukan hanya diffuse |

## shadow (7)

| Istilah | Token prompt | Cost | Impact | Potato | Balanced | Cinematic | Implementasi QEngine |
|---|---|---:|---:|---|---|---|---|
| **Soft Directional Shadows** | soft directional shadows, long raking light | 6 | 9 | f | r | r | potato: blob+sprite skew; balanced: 512 PCF4 |
| **Contact Shadow** | tight contact shadows grounding objects | 3 | 8 | f | r | r | potato: blob elips, ini penentu rasa menempel |
| **Cascaded Shadow Maps** | cascaded shadow maps crisp near camera | 7 | 5 | o | f | r | potato 1 cascade kecil mengikuti pemain |
| **PCF Filtering** | percentage closer filtered soft shadow edges | 2 | 5 | f | r | r | 4 tap balanced, 9 tap cinematic |
| **PCSS Contact Hardening** | contact hardening shadows, sharp at touch soft far | 6 | 6 | o | f | r | penumbra tumbuh dengan jarak caster |
| **Shadow Bias / Normal Offset** | no shadow acne, no peter-panning detachment | 0 | 5 | r | r | r | aturan tuning, bukan efek visual |
| **Gobo / Dappled Light** | dappled light through leaves, window gobo patterns | 1 | 7 | f | r | r | tekstur cookie bergerak lambat, sangat murah |

## reflection (6)

| Istilah | Token prompt | Cost | Impact | Potato | Balanced | Cinematic | Implementasi QEngine |
|---|---|---:|---:|---|---|---|---|
| **Planar Reflection** | planar reflections on water and wet ground | 10 | 7 | f | r | r | potato: sprite terbalik+distorsi |
| **Screen-Space Reflections** | screen space reflections on glossy floors | 8 | 6 | o | f | r | Godot Forward+; potato pakai probe |
| **Reflection Probe Cubemap** | reflection probe environment reflections | 1 | 7 | b | r | r | cubemap 64 bake, roughness memilih mip |
| **Refraction** | refraction through glass and water, IOR 1.33-1.5 | 4 | 6 | f | r | r | offset UV dari normal |
| **Chromatic Dispersion** | prismatic dispersion in crystal and droplets | 4 | 4 | f | f | r | sample RGB offset berbeda |
| **Transparency Sorting** | correct transparent layering, no sorting artifacts | 1 | 4 | r | r | r | aturan pipeline: opaque, cutout, transparan urut jauh-dekat |

## water (9)

| Istilah | Token prompt | Cost | Impact | Potato | Balanced | Cinematic | Implementasi QEngine |
|---|---|---:|---:|---|---|---|---|
| **Water Caustics** | water caustics rippling over submerged surfaces | 2 | 6 | f | f | r | tile bake 2 layer additive, hanya piksel air |
| **Gerstner Waves** | gerstner waves, sharp crests flat troughs | 3 | 7 | f | r | r | 3 gelombang potato, 4-8 cinematic |
| **Shoreline Foam** | shoreline foam lapping at beach edge | 2 | 7 | f | r | r | mask kedalaman + noise bergerak |
| **Whitecap Crest Foam** | whitecap foam on wave crests | 2 | 5 | f | r | r | mask Jacobian/ketinggian gelombang |
| **Beer-Lambert Depth Absorption** | depth absorption turquoise shallows to deep navy | 2 | 8 | f | r | r | warna dari kedalaman, penentu air meyakinkan |
| **Underwater Fog & God Rays** | underwater fog, light shafts, floating particles | 3 | 6 | f | r | r | fog teal + partikel plankton |
| **Wet Sand Band** | wet sand dark band at waterline | 0 | 5 | b | r | r | pita gelap mengkilap di garis air |
| **Ripples & Splashes** | rain ripples, splash rings, wake foam | 3 | 5 | f | r | r | ring sprite membesar memudar |
| **Waterfall Mist** | waterfall mist spray at plunge pool | 3 | 6 | f | r | r | sprite kabut additive di kaki air terjun |

## atmosphere (14)

| Istilah | Token prompt | Cost | Impact | Potato | Balanced | Cinematic | Implementasi QEngine |
|---|---|---:|---:|---|---|---|---|
| **Volumetric Fog** | volumetric fog, atmosphere matching horizon color | 9 | 8 | f | f | f | tidak pernah raymarch di browser: fog jarak+gradien+layer debu |
| **Rayleigh Scattering** | rayleigh blue sky gradient, warm horizon | 1 | 8 | f | r | r | gradien 3 stop cukup di potato |
| **Mie Scattering** | mie forward scattering halo around sun | 1 | 7 | f | r | r | glow matahari dari dot(view,sun) pangkat |
| **Aerial Perspective** | aerial perspective, distant mountains fade blue | 1 | 8 | f | r | r | fog warna langit, bukan putih |
| **Height Fog** | height fog pooling in valleys | 2 | 7 | f | r | r | fog kuat di bawah ketinggian tertentu |
| **God Rays / Crepuscular Rays** | crepuscular god rays through canopy and clouds | 6 | 7 | f | f | r | potato: quad additive miring dari celah cahaya |
| **Sun Disc & Halo** | sun disc with atmospheric halo | 0 | 6 | f | r | r | sprite + halo, jangan bloom saja |
| **Cumulus Clouds** | volumetric cumulus clouds with silver lining | 7 | 7 | f | f | r | potato: sprite awan berlapis parallax |
| **Cloud Shadows** | moving cloud shadows over landscape | 1 | 6 | f | r | r | noise skala besar menggelapkan tanah, murah sekali |
| **Dust Motes** | dust motes floating in light shafts | 2 | 6 | r | r | r | partikel titik additive sangat kecil |
| **Rain** | rain streaks, splashes, wet sheen | 4 | 7 | f | r | r | streak sprite miring + splash ring |
| **Lightning Flash** | lightning flash illuminating clouds | 1 | 5 | f | r | r | ambient flash 80ms + rim |
| **Rainbow / Glory** | faint rainbow after rain | 1 | 3 | f | f | r | busur gradien alpha rendah |
| **Stars & Moonlight** | star field, moonlight blue rim | 1 | 6 | f | r | r | titik bake di sky, cahaya bulan directional biru |

## post (12)

| Istilah | Token prompt | Cost | Impact | Potato | Balanced | Cinematic | Implementasi QEngine |
|---|---|---:|---:|---|---|---|---|
| **Emissive Bloom** | emissive bloom on flames and neon | 5 | 7 | f | r | r | potato: glow sprite additive |
| **ACES Filmic Tone Mapping** | ACES filmic tone mapping, cinematic color grade | 1 | 10 | r | r | r | selalu terakhir sebelum sRGB, exposure 1.0-1.15 |
| **AgX Tone Mapping** | AgX tone mapping, clean desaturation of bright colors | 1 | 7 | f | r | r | alternatif ACES, hue shift lebih kecil; pilih satu |
| **Auto Exposure / Eye Adaptation** | auto exposure eye adaptation entering dark areas | 2 | 6 | f | r | r | lerp exposure lambat |
| **Lift Gamma Gain** | lift gamma gain color balance | 0 | 6 | r | r | r | shadow/midtone/highlight terpisah |
| **Split Toning** | split toning, cool shadows warm highlights | 0 | 7 | r | r | r | teal-orange versi halus |
| **3D LUT Grade** | cinematic LUT color grade | 1 | 6 | f | r | r | LUT 16^3 sebagai tekstur strip |
| **White Balance Kelvin** | white balance 5600K daylight, warm practicals | 0 | 6 | r | r | r | suhu warna konsisten antar sumber cahaya |
| **Vibrance over Saturation** | vibrance, protected skin tones | 0 | 5 | r | r | r | naikkan warna lemah, lindungi kulit |
| **Contrast S-Curve** | filmic S-curve contrast, soft toe and shoulder | 0 | 6 | r | r | r | toe/shoulder lembut, bukan kontras keras |
| **Debanding Dither** | dithered gradients, no color banding | 0 | 6 | r | r | r | dither 1/255, wajib untuk langit gradien |
| **Sharpening (CAS)** | contrast adaptive sharpening | 1 | 4 | f | r | r | setelah upscale, jangan sebelum |

## weathering (8)

| Istilah | Token prompt | Cost | Impact | Potato | Balanced | Cinematic | Implementasi QEngine |
|---|---|---:|---:|---|---|---|---|
| **Edge Wear** | edge wear revealing bare material on corners | 0 | 7 | b | b | b | mask curvature cembung + chip noise |
| **Grime & Dirt** | grime collecting in recesses and gravity streaks | 0 | 7 | b | b | b | mask (1-AO) + streak vertikal |
| **Rust & Corrosion** | rust patches, pitting, corrosion streaks | 0 | 6 | b | b | b | metallic 0, roughness 0.85 di area karat |
| **Dust Layer** | settled dust on upward facing surfaces | 0 | 6 | b | b | r | mask normal.y, warna tanah lokal |
| **Wetness & Puddles** | wet surfaces, puddle reflections, darkened soaked ground | 3 | 8 | f | r | r | roughness turun + albedo gelap + refleksi palsu |
| **Snow Accumulation** | snow settling on upward surfaces | 1 | 5 | b | r | r | mask normal.y + noise tepi |
| **Moss & Algae Growth** | moss in damp shaded crevices | 0 | 5 | b | b | b | mask AO + kelembapan + sisi teduh |
| **Decals** | weathering decals, stains, cracks, signage | 2 | 6 | f | r | r | potato: quad datar, bukan proyeksi volume |

## nature (9)

| Istilah | Token prompt | Cost | Impact | Potato | Balanced | Cinematic | Implementasi QEngine |
|---|---|---:|---:|---|---|---|---|
| **Terrain Heightmap** | heightmap terrain with carved valleys | 0 | 7 | b | b | b | bake dari ridged fBm + domain warp |
| **Hydraulic Erosion** | hydraulic erosion gullies and sediment fans | 0 | 6 | b | b | b | simulasi saat generate saja, bukan runtime |
| **Foliage Alpha Cards** | alpha card foliage clusters | 3 | 7 | r | r | r | waspada overdraw, ini biaya tersembunyi terbesar |
| **Wind Sway** | wind sway bending grass and canopy | 1 | 7 | r | r | r | vertex bend bobot root-ke-tip |
| **Leaf Translucency** | backlit leaf translucency, glowing canopy | 1 | 7 | f | r | r | wrap + tint hijau saat backlit |
| **Instanced Grass** | instanced grass blades, dense ground cover | 4 | 7 | f | r | r | potato: card rumput chunk, jarak terbatas |
| **Impostor / Billboard LOD** | billboard impostor trees at distance | 0 | 6 | r | r | r | LOD jauh 1 quad, hemat draw call |
| **Rock & Debris Scatter** | scattered rocks, debris, ground clutter | 2 | 6 | r | r | r | instancing, variasi skala rotasi dari seed |
| **Path Wear** | worn dirt path through grass | 0 | 6 | b | b | b | splat mask mengikuti spline jalan |

## character (9)

| Istilah | Token prompt | Cost | Impact | Potato | Balanced | Cinematic | Implementasi QEngine |
|---|---|---:|---:|---|---|---|---|
| **Skin Pore Micro-Normal** | skin pore micro texture, natural imperfections | 1 | 7 | b | r | r | tile 128, fade jarak, jangan plastik |
| **Dual-Lobe Skin Specular** | dual lobe skin specular, oily sheen over soft glow | 2 | 6 | f | r | r | dua highlight: tajam + lebar |
| **Anisotropic Hair Highlight** | anisotropic hair highlight band | 2 | 7 | f | r | r | pita highlight mengikuti arah rambut |
| **Hair Cards** | alpha hair cards with strand detail | 3 | 6 | r | r | r | urut transparansi hati-hati |
| **Cornea Clearcoat & Catchlight** | wet cornea clearcoat, catchlight in eyes | 1 | 8 | f | r | r | titik catchlight = rasa hidup |
| **Iris Detail & Limbus Ring** | detailed iris fibers, dark limbus ring | 0 | 6 | b | b | b | bake tekstur iris prosedural radial |
| **Tear Line Wetness** | wet tear line along lower eyelid | 1 | 5 | f | r | r | garis specular tipis |
| **Cloth Wrinkle Normal** | cloth wrinkle normal detail, fabric weave | 1 | 6 | b | r | r | normal tile + wrinkle dari pose |
| **Catchlight Design** | shaped catchlight, window reflection in eyes | 0 | 5 | f | f | r | bentuk jendela/ring di mata |

## vfx (9)

| Istilah | Token prompt | Cost | Impact | Potato | Balanced | Cinematic | Implementasi QEngine |
|---|---|---:|---:|---|---|---|---|
| **Soft Particles** | soft particles fading into ground, no hard intersection | 3 | 7 | f | r | r | potato: fade alpha manual dekat tanah |
| **Flipbook Smoke & Fire** | flipbook smoke and fire sprite animation | 2 | 7 | r | r | r | atlas 4x4 bake prosedural |
| **Stretched Spark Billboards** | velocity stretched sparks and embers | 1 | 6 | r | r | r | billboard memanjang searah gerak |
| **Dust Puffs** | dust puffs kicked up by feet and wheels | 2 | 6 | r | r | r | sprite lembut alpha rendah, jangan bola krem |
| **Embers & Fireflies** | drifting embers and fireflies | 1 | 6 | r | r | r | titik additive berkelip |
| **Heat Haze** | heat haze distortion over hot ground and exhaust | 4 | 5 | f | r | r | offset UV noise, area kecil saja |
| **Trail Ribbons** | motion trail ribbons, speed lines | 2 | 5 | r | r | r | strip mengikuti gerak, fade ekor |
| **Debris Chunks** | flying debris chunks with rotation | 2 | 5 | r | r | r | mesh kecil instanced |
| **Shockwave Ring** | shockwave distortion ring | 3 | 4 | f | r | r | ring skala membesar + distorsi |

## camera (15)

| Istilah | Token prompt | Cost | Impact | Potato | Balanced | Cinematic | Implementasi QEngine |
|---|---|---:|---:|---|---|---|---|
| **Focal Length Character** | 50mm natural perspective lens | 0 | 7 | p | p | p | 24mm ruang luas, 85mm kompresi potret |
| **Shallow Depth of Field** | shallow depth of field, creamy background falloff | 6 | 7 | f | r | r | potato: blur background layer saja |
| **Deep Focus** | deep focus, everything sharp f/11 | 0 | 5 | p | p | p | konflik dengan shallow DOF, pilih satu |
| **Bokeh Character** | creamy bokeh discs, oval anamorphic bokeh | 5 | 5 | f | r | r | sprite disc di highlight background |
| **Rack Focus** | rack focus shift between subjects | 4 | 4 | f | r | r | animasi fokus, untuk video |
| **Motion Blur** | motion blur, 180 degree shutter | 5 | 6 | f | r | r | potato: streak sprite + blur radial tepi |
| **Anamorphic Lens** | anamorphic lens, oval bokeh, horizontal blue flare | 2 | 6 | f | f | r | konflik spherical, pilih satu |
| **Lens Flare** | lens flare ghosts and halo | 2 | 5 | f | r | r | sprite ghost segaris sumbu matahari |
| **Halation** | red-orange halation glow around highlights | 2 | 5 | f | r | r | bloom berwarna kemerahan khusus highlight |
| **Chromatic Aberration** | subtle chromatic aberration at frame edges | 1 | 4 | f | r | r | offset RGB radial, sangat tipis |
| **Vignette** | gentle vignette darkening frame corners | 0 | 6 | r | r | r | gradien radial, fokus ke tengah |
| **Film Grain** | fine film grain, organic texture | 1 | 6 | r | r | r | noise per frame alpha 0.03-0.06, menyembunyikan banding |
| **Lens Distortion** | slight barrel distortion wide lens | 2 | 3 | f | r | r | hanya untuk lensa lebar |
| **Handheld Micro-Shake** | subtle handheld camera micro movement | 0 | 4 | r | r | r | noise rotasi sangat kecil, untuk video |
| **Black Mist Diffusion** | black mist diffusion, soft glowing highlights | 3 | 5 | f | r | r | bloom lembut + kontras turun |

## quality (13)

| Istilah | Token prompt | Cost | Impact | Potato | Balanced | Cinematic | Implementasi QEngine |
|---|---|---:|---:|---|---|---|---|
| **FXAA** | FXAA anti-aliased edges | 2 | 5 | r | r | r | termurah, sedikit blur tekstur |
| **SMAA** | SMAA crisp anti-aliased edges | 3 | 6 | f | r | r | lebih tajam dari FXAA |
| **TAA Temporal Anti-Aliasing** | temporal anti-aliasing, stable thin detail | 4 | 7 | o | r | r | ghosting pada gerak cepat |
| **MSAA** | MSAA clean geometry edges | 6 | 6 | f | r | r | potato 2x bila tersedia |
| **Dynamic Resolution Scaling** | dynamic resolution maintaining frame rate | 0 | 7 | r | r | r | governor menurunkan skala render |
| **Spatial Upscaling (FSR-style)** | spatial upscaling with edge reconstruction | 3 | 6 | f | r | r | render 0.66 lalu upscale+sharpen |
| **Mipmaps & Anisotropic Filtering** | anisotropic filtering, sharp ground at grazing angles | 1 | 7 | r | r | r | aniso 4x potato, cegah shimmer tanah |
| **Texture Compression & Atlasing** | compressed texture atlas, single draw call batches | 0 | 6 | r | r | r | atlas + packing channel |
| **LOD & HLOD** | level of detail, distant impostors | 0 | 7 | r | r | r | tukar mesh by jarak, crossfade |
| **Frustum & Occlusion Culling** | occlusion culled scene, only visible drawn | 0 | 7 | r | r | r | chunk grid untuk dunia terbuka |
| **GPU Instancing** | instanced repeated props and vegetation | 0 | 8 | r | r | r | satu draw ribuan salinan |
| **Overdraw Control** | minimal transparent overdraw | 0 | 8 | r | r | r | musuh utama GPU tile-based mobile |
| **Half Precision Shaders** | mediump half precision fragment math | 0 | 6 | r | r | r | mediump default, highp hanya posisi/UV/depth |

## composition (9)

| Istilah | Token prompt | Cost | Impact | Potato | Balanced | Cinematic | Implementasi QEngine |
|---|---|---:|---:|---|---|---|---|
| **Foreground-Midground-Background** | layered depth, foreground framing, distant backdrop | 0 | 9 | p | p | p | penentu kedalaman terbesar di prompt |
| **Leading Lines** | leading lines guiding eye to subject | 0 | 6 | p | p | p | jalan/sungai menuju subjek |
| **Silhouette Readability** | strong silhouette against bright backdrop | 0 | 8 | p | p | p | subjek terbaca dalam 0.5 detik |
| **Golden Hour** | golden hour raking sunlight, long shadows | 0 | 8 | p | p | p | matahari rendah 10-20 derajat |
| **Blue Hour** | blue hour twilight, warm practical lights | 0 | 7 | p | p | p | langit biru + lampu hangat |
| **Chiaroscuro** | chiaroscuro dramatic light and shadow | 0 | 6 | p | p | p | kontras gelap terang dramatis |
| **Rembrandt Lighting** | rembrandt triangle light on face | 0 | 6 | p | p | p | segitiga cahaya di pipi teduh |
| **Practical Lights** | motivated practical lights visible in frame | 0 | 7 | p | p | p | sumber cahaya terlihat, masuk akal |
| **Negative Space** | negative space, subject breathing room | 0 | 5 | p | p | p | ruang kosong untuk teks/judul |

## noise (8)

| Istilah | Token prompt | Cost | Impact | Potato | Balanced | Cinematic | Implementasi QEngine |
|---|---|---:|---:|---|---|---|---|
| **fBm Fractal Noise** | fractal brownian motion layered detail | 0 | 7 | b | b | b | oktaf 3 potato, 4 cinematic |
| **Ridged Noise** | ridged noise sharp mountain crests | 0 | 6 | b | b | b | (1-|n|)^2 punggungan tajam |
| **Turbulence / Billow** | turbulence billowing smoke and cloud forms | 0 | 5 | b | b | b | |noise| lipatan lembah |
| **Worley / Voronoi Cellular** | worley cellular cracks, stones, scales | 0 | 6 | b | b | b | F2-F1 untuk retakan |
| **Domain Warping** | domain warped organic flowing forms | 0 | 7 | b | b | b | fbm(p+fbm(p)) bentuk organik |
| **Curl Noise Flow** | curl noise divergence-free flow fields | 2 | 5 | f | r | r | aliran tanpa sumber/tenggelam |
| **Gabor Noise** | gabor directional grain, brushed and woven patterns | 0 | 4 | b | b | b | grain searah |
| **Erosion Noise** | eroded gullies carved into slopes | 0 | 5 | b | b | b | alur erosi mengikuti kemiringan |

## Aturan konflik (pilih satu)

- acesToneMapping vs agxToneMapping
- shallowDOF vs deepFocus
- anamorphic vs focalLength
- orenNayar vs burleyDiffuse
- fxaa vs smaa vs taa vs msaa

## Preset adegan

- **desertRace**: golden hour desert canyon buggy race, dust in raking sunlight (tags: desert, vehicle, outdoor, sunset)
- **duniakuOpenWorld**: lush Indonesian open world, village paths, rice fields, morning mist (tags: openworld, jungle, village, foliage, outdoor)
- **villageMarket**: Indonesian traditional market morning, warm practical light, busy depth layers (tags: village, street, character, building)
- **horrorGhost**: beautiful ghost encounter, chiaroscuro, cold moonlight rim, dust motes (tags: horror, night, interior, character)
- **cuteKitten**: cute kitten close-up, soft window light, creamy background (tags: character, closeup, portrait)
- **portraitID**: Indonesian model portrait, rembrandt light, natural skin texture (tags: portrait, character, closeup)
- **underwater**: underwater light shafts, caustics on sand, floating particles (tags: underwater, water)
- **neonNightCity**: rainy neon street night, wet asphalt reflections, halation (tags: night, street, neon, wet, vehicle)
- **cozyInterior**: cozy wooden interior, warm practical lamps, dust in light shafts (tags: interior, night, character)
- **rainJungle**: tropical rain jungle, wet leaves, mist between trees (tags: rain, jungle, foliage, water)

## Implementation reconciliation — 2026-12-28

- Prompt selection now uses bounded 0/1 knapsack rather than ratio-greedy selection. Utility is relevance × impact normalized by declared term cost; exact token lengths and separators are counted against the character budget. Mutually exclusive groups are resolved before optimization and final ordering is deterministic.
- The online creative-variation planner remains the canonical online orchestration owner. Local diffusion now consumes the same lexicon preset/tag resolver and selected positive prompt terms after user brief, role constraints, constructive drawing and camera guidance.
- The offline game plan now stores preset ID, tier, selected prompt tokens, negative constraints and independent runtime term IDs/cost/budget. This is a portable generation contract; the current Canvas prototype does not implement every runtime effect.
- The existing CPU PBR baker now samples periodic multi-octave noise and wraps derivative lookups so opposite edges match for albedo, normal, ORM, curvature, weathering and height maps. The new test suite covers seven material families.
- The existing Godot StandardMaterial3D text builder retains ORM mapping (R=AO, G=roughness, B=metallic) and avoids Forward+-only features. Its generated .tres output has not yet been validated by a real Godot import/round-trip in this increment.
- Still pending: PNG encoding, asset-store/project-bundle wiring, Godot import/material round-trip, perceptual output evaluation and physical low-end Android resource profiling.

## Local multimodal conditioning and seam regression — 2026-12-28

- Local image, turnaround and video prompt paths now use the shared lexicon preset/tag resolver for positive terms. Tag-specific negative constraints are merged after user-authored negative clauses, which retain priority within the existing bounded prompt lengths.
- Local video infers a character versus scene role and adds the corresponding lexicon direction. This is prompt conditioning only; temporal consistency and model fidelity require a live local model and perceptual evaluation.
- CI caught and drove a repair to the weathering mask: all map noise, including weathering variation, now uses periodic sampling. Exact opposing-edge tests remain strict.
- Exact code head `da182eb06ef14a7b4d243e16221ef45c61321fc7` passed the deterministic planning-adapter step and five workflow families; Chromium E2E was cancelled before job initialization and remains unverified.

## Asset Studio and Godot material integration — 2026-12-28

- The Visual Lexicon preset now feeds the Asset Studio CPU PBR bake path. Six maps are generated from one seed, encoded sequentially, and persisted using the existing project-scoped content-addressed asset store.
- Albedo can use WebP when requested; normal, ORM, curvature, weathering and height remain lossless PNG. Encoded output is bounded by the existing project byte budget.
- The existing exportTargets module now packages the six stored maps with a StandardMaterial3D .tres, JSON manifest and import README. The .tres uses canonical res:// asset paths and explicit ORM channel assignments. Before ZIP generation, the asset IDs, paths, formats, sizes and SHA-256 values are validated.
- Asset Studio exposes the Godot package download after successful persistence. This creates a portable material package; it does not automatically assign the material to a scene or claim a completed Godot editor round-trip.
- Current CI on code head 74fcda5b7b8c760bb6fc6d512c109f620d525a68: Validate, Agent API, MCP Bridge, Secret Scanning and Build/Deploy passed; the GitHub Pages smoke sub-job was skipped by policy. Latest E2E was cancelled before job initialization and remains a gate.


## Quality profile, semantic matching and integration

- Shared tier mapping: `low-entry-android → potato`, `mid-mobile → balanced`, `desktop-ultra → cinematic`. Unknown profile values use the conservative potato fallback. Explicit per-request Visual Lexicon overrides remain authoritative where the contract exposes them.
- Online creative variation, offline generation and local diffusion tag matching use the canonical token-boundary matcher; explicit negation overrides earlier positive mentions and rejects contradicted preset defaults. English/Indonesian aliases are supported only where defined by the canonical lexicon module.
- Prompt conditioning and runtime activation are independent outputs. The 147 promptable terms and 23 runtime-only terms remain partitioned; fake/baked/real/prompt-only labels are not interchangeable.
- Online, offline, local image/video diffusion, turnaround and PBR baking should consume the same effective tier from the existing QEngine quality profile. Low-RAM runtime guards may lower the effective tier; they must never raise it above the user's selected profile.
- Plans may expose a bounded receipt containing lexicon version, tier, selected implementation-mode buckets, prompt character count and runtime cost/budget. Do not store raw prompts, generated source, credentials or provider payloads in this receipt.


## Role-aware selection

The canonical `VISUAL_ROLE_TAGS` map associates existing terms with supported asset roles (character, prop, HUD, parallax, texture, sprite/spritesheet/atlas, tile, VFX, mesh, shader, video and web). Role tags are relevance hints, not additional terms. A sprite or spritesheet is a file/representation role and does not imply humanoid anatomy; character-specific tags are added only when the subject is explicitly a character. Negative prompt clauses remove contradicted role/preset defaults before selection.
