# Mungil Engine 2.0 — Universal Game DNA profile examples

These are valid profile combinations for the QEngine-owned v1 contract. They are descriptive
contract fixtures, not claims that the corresponding renderer, physics, AI, assets or gameplay
runtime is implemented. Executable fixtures live in `server/universalGameDNA.test.ts`.

## Pure 2D
- Runtime dimension: `2D`
- Camera: `side-view` + `orthographic`
- Example composition: platformer

## 2.5D
- Runtime dimension: `2.5D`
- Camera: `side-view` + `perspective`
- Example composition: adventure
- This declaration describes a 2D interaction plane with depth-aware presentation; it does not
  imply that the current browser generator executes a 2.5D engine.

## Pure 3D
- Runtime dimension: `3D`
- Camera: `third-person` + `perspective`
- Example composition: action RPG
- A 3D contract remains descriptive until an explicitly supported 3D web runtime and artifact
  acceptance tests are available.

## Hybrid genre / mixed presentation
- Runtime dimension: `mixed`
- Camera: `hybrid` + `hybrid` projection
- Example genre weights: action RPG 0.6 + puzzle 0.4
- Genre weights are compositional metadata, not a guarantee that mechanics have been generated.

## Deterministic serialization
Use `serializeUniversalGameDNA` after validation when a stable byte representation is needed
for snapshots, cache keys or reproducibility checks. Object keys are sorted recursively; arrays
retain authored order because list positions can be referenced by Concept Locks. A source-prompt
checksum is not a checksum of the complete DNA document.


## Cross-modal presentation event

A typed event may synchronize declared camera, music, ambience, sound-effect, voice, VFX and lighting cues:

```ts
audioVisual.events = [{
  id: 'boss-intro',
  trigger: 'boss.spawned',
  cues: [
    { channel: 'camera', action: 'focus-boss', durationMs: 450 },
    { channel: 'music', action: 'transition-to-boss-layer', durationMs: 1200 },
    { channel: 'vfx', action: 'entry-flash', intensity: 0.65, durationMs: 700 },
    { channel: 'sound-effect', action: 'boss-arrival' },
  ],
}];
```

The DNA validator bounds event/cue counts, ids, actions, intensity and duration. Design coherence warns
when a cue has no corresponding authored source declaration. Prompt exports split visual and audio
cues by channel. This remains a descriptive contract: a browser/Godot runtime adapter must still
subscribe to the trigger and execute each cue before this is a playable synchronization feature.
