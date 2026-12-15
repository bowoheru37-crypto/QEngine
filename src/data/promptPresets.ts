/**
 * QEngine Advanced Prompt Preset Library
 *
 * Compact, typed catalogue for prompt-to-playable browser game generation.
 * The rich prompt is composed deterministically from concise structured data,
 * keeping preset authoring consistent and avoiding repeated boilerplate.
 *
 * Compatibility: PROMPT_PRESETS entries retain the legacy label and prompt
 * fields used by App.tsx. Export targets describe requested delivery intent;
 * they are not proof that a platform exporter is installed or operational.
 */

export type Dimension = '2D' | '2.5D' | '3D';
export type ArtStyle =
  | 'Pixel Art' | 'Retro' | 'Modern' | 'Low Poly' | 'Cel-shaded'
  | 'Realistic' | 'Cyberpunk' | 'Hand-drawn' | 'Voxel' | 'Minimalist'
  | 'Anime' | 'Cartoon' | 'Isometric' | 'Vector' | 'Paper Craft';
export type Genre =
  | 'Action' | 'RPG' | 'Platformer' | 'Strategy' | 'Tower Defense'
  | 'Puzzle' | 'Racing' | 'Survival' | 'Horror' | 'Visual Novel'
  | 'Card Game' | 'Idle' | 'Simulation' | 'Shooter' | 'Adventure'
  | 'Fighting' | 'Rhythm' | 'Metroidvania' | 'Roguelike'
  | 'City Builder' | 'Sports' | 'Stealth' | 'Educational' | 'Arcade';
export type Agent = 'planner' | 'coder' | 'artist' | 'audio' | 'tester' | 'optimizer';
export type ExportTarget = 'APK' | 'Web' | 'PC';
export type Renderer = 'Canvas 2D' | 'DOM 2D' | 'WebGL' | 'Hybrid';
export type Complexity = 'Low' | 'Medium' | 'High';
export type MobileTier = 'low-entry' | 'mid-range' | 'high-end' | 'desktop-first';

export interface PromptPreset {
  /** Stable kebab-case identifier; do not derive from translated labels. */
  id: string;
  label: string;
  description: string;
  /** Fully composed, ready-to-send prompt (legacy API). */
  prompt: string;
  genre: Genre;
  dimension: Dimension;
  artStyle: ArtStyle;
  agents: Agent[];
  tags: string[];
  complexity: Complexity;
  /** Requested targets only; verify actual exporters before claiming support. */
  exportTargets: ExportTarget[];
  subgenre: string;
  camera: string;
  playerModes: string[];
  coreLoop: string[];
  mechanics: string[];
  systems: string[];
  controls: string[];
  renderer: Renderer;
  mobileTier: MobileTier;
  performanceNotes: string[];
  qualityGates: string[];
  implementationNotes: string[];
}

type PresetDefinition = Omit<PromptPreset, 'prompt'>;

const COMMON_PERFORMANCE = [
  'Mobile-first responsive layout; support portrait and landscape only where the game design benefits.',
  'Target stable 30 FPS on low-entry Android; treat 60 FPS as an optional capability, never a correctness requirement.',
  'Cap device-pixel-ratio to a measured budget (default maximum 1.5); avoid unnecessary full-screen redraws.',
  'Pool frequently created objects, bound particles/entities, reuse typed arrays where profiling justifies them.',
  'Pause simulation when hidden or suspended; use delta-time with a clamped step and avoid unbounded catch-up.',
  'Load non-critical assets lazily; prefer procedural/vector assets and compressed, appropriately sized media.',
  'Provide reduced-motion and low-effects modes; avoid expensive blur, large shadows and continuous layout animation.',
];

const COMMON_QUALITY = [
  'The first playable interaction is reachable without account creation or a network request.',
  'All primary actions work with touch; keyboard and pointer support are added where appropriate.',
  'No dead-end menu, soft-lock, impossible objective, unbounded spawn loop or unrecoverable pause state.',
  'Validate state transitions, score/economy bounds, restart behavior and persistence failure paths.',
  'Show readable instructions, clear feedback, contrast-safe HUD and pause/mute controls where relevant.',
  'Test at 360×640 and 360×800 CSS pixels, plus a desktop viewport; verify safe areas and touch target sizes.',
  'Measure bundle and runtime cost; do not claim performance or platform export success without test evidence.',
];

const preset = (
  definition: PresetDefinition,
): PresetDefinition => ({
  ...definition,
  agents: [...definition.agents],
  tags: [...definition.tags],
  exportTargets: [...definition.exportTargets],
  playerModes: [...definition.playerModes],
  coreLoop: [...definition.coreLoop],
  mechanics: [...definition.mechanics],
  systems: [...definition.systems],
  controls: [...definition.controls],
  performanceNotes: [...definition.performanceNotes],
  qualityGates: [...definition.qualityGates],
  implementationNotes: [...definition.implementationNotes],
});

const DEFINITIONS: PresetDefinition[] = [
  preset({
    id: 'space-boss-shooter', label: 'Space Boss Shooter',
    description: 'Arcade shooter top-down dengan pola musuh, power-up dan boss multi-fase.',
    genre: 'Shooter', subgenre: 'Bullet-hell-lite / boss rush', dimension: '2D',
    artStyle: 'Retro', complexity: 'Medium', renderer: 'Canvas 2D', mobileTier: 'low-entry',
    camera: 'Top-down fixed arena with subtle parallax',
    playerModes: ['Single-player', 'Score attack'],
    coreLoop: ['Move and aim', 'Defeat enemy waves', 'Collect power-ups', 'Learn boss patterns', 'Beat high score'],
    mechanics: ['Three readable enemy archetypes with distinct telegraphs', 'Triple-shot, shield and temporary speed boost', 'Boss encounter at a configurable score/time threshold with at least two phases', 'Damage invulnerability window and clear hit feedback'],
    systems: ['Wave director with bounded spawn budget', 'Weapon cooldown and projectile pooling', 'Score, health, power-up timers and local best score'],
    controls: ['Virtual twin-stick or drag-to-move plus fire button', 'Keyboard arrows/WASD and Space on desktop', 'Large touch controls with pointer capture and cancel handling'],
    tags: ['arcade', 'space', 'boss-fight', 'projectile-pooling', 'touch'],
    agents: ['planner', 'coder', 'artist', 'audio', 'tester', 'optimizer'],
    exportTargets: ['Web', 'APK'],
    performanceNotes: ['Cap active projectiles and particles; recycle on despawn.', 'Use sprite batching or a single Canvas draw pass for repeated objects.'],
    qualityGates: ['Boss phase changes are deterministic and telegraphed.', 'Touch movement remains responsive while firing.'],
    implementationNotes: ['Start with a complete playable single arena before adding more enemy variants.', 'Use seeded wave patterns for reproducible tests.'],
  }),
  preset({
    id: 'cyber-dash-platformer', label: 'Cyber Dash Platformer',
    description: 'Precision platformer dengan double-jump, dash, wall-slide dan rintangan ritmis.',
    genre: 'Platformer', subgenre: 'Precision / speed-run', dimension: '2D',
    artStyle: 'Cyberpunk', complexity: 'Medium', renderer: 'Canvas 2D', mobileTier: 'low-entry',
    camera: 'Side view with bounded camera follow',
    playerModes: ['Single-player', 'Time trial'],
    coreLoop: ['Read obstacle pattern', 'Jump or dash', 'Collect energy', 'Reach checkpoint', 'Improve completion time'],
    mechanics: ['Coyote time and jump buffering', 'Double jump with explicit remaining-jump state', 'Dash with cooldown and collision-safe termination', 'Wall slide and checkpoint respawn', 'Moving hazards with previewable timing'],
    systems: ['Player finite-state machine', 'Level segment and checkpoint data', 'Timer, collectibles and best-time record'],
    controls: ['Touch jump and dash buttons with safe spacing', 'Optional swipe gesture; never make gesture the only input', 'Keyboard Space/Up and Shift'],
    tags: ['runner', 'precision', 'dash', 'neon', 'platformer'],
    agents: ['planner', 'coder', 'artist', 'tester', 'optimizer'],
    exportTargets: ['Web', 'APK', 'PC'],
    performanceNotes: ['Use fixed-size collision data and reuse particles.', 'Avoid physics engine dependency for simple deterministic platform motion.'],
    qualityGates: ['No input is lost at high frame-time variance.', 'Every generated obstacle sequence has a reachable route.'],
    implementationNotes: ['Separate collision resolution from visual animation.', 'Validate level geometry before making it playable.'],
  }),
  preset({
    id: 'hex-grid-tower-defense', label: 'Hex Grid Tower Defense',
    description: 'Tower defense grid heksagonal dengan jalur musuh, upgrade dan ekonomi.',
    genre: 'Tower Defense', subgenre: 'Hex-grid lane defense', dimension: '2D',
    artStyle: 'Modern', complexity: 'High', renderer: 'Canvas 2D', mobileTier: 'mid-range',
    camera: 'Fixed isometric-leaning top-down board',
    playerModes: ['Single-player', 'Endless challenge'],
    coreLoop: ['Inspect route', 'Place tower', 'Defeat wave', 'Earn currency', 'Upgrade and adapt'],
    mechanics: ['Laser single-target, frost slow and splash area towers', 'Range, cooldown, damage and upgrade tiers', 'Path validation before tower placement', 'Enemy resistances and wave composition'],
    systems: ['Axial hex coordinate model', 'A* pathfinding with cached route invalidation', 'Wave scheduler, economy and deterministic combat tick'],
    controls: ['Tap hex to inspect; tap tower card then valid tile to place', 'Drag/pinch board only if it does not conflict with placement', 'Keyboard shortcuts for desktop'],
    tags: ['strategy', 'hex-grid', 'pathfinding', 'tower-upgrade', 'economy'],
    agents: ['planner', 'coder', 'artist', 'optimizer', 'tester'],
    exportTargets: ['Web', 'PC'],
    performanceNotes: ['Recompute path only after valid topology changes.', 'Use spatial buckets for range queries when entity count requires it.'],
    qualityGates: ['Placement cannot block every route to the goal.', 'Currency never becomes negative; upgrades have explicit costs.'],
    implementationNotes: ['Keep grid, pathfinding, combat and rendering independent.', 'Add wave replay seeds for regression tests.'],
  }),
  preset({
    id: 'endless-dungeon-survivor', label: 'Endless Dungeon Survivor',
    description: 'Arena survival auto-shooter dengan XP, pilihan upgrade dan eskalasi gelombang.',
    genre: 'Survival', subgenre: 'Arena roguelite / auto-shooter', dimension: '2D',
    artStyle: 'Pixel Art', complexity: 'High', renderer: 'Canvas 2D', mobileTier: 'low-entry',
    camera: 'Top-down camera centered on player',
    playerModes: ['Single-player', 'Endless score'],
    coreLoop: ['Evade enemies', 'Collect XP', 'Choose one of three upgrades', 'Survive stronger waves', 'Set a new record'],
    mechanics: ['Automatic nearest-target weapons', 'Three-card upgrade selection with weighted but bounded randomness', 'Enemy telegraphs and contact damage cooldown', 'XP magnet radius and level progression'],
    systems: ['Spawn director with hard active-enemy cap', 'Object pools for enemies, projectiles and XP drops', 'Upgrade registry with stacking rules and caps'],
    controls: ['Virtual joystick with dead zone and pointer capture', 'Optional auto-aim and no mandatory fire button', 'Keyboard WASD/arrows'],
    tags: ['roguelite', 'auto-shooter', 'survival', 'mobile', 'progression'],
    agents: ['planner', 'coder', 'artist', 'optimizer', 'tester'],
    exportTargets: ['Web', 'APK'],
    performanceNotes: ['Use a hard entity budget and adaptive spawn rate.', 'Batch sprites; avoid per-enemy DOM nodes and per-frame allocations.'],
    qualityGates: ['Level-up pauses or safely slows the simulation.', 'Upgrade combinations cannot create NaN stats or runaway multipliers.'],
    implementationNotes: ['Use deterministic seeded RNG in tests.', 'Keep meta-progression optional and local-first.'],
  }),
  preset({
    id: 'isometric-cyber-rpg', label: 'Isometric Cyber RPG',
    description: 'RPG isometrik dengan quest, dialog bercabang, inventori dan combat giliran.',
    genre: 'RPG', subgenre: 'Isometric narrative / tactical turn-based', dimension: '2.5D',
    artStyle: 'Cyberpunk', complexity: 'High', renderer: 'Hybrid', mobileTier: 'mid-range',
    camera: 'Fixed isometric projection with room-based transitions',
    playerModes: ['Single-player', 'Story mode'],
    coreLoop: ['Explore district', 'Talk and investigate', 'Resolve encounter', 'Complete quest', 'Unlock story branch'],
    mechanics: ['Branching dialogue with explicit choice conditions', 'Grid-based turn combat with elemental interactions', 'Quest objectives and inventory capacity', 'Readable enemy intent and turn order'],
    systems: ['Quest state graph', 'Dialogue node graph with cycle-safe navigation', 'Inventory/equipment data model and save version'],
    controls: ['Tap destination and interact buttons on mobile', 'Keyboard movement and confirm/cancel on desktop', 'Large dialogue choice controls'],
    tags: ['isometric', 'turn-based', 'quest', 'dialogue', 'cyberpunk'],
    agents: ['planner', 'coder', 'artist', 'audio', 'tester'],
    exportTargets: ['Web', 'PC'],
    performanceNotes: ['Use room streaming only when required; unload inactive scene assets.', 'Prefer baked/static lighting and limited animated actors.'],
    qualityGates: ['Every quest has a reachable completion path.', 'Dialogue choices remain valid after save/load.'],
    implementationNotes: ['Begin with one district and one complete quest slice.', 'Keep story content data-driven and localization-ready.'],
  }),
  preset({
    id: 'lowpoly-farming-sim', label: 'Low Poly Farming Simulator',
    description: 'Simulasi pertanian santai dengan tanaman, ekonomi, NPC dan siklus hari.',
    genre: 'Simulation', subgenre: 'Cozy farming / life sim', dimension: '3D',
    artStyle: 'Low Poly', complexity: 'High', renderer: 'WebGL', mobileTier: 'mid-range',
    camera: 'Isometric or fixed third-person camera; avoid expensive free camera by default',
    playerModes: ['Single-player', 'Relaxed sandbox'],
    coreLoop: ['Prepare soil', 'Plant and water', 'Wait and tend', 'Harvest', 'Sell and expand'],
    mechanics: ['Crop growth stages driven by game time', 'Watering and tool energy costs', 'Market prices with bounded variation', 'NPC schedules and interaction prompts'],
    systems: ['Tile/plot state model', 'Day-night clock with pause and sleep skip', 'Inventory, shop and save migration'],
    controls: ['Tap-to-move and contextual action on mobile', 'Keyboard movement and pointer interaction on desktop', 'Accessible inventory buttons'],
    tags: ['farming', 'cozy', 'economy', 'npc', 'day-night'],
    agents: ['planner', 'coder', 'artist', 'optimizer', 'tester'],
    exportTargets: ['Web', 'PC', 'APK'],
    performanceNotes: ['Use low-poly meshes, instancing where supported and baked lighting.', 'Limit visible NPCs and shadow-casting lights on mobile.'],
    qualityGates: ['Crop growth is deterministic from saved timestamps.', 'Offline elapsed-time calculations are clamped and abuse-resistant.'],
    implementationNotes: ['Prototype one small farm plot before expanding the world.', 'Treat full 3D WebGL as capability-gated with a 2D fallback.'],
  }),
  preset({
    id: 'handdrawn-horror', label: 'Hand-Drawn Psychological Horror',
    description: 'Horor eksplorasi side-scrolling dengan teka-teki, atmosfer dan ending bercabang.',
    genre: 'Horror', subgenre: 'Atmospheric exploration / puzzle horror', dimension: '2D',
    artStyle: 'Hand-drawn', complexity: 'Medium', renderer: 'Canvas 2D', mobileTier: 'low-entry',
    camera: 'Side-scrolling with constrained room transitions',
    playerModes: ['Single-player', 'Narrative'],
    coreLoop: ['Explore safely', 'Find clues', 'Solve environmental puzzle', 'Evade threat', 'Reach an ending'],
    mechanics: ['Limited flashlight battery with clear recharge rules', 'Environmental clue combinations', 'Threat proximity cues and fair escape windows', 'Multiple endings based on recorded choices'],
    systems: ['Room/door graph', 'Clue inventory and puzzle state', 'Audio cue scheduler and checkpoint save'],
    controls: ['Touch directional pad and contextual interact button', 'Keyboard arrows/WASD and E', 'Optional reduced-flash and reduced-motion settings'],
    tags: ['horror', 'puzzle', 'atmospheric', 'narrative', 'hand-drawn'],
    agents: ['planner', 'coder', 'artist', 'audio', 'tester'],
    exportTargets: ['Web', 'PC'],
    performanceNotes: ['Use layered static backgrounds and sparse particles.', 'Audio must fail gracefully when browser autoplay is blocked.'],
    qualityGates: ['No unavoidable jumpscare or input lock without recovery.', 'All puzzle clues have a discoverable hint path.'],
    implementationNotes: ['Use suspense through pacing and sound rather than expensive post-processing.', 'Provide content warnings and audio controls.'],
  }),
  preset({
    id: 'celshaded-action-adventure', label: 'Cel-Shaded Action Adventure',
    description: 'Petualangan aksi 3D dengan combat combo, lock-on dan AI musuh.',
    genre: 'Action', subgenre: 'Character action / adventure', dimension: '3D',
    artStyle: 'Cel-shaded', complexity: 'High', renderer: 'WebGL', mobileTier: 'desktop-first',
    camera: 'Third-person follow camera with collision-aware framing',
    playerModes: ['Single-player', 'Challenge arena'],
    coreLoop: ['Explore', 'Engage enemy', 'Chain combo', 'Collect reward', 'Unlock ability'],
    mechanics: ['Light/heavy attack chain with cancel windows', 'Dodge roll and dash with stamina/cooldown', 'Target lock and target switching', 'Patrol, alert and chase enemy states'],
    systems: ['Character state machine', 'Hitbox/hurtbox combat events', 'Camera obstruction handling and enemy perception'],
    controls: ['Mobile action buttons only when touch layout remains usable', 'Keyboard/mouse and gamepad mapping', 'Remappable actions and sensitivity settings'],
    tags: ['anime', 'combat', '3d-movement', 'lock-on', 'action-adventure'],
    agents: ['planner', 'coder', 'artist', 'tester', 'optimizer'],
    exportTargets: ['PC', 'Web'],
    performanceNotes: ['Use low-poly assets, limited dynamic lights and scalable effects.', 'Do not require high-end GPU features; provide renderer fallback.'],
    qualityGates: ['Combat state cannot become stuck after interruption.', 'Camera never hides the player or critical telegraphs.'],
    implementationNotes: ['Deliver a small vertical slice; disclose unsupported 3D/export features.', 'Do not simulate advanced physics with decorative animation alone.'],
  }),
  preset({
    id: 'minimalist-puzzle-logic', label: 'Minimalist Puzzle Logic',
    description: 'Puzzle berbasis aturan dengan 50 level bertahap, undo, hint dan validasi solusi.',
    genre: 'Puzzle', subgenre: 'Grid logic / Sokoban-inspired', dimension: '2D',
    artStyle: 'Minimalist', complexity: 'Low', renderer: 'Canvas 2D', mobileTier: 'low-entry',
    camera: 'Fixed board with responsive fit-to-screen scaling',
    playerModes: ['Single-player', 'Level challenge'],
    coreLoop: ['Inspect board', 'Plan move', 'Change state', 'Undo or request hint', 'Solve level'],
    mechanics: ['Push/slide blocks, switches and doors', 'Undo/redo command history', 'Hints reveal one logical next step', 'Move counter and optional par score'],
    systems: ['Declarative level schema', 'Pure transition function', 'Solvability fixtures and progress persistence'],
    controls: ['Tap/select then directional controls', 'Swipe as optional shortcut', 'Keyboard arrows and Z/Y undo/redo'],
    tags: ['brain-teaser', 'minimalist', 'level-based', 'undo', 'casual'],
    agents: ['planner', 'coder', 'artist', 'optimizer', 'tester'],
    exportTargets: ['Web', 'APK'],
    performanceNotes: ['Render only changed cells where practical.', 'Keep level data compact and avoid large image dependencies.'],
    qualityGates: ['Undo restores the exact prior state.', 'Every shipped level has a known solution and no accidental soft-lock.'],
    implementationNotes: ['Use a versioned JSON level format and validate it before play.', 'Keep hint logic deterministic and explainable.'],
  }),
  preset({
    id: 'voxel-sandbox-survival', label: 'Voxel Sandbox Survival',
    description: 'Survival crafting voxel dengan biome, mining, crafting dan dunia berbasis chunk.',
    genre: 'Survival', subgenre: 'Voxel sandbox / crafting', dimension: '3D',
    artStyle: 'Voxel', complexity: 'High', renderer: 'WebGL', mobileTier: 'desktop-first',
    camera: 'First-person or isometric; select one for the prototype',
    playerModes: ['Single-player', 'Creative test mode'],
    coreLoop: ['Explore biome', 'Gather resources', 'Craft tools', 'Build shelter', 'Survive night'],
    mechanics: ['Chunked terrain and deterministic world seed', 'Mining/placement with reach and collision checks', 'Recipe-based crafting', 'Hunger and bounded enemy threat'],
    systems: ['Chunk lifecycle and mesh generation', 'Inventory/recipe registry', 'World seed, save version and biome rules'],
    controls: ['Touch look/move/action controls with sensitivity settings', 'Keyboard/mouse on desktop', 'Optional simplified tap-to-interact mode'],
    tags: ['crafting', 'procedural', 'open-world', 'voxel', 'chunking'],
    agents: ['planner', 'coder', 'artist', 'optimizer', 'tester'],
    exportTargets: ['PC', 'Web'],
    performanceNotes: ['Use chunk culling, greedy meshing and strict view-distance limits.', 'Do not generate unbounded terrain or retain invisible chunk meshes.'],
    qualityGates: ['World seed reproduces the same terrain.', 'Chunk unload/reload preserves edited blocks.'],
    implementationNotes: ['Begin with a small bounded region; infinite-world claims are out of scope until tested.', 'Treat mobile 3D as optional capability, not baseline.'],
  }),
  preset({
    id: 'visual-novel-mystery', label: 'Visual Novel Mystery',
    description: 'Visual novel detektif dengan pilihan moral, bukti dan beberapa ending.',
    genre: 'Visual Novel', subgenre: 'Detective mystery / branching narrative', dimension: '2D',
    artStyle: 'Anime', complexity: 'Medium', renderer: 'DOM 2D', mobileTier: 'low-entry',
    camera: 'Static illustrated backgrounds with character layers',
    playerModes: ['Single-player', 'Story replay'],
    coreLoop: ['Read scene', 'Choose dialogue', 'Collect evidence', 'Connect clues', 'Unlock ending'],
    mechanics: ['Branching dialogue and conditional choices', 'Evidence notebook with source and timeline', 'Deduction board validates clue combinations', 'Chapter checkpoints and ending flags'],
    systems: ['Dialogue graph with schema validation', 'Story flag store and save slots', 'Text speed, history and skip controls'],
    controls: ['Large tap targets for dialogue choices', 'Keyboard Enter/Space and arrow navigation', 'Accessible text scaling and reduced motion'],
    tags: ['story', 'choices', 'detective', 'interactive', 'visual-novel'],
    agents: ['planner', 'coder', 'artist', 'audio', 'tester'],
    exportTargets: ['Web', 'APK', 'PC'],
    performanceNotes: ['Lazy-load chapter backgrounds and compress images.', 'Prefer CSS transitions over continuous canvas animation.'],
    qualityGates: ['No dead-end dialogue node unless explicitly an ending.', 'Save/load restores story flags and evidence consistently.'],
    implementationNotes: ['Keep narrative content separate from renderer and UI.', 'Do not imitate copyrighted characters or story text.'],
  }),
  preset({
    id: 'card-battler-roguelike', label: 'Card Battler Roguelike',
    description: 'Deck-builder turn-based dengan energi, relic, status effect dan encounter bercabang.',
    genre: 'Card Game', subgenre: 'Deck-building roguelike', dimension: '2D',
    artStyle: 'Modern', complexity: 'High', renderer: 'DOM 2D', mobileTier: 'low-entry',
    camera: 'Fixed combat table with readable card zones',
    playerModes: ['Single-player', 'Run challenge'],
    coreLoop: ['Draw hand', 'Spend energy', 'Resolve enemy intent', 'Choose reward', 'Build deck'],
    mechanics: ['Attack, block, skill and status cards', 'Energy and draw limits', 'Relics with explicit trigger timing', 'Reward choice and deck removal'],
    systems: ['Effect queue with bounded resolution depth', 'Card/relic data registry', 'Seeded encounter and run-state serialization'],
    controls: ['Tap card then target; drag is optional', 'Large hand cards and scrollable mobile layout', 'Keyboard focus and confirm support'],
    tags: ['deck-building', 'turn-based', 'roguelike', 'strategy', 'cards'],
    agents: ['planner', 'coder', 'artist', 'tester', 'optimizer'],
    exportTargets: ['Web', 'PC'],
    performanceNotes: ['Use DOM for accessible card UI; animate only active cards.', 'Avoid unbounded effect recursion and excessive particle layers.'],
    qualityGates: ['Effect queue has a hard step budget and cycle protection.', 'Card interactions are deterministic and fully testable.'],
    implementationNotes: ['Represent card effects as validated data, not eval or arbitrary scripts.', 'Define stacking and trigger order before adding content volume.'],
  }),
  preset({
    id: 'retro-arcade-fighting', label: 'Retro Arcade Fighting',
    description: 'Fighting 1v1 dengan moveset, hitbox, round, timer dan special move.',
    genre: 'Fighting', subgenre: '2D arcade duel', dimension: '2D',
    artStyle: 'Pixel Art', complexity: 'High', renderer: 'Canvas 2D', mobileTier: 'mid-range',
    camera: 'Fixed side-on arena',
    playerModes: ['Local versus', 'Single-player versus AI'],
    coreLoop: ['Read opponent', 'Defend or punish', 'Execute combo', 'Win round', 'Adapt strategy'],
    mechanics: ['Light/heavy attacks and bounded combo windows', 'Guard, hit stun, knockback and recovery', 'Special moves via simplified input buffer', 'Round timer, health and best-of set'],
    systems: ['Frame-step combat state', 'Hitbox/hurtbox data per move', 'Basic opponent state machine and training dummy'],
    controls: ['Mobile directional pad plus contextual attack buttons', 'Keyboard mapping with configurable keys', 'Input buffer and simultaneous button handling'],
    tags: ['1v1', 'combo', 'retro', 'hitbox', 'competitive'],
    agents: ['planner', 'coder', 'artist', 'audio', 'tester'],
    exportTargets: ['Web', 'APK', 'PC'],
    performanceNotes: ['Use sprite atlases and animation frame reuse.', 'Keep collision checks local to the two active fighters.'],
    qualityGates: ['No infinite stun/combo loop.', 'Round reset clears transient state and input buffers.'],
    implementationNotes: ['Do not claim rollback netcode or online multiplayer unless implemented and tested.', 'Expose frame data for debugging.'],
  }),
  preset({
    id: 'rhythm-platformer', label: 'Rhythm Platformer',
    description: 'Platformer yang mengikat gerakan, hazard dan visual dengan tempo musik.',
    genre: 'Rhythm', subgenre: 'Beat-synced platform action', dimension: '2D',
    artStyle: 'Cyberpunk', complexity: 'High', renderer: 'Canvas 2D', mobileTier: 'mid-range',
    camera: 'Side view with beat-synced scene transitions',
    playerModes: ['Single-player', 'Beat accuracy challenge'],
    coreLoop: ['Listen to beat', 'Read cue', 'Jump/dash on time', 'Build combo', 'Complete track'],
    mechanics: ['Beat grid and timing windows', 'Manual or assisted jump/dash', 'Combo, accuracy grade and checkpoints', 'Visual beat cues for muted play'],
    systems: ['AudioContext clock as timing authority', 'Chart data with BPM/offset validation', 'Latency calibration and pause/resume resync'],
    controls: ['Touch buttons with adjustable timing offset', 'Keyboard/gamepad actions', 'Accessibility mode with stronger visual cues'],
    tags: ['music', 'timing', 'sync', 'platformer', 'rhythm'],
    agents: ['planner', 'coder', 'artist', 'audio', 'optimizer', 'tester'],
    exportTargets: ['Web', 'PC'],
    performanceNotes: ['Schedule against audio clock, not setInterval.', 'Preload short audio segments and avoid expensive waveform effects.'],
    qualityGates: ['Pause/resume does not drift the beat timeline.', 'Gameplay remains understandable without audio.'],
    implementationNotes: ['Use original or properly licensed audio only.', 'Measure input/audio latency on target browsers.'],
  }),
  preset({
    id: 'coastal-rally-racer', label: 'Coastal Rally Racer',
    description: 'Racing arcade dengan drift, checkpoint, ghost lap dan lintasan modular.',
    genre: 'Racing', subgenre: 'Arcade time-trial racing', dimension: '2D',
    artStyle: 'Retro', complexity: 'Medium', renderer: 'Canvas 2D', mobileTier: 'low-entry',
    camera: 'Top-down follow camera',
    playerModes: ['Time trial', 'Ghost challenge'],
    coreLoop: ['Accelerate', 'Steer and drift', 'Hit checkpoints', 'Complete lap', 'Beat ghost time'],
    mechanics: ['Acceleration, braking and steering response', 'Drift grip model with bounded speed boost', 'Checkpoint order and lap validation', 'Surface friction variation'],
    systems: ['Track segment data', 'Lap timer and local ghost recording', 'Collision and off-track recovery'],
    controls: ['Touch steering zones and throttle/brake buttons', 'Tilt input optional with calibration', 'Keyboard arrows/WASD'],
    tags: ['racing', 'drift', 'time-trial', 'ghost', 'arcade'],
    agents: ['planner', 'coder', 'artist', 'audio', 'optimizer', 'tester'],
    exportTargets: ['Web', 'APK', 'PC'],
    performanceNotes: ['Use track segment culling and bounded skid particles.', 'Keep ghost samples at a fixed low-frequency interval.'],
    qualityGates: ['Checkpoint order prevents lap skipping.', 'Vehicle remains recoverable after off-track collision.'],
    implementationNotes: ['Use deterministic handling parameters and expose tuning constants.', 'Do not claim realistic vehicle simulation.'],
  }),
  preset({
    id: 'metroidvania-echo-caverns', label: 'Echo Caverns Metroidvania',
    description: 'Eksplorasi platformer dengan ability unlock, peta area dan backtracking.',
    genre: 'Metroidvania', subgenre: 'Exploration platform adventure', dimension: '2D',
    artStyle: 'Pixel Art', complexity: 'High', renderer: 'Canvas 2D', mobileTier: 'mid-range',
    camera: 'Side-scrolling room graph',
    playerModes: ['Single-player', 'Exploration'],
    coreLoop: ['Explore room', 'Find ability', 'Unlock route', 'Defeat guardian', 'Return to hidden area'],
    mechanics: ['Ability-gated traversal', 'Map discovery and room markers', 'Checkpoint and shortcut unlocks', 'Boss patterns with safe windows'],
    systems: ['Room graph and door requirements', 'Ability inventory and world flags', 'Save migration and map reveal state'],
    controls: ['Touch move/jump/attack/ability controls', 'Keyboard/gamepad mapping', 'Configurable button layout'],
    tags: ['metroidvania', 'exploration', 'abilities', 'platformer', 'boss'],
    agents: ['planner', 'coder', 'artist', 'audio', 'tester', 'optimizer'],
    exportTargets: ['Web', 'PC'],
    performanceNotes: ['Load room assets on transition and release old references.', 'Reuse tile layers and animation atlases.'],
    qualityGates: ['Every locked route has an obtainable unlock.', 'No key item can become permanently missable by accident.'],
    implementationNotes: ['Validate world graph reachability from start to ending.', 'Build one interconnected region before scaling content.'],
  }),
  preset({
    id: 'tactical-roguelike-grid', label: 'Tactical Roguelike Grid',
    description: 'Roguelike taktis berbasis grid dengan turn, cover dan skill cooldown.',
    genre: 'Roguelike', subgenre: 'Turn-based tactical dungeon', dimension: '2D',
    artStyle: 'Pixel Art', complexity: 'High', renderer: 'Canvas 2D', mobileTier: 'low-entry',
    camera: 'Top-down grid with room transitions',
    playerModes: ['Single-player', 'Seeded runs'],
    coreLoop: ['Scout room', 'Plan turn', 'Move or act', 'Resolve enemy turn', 'Choose reward'],
    mechanics: ['Grid movement and line-of-sight', 'Cover and terrain modifiers', 'Ability cooldown and limited resources', 'Procedural room templates with solvability checks'],
    systems: ['Turn scheduler', 'Seeded generation and replay log', 'Run inventory and bounded difficulty curve'],
    controls: ['Tap tile to preview move and action', 'Keyboard arrows and hotkeys', 'Undo preview before turn commit'],
    tags: ['tactics', 'roguelike', 'grid', 'turn-based', 'procedural'],
    agents: ['planner', 'coder', 'artist', 'tester', 'optimizer'],
    exportTargets: ['Web', 'PC'],
    performanceNotes: ['Use compact grid arrays and event-driven redraw.', 'Bound room size and generation attempts.'],
    qualityGates: ['Generated rooms have reachable exits and objectives.', 'Enemy turns terminate within a bounded action budget.'],
    implementationNotes: ['Keep generation deterministic from seed.', 'Use explicit turn phases to prevent re-entrant actions.'],
  }),
  preset({
    id: 'compact-city-builder', label: 'Pocket City Builder',
    description: 'City builder ringkas dengan zoning, utilitas, warga dan anggaran.',
    genre: 'City Builder', subgenre: 'Compact management simulation', dimension: '2D',
    artStyle: 'Isometric', complexity: 'High', renderer: 'Canvas 2D', mobileTier: 'mid-range',
    camera: 'Isometric grid with bounded zoom',
    playerModes: ['Sandbox', 'Scenario challenge'],
    coreLoop: ['Zone land', 'Provide utilities', 'Attract residents', 'Balance budget', 'Unlock district'],
    mechanics: ['Residential/commercial/industrial zoning', 'Road connectivity and service coverage', 'Power/water capacity constraints', 'Demand and tax balance'],
    systems: ['Tile grid and adjacency graph', 'Tick-based economy simulation', 'Budget ledger and save snapshots'],
    controls: ['Tap tile then choose build action', 'Pinch zoom and pan with clear gesture boundaries', 'Keyboard shortcuts on desktop'],
    tags: ['city-builder', 'economy', 'zoning', 'simulation', 'isometric'],
    agents: ['planner', 'coder', 'artist', 'optimizer', 'tester'],
    exportTargets: ['Web', 'PC'],
    performanceNotes: ['Use a fixed simulation tick and update only dirty tiles.', 'Keep simulation region bounded and UI virtualized if lists grow.'],
    qualityGates: ['Budget arithmetic is deterministic and bounded.', 'Service coverage uses documented radius/path rules.'],
    implementationNotes: ['Start with a small map and three zoning types.', 'Do not simulate individual citizens unless needed for gameplay.'],
  }),
  preset({
    id: 'cozy-fishing-village', label: 'Cozy Fishing Village',
    description: 'Game santai memancing dengan koleksi ikan, cuaca dan peningkatan perahu.',
    genre: 'Adventure', subgenre: 'Cozy collection / fishing', dimension: '2D',
    artStyle: 'Hand-drawn', complexity: 'Low', renderer: 'Canvas 2D', mobileTier: 'low-entry',
    camera: 'Side-view fishing spots with lightweight scene transitions',
    playerModes: ['Single-player', 'Collection'],
    coreLoop: ['Choose fishing spot', 'Cast line', 'React to bite', 'Catch and catalogue', 'Upgrade gear'],
    mechanics: ['Timing-based bite and reel window', 'Fish rarity and habitat rules', 'Weather/time-of-day modifiers', 'Collection rewards and gear progression'],
    systems: ['Fishing encounter state machine', 'Fish catalogue and inventory', 'Local save and daily seed'],
    controls: ['Tap cast/reel with generous timing window', 'Optional hold interaction with clear feedback', 'Keyboard Space/Enter'],
    tags: ['cozy', 'fishing', 'collection', 'casual', 'simulation'],
    agents: ['planner', 'coder', 'artist', 'audio', 'tester'],
    exportTargets: ['Web', 'APK'],
    performanceNotes: ['Use small sprite sheets and limited water particles.', 'Avoid background polling; update ambience on scene/time changes.'],
    qualityGates: ['Every catch resolves to success, escape or retry.', 'Collection and gear upgrades persist across reloads.'],
    implementationNotes: ['Keep reward odds transparent and deterministic in tests.', 'Use original sound and artwork.'],
  }),
  preset({
    id: 'stealth-heist-puzzle', label: 'Stealth Heist Puzzle',
    description: 'Puzzle stealth dengan cone of vision, patroli dan jalur alternatif.',
    genre: 'Stealth', subgenre: 'Top-down infiltration puzzle', dimension: '2D',
    artStyle: 'Minimalist', complexity: 'Medium', renderer: 'Canvas 2D', mobileTier: 'low-entry',
    camera: 'Fixed top-down room grid',
    playerModes: ['Single-player', 'No-alert challenge'],
    coreLoop: ['Observe patrol', 'Plan route', 'Avoid detection', 'Collect objective', 'Escape'],
    mechanics: ['Guard vision cones and hearing radius', 'Patrol waypoint loops', 'Noise distractions and hiding spots', 'Alert escalation with fair reset rules'],
    systems: ['Grid navigation and line-of-sight', 'Guard finite-state machines', 'Objective and alarm state'],
    controls: ['Tap destination and interact', 'Optional path preview before movement', 'Keyboard WASD/arrows'],
    tags: ['stealth', 'puzzle', 'patrol', 'line-of-sight', 'heist'],
    agents: ['planner', 'coder', 'artist', 'tester', 'optimizer'],
    exportTargets: ['Web', 'PC', 'APK'],
    performanceNotes: ['Update guard perception at a bounded simulation rate.', 'Use simple polygon/segment tests before considering ray-tracing.'],
    qualityGates: ['Vision rules are visible and consistent.', 'Every objective has at least one valid escape route.'],
    implementationNotes: ['Keep detection deterministic and expose debug overlays.', 'Avoid real-world security bypass instructions; keep the setting fictional.'],
  }),
  preset({
    id: 'arcade-basketball-shootout', label: 'Arcade Basketball Shootout',
    description: 'Sports arcade berbasis timing dengan streak, target bergerak dan turn score.',
    genre: 'Sports', subgenre: 'One-touch arcade basketball', dimension: '2D',
    artStyle: 'Cartoon', complexity: 'Low', renderer: 'Canvas 2D', mobileTier: 'low-entry',
    camera: 'Fixed side-on hoop view',
    playerModes: ['Score attack', 'Local pass-and-play'],
    coreLoop: ['Aim shot', 'Release at ideal timing', 'Score or miss', 'Build streak', 'Beat round target'],
    mechanics: ['Aim angle and power control', 'Timing window and shot arc', 'Moving hoop/wind modifiers as optional difficulty', 'Streak multiplier with cap'],
    systems: ['Shot trajectory approximation', 'Round timer and score ledger', 'Difficulty ramp and local best'],
    controls: ['Drag to aim and release to shoot', 'Tap-and-hold alternative for accessibility', 'Keyboard arrows/Space'],
    tags: ['sports', 'basketball', 'timing', 'arcade', 'one-touch'],
    agents: ['planner', 'coder', 'artist', 'audio', 'tester'],
    exportTargets: ['Web', 'APK'],
    performanceNotes: ['Use a small number of sprites and simple trajectory math.', 'Keep particles bounded and effects optional.'],
    qualityGates: ['Shot outcome matches the displayed aim/power.', 'Input can be cancelled without accidental shot.'],
    implementationNotes: ['Use an original fictional team/brand identity.', 'Do not claim realistic ball physics.'],
  }),
  preset({
    id: 'educational-math-quest', label: 'Math Quest Learning Adventure',
    description: 'Petualangan edukasi dengan tantangan adaptif, hint dan penjelasan jawaban.',
    genre: 'Educational', subgenre: 'Learning adventure / quiz puzzle', dimension: '2D',
    artStyle: 'Cartoon', complexity: 'Low', renderer: 'DOM 2D', mobileTier: 'low-entry',
    camera: 'Scene-based map with focused question panels',
    playerModes: ['Solo learning', 'Practice'],
    coreLoop: ['Explore topic', 'Attempt challenge', 'Review explanation', 'Earn badge', 'Advance skill'],
    mechanics: ['Question templates with validated answer types', 'Hint ladder and retry policy', 'Difficulty adaptation based on recent performance', 'Progress rewards that do not punish mistakes'],
    systems: ['Curriculum/topic registry', 'Progress mastery record', 'Accessible quiz controls and localization keys'],
    controls: ['Large tap targets and keyboard navigation', 'Text scaling and screen-reader labels', 'No drag-only interaction'],
    tags: ['education', 'math', 'learning', 'quiz', 'accessibility'],
    agents: ['planner', 'coder', 'artist', 'tester'],
    exportTargets: ['Web', 'APK'],
    performanceNotes: ['Prefer semantic DOM for text-heavy content.', 'Load illustrations only for the active lesson.'],
    qualityGates: ['Every answer has a checked explanation.', 'No personal learner data is transmitted by default.'],
    implementationNotes: ['Keep curriculum content reviewed and age-appropriate.', 'Separate educational correctness from reward animation.'],
  }),
  preset({
    id: 'idle-robot-factory', label: 'Idle Robot Factory',
    description: 'Idle management dengan lini produksi, upgrade dan progres offline terbatas.',
    genre: 'Idle', subgenre: 'Incremental factory management', dimension: '2D',
    artStyle: 'Vector', complexity: 'Low', renderer: 'DOM 2D', mobileTier: 'low-entry',
    camera: 'Fixed dashboard with production lane overview',
    playerModes: ['Single-player', 'Incremental progression'],
    coreLoop: ['Produce resource', 'Collect output', 'Upgrade machine', 'Unlock line', 'Optimize throughput'],
    mechanics: ['Production rate and storage capacity', 'Upgrade cost curves with bounded growth', 'Offline progress capped to a safe duration', 'Milestone unlocks and reset preview'],
    systems: ['Deterministic economy formulas', 'Versioned local save', 'Offline elapsed-time reconciliation'],
    controls: ['Tap collect/upgrade', 'Keyboard focus and confirm support', 'Clear confirmation for prestige/reset'],
    tags: ['idle', 'incremental', 'factory', 'economy', 'management'],
    agents: ['planner', 'coder', 'artist', 'optimizer', 'tester'],
    exportTargets: ['Web', 'APK'],
    performanceNotes: ['Use event-driven updates rather than per-frame simulation.', 'Clamp offline time and all numeric growth to finite safe ranges.'],
    qualityGates: ['No NaN/Infinity or negative currency after long progression.', 'Reset/prestige always previews consequences and supports cancel.'],
    implementationNotes: ['Avoid deceptive timers and unnecessary network dependencies.', 'Persist compact snapshots, not animation state.'],
  }),
  preset({
    id: 'arena-brawler-survival', label: 'Arena Brawler Survival',
    description: 'Aksi arena melee dengan wave, dodge, stamina dan telegraph serangan.',
    genre: 'Action', subgenre: 'Arena melee survival', dimension: '2D',
    artStyle: 'Cartoon', complexity: 'Medium', renderer: 'Canvas 2D', mobileTier: 'low-entry',
    camera: 'Top-down bounded arena',
    playerModes: ['Single-player', 'Wave challenge'],
    coreLoop: ['Read enemy tell', 'Dodge', 'Attack opening', 'Collect reward', 'Survive next wave'],
    mechanics: ['Light attack, charged attack and dodge invulnerability window', 'Stamina/cooldown resource', 'Enemy wind-up and recovery states', 'Wave modifiers with capped difficulty'],
    systems: ['Combat state machine', 'Hit detection and knockback', 'Wave director and reward table'],
    controls: ['Touch movement joystick and two action buttons', 'Keyboard WASD plus attack/dodge', 'Optional auto-facing target'],
    tags: ['arena', 'melee', 'combat', 'survival', 'dodge'],
    agents: ['planner', 'coder', 'artist', 'audio', 'tester', 'optimizer'],
    exportTargets: ['Web', 'APK', 'PC'],
    performanceNotes: ['Bound enemy count and use broad-phase distance checks.', 'Pool damage indicators and hit particles.'],
    qualityGates: ['Player can always regain control after hit stun.', 'Enemy telegraphs remain readable at small screen sizes.'],
    implementationNotes: ['Keep damage resolution centralized and deterministic.', 'Separate visual hit effects from authoritative combat state.'],
  }),
  preset({
    id: 'match-three-gem-garden', label: 'Gem Garden Match-3',
    description: 'Puzzle match-3 dengan objective per level, booster dan board generator tervalidasi.',
    genre: 'Puzzle', subgenre: 'Match-3 casual puzzle', dimension: '2D',
    artStyle: 'Minimalist', complexity: 'Medium', renderer: 'Canvas 2D', mobileTier: 'low-entry',
    camera: 'Fixed centered board',
    playerModes: ['Single-player', 'Level progression'],
    coreLoop: ['Swap adjacent gems', 'Resolve matches', 'Complete objective', 'Earn stars', 'Unlock next level'],
    mechanics: ['Orthogonal swap and match detection', 'Cascade resolution with bounded chain count', 'Limited moves and objective counters', 'Booster inventory with explicit effects'],
    systems: ['Board state machine', 'Level schema and solvability check', 'Move history and local progress'],
    controls: ['Tap first tile then adjacent tile; swipe optional', 'Keyboard focus navigation', 'Undo only before cascade commit if supported'],
    tags: ['match-three', 'puzzle', 'casual', 'levels', 'mobile'],
    agents: ['planner', 'coder', 'artist', 'tester', 'optimizer'],
    exportTargets: ['Web', 'APK'],
    performanceNotes: ['Use a small fixed board and pooled transition objects.', 'Do not run match detection every animation frame.'],
    qualityGates: ['Generated board has at least one valid move.', 'Cascade resolver has a hard iteration limit and dead-board recovery.'],
    implementationNotes: ['Validate objective feasibility before a level is published.', 'Keep random seed available for deterministic tests.'],
  }),
  preset({
    id: 'railway-logistics-puzzle', label: 'Railway Logistics Puzzle',
    description: 'Puzzle routing kereta dengan switch, jadwal, collision prevention dan efisiensi.',
    genre: 'Strategy', subgenre: 'Rail routing / logistics puzzle', dimension: '2D',
    artStyle: 'Isometric', complexity: 'Medium', renderer: 'Canvas 2D', mobileTier: 'low-entry',
    camera: 'Fixed grid with optional bounded pan',
    playerModes: ['Single-player', 'Time/efficiency challenge'],
    coreLoop: ['Inspect schedule', 'Set track switches', 'Dispatch trains', 'Avoid conflict', 'Deliver cargo'],
    mechanics: ['Track graph and switch states', 'Train movement on discrete simulation ticks', 'Collision and block occupancy rules', 'Cargo goals and schedule scoring'],
    systems: ['Graph validation', 'Deterministic tick scheduler', 'Level objectives and replay'],
    controls: ['Tap switch to change route', 'Step/slow/fast simulation controls', 'Keyboard shortcuts for desktop'],
    tags: ['logistics', 'railway', 'routing', 'strategy', 'puzzle'],
    agents: ['planner', 'coder', 'artist', 'tester'],
    exportTargets: ['Web', 'PC'],
    performanceNotes: ['Use discrete ticks; do not animate every object with independent timers.', 'Render only active track and train state.'],
    qualityGates: ['No two trains occupy conflicting blocks.', 'Every level has a verified solution or clear sandbox label.'],
    implementationNotes: ['Represent tracks as a graph, not pixel-coordinate heuristics.', 'Separate planning preview from simulation commit.'],
  }),
  preset({
    id: 'underwater-exploration', label: 'Underwater Exploration Adventure',
    description: 'Eksplorasi bawah laut dengan oksigen, collectible, peta dan makhluk non-hostile.',
    genre: 'Adventure', subgenre: 'Exploration / light survival', dimension: '2D',
    artStyle: 'Hand-drawn', complexity: 'Medium', renderer: 'Canvas 2D', mobileTier: 'low-entry',
    camera: 'Side-view scrolling with depth layers',
    playerModes: ['Single-player', 'Discovery collection'],
    coreLoop: ['Explore reef', 'Manage oxygen', 'Find artifact', 'Return to safe zone', 'Unlock deeper area'],
    mechanics: ['Oxygen drain and refill zones', 'Current zones with readable force indicators', 'Collectible journal and map fragments', 'Non-lethal hazards and safe retreat'],
    systems: ['Area graph and unlock flags', 'Resource meter and checkpoint', 'Discovery log and local save'],
    controls: ['Touch directional controls and interact', 'Keyboard arrows/WASD', 'Adjustable movement sensitivity'],
    tags: ['underwater', 'exploration', 'adventure', 'collection', 'casual'],
    agents: ['planner', 'coder', 'artist', 'audio', 'optimizer'],
    exportTargets: ['Web', 'APK'],
    performanceNotes: ['Use layered static backgrounds and few translucent effects.', 'Limit animated fish count and recycle ambient actors.'],
    qualityGates: ['Oxygen always provides enough time to reach a known safe route.', 'Collectible state persists without duplicate rewards.'],
    implementationNotes: ['Favor exploration feedback over complex physics.', 'Use original environmental audio and visual assets.'],
  }),
  preset({
    id: 'microbe-evolution-sim', label: 'Microbe Evolution Simulator',
    description: 'Simulasi ekosistem mikro dengan resource, predator-prey dan adaptasi sederhana.',
    genre: 'Simulation', subgenre: 'Educational ecosystem sandbox', dimension: '2D',
    artStyle: 'Minimalist', complexity: 'High', renderer: 'Canvas 2D', mobileTier: 'mid-range',
    camera: 'Top-down petri dish with bounded zoom',
    playerModes: ['Sandbox', 'Scenario experiment'],
    coreLoop: ['Observe ecosystem', 'Adjust environment', 'Track population', 'Unlock trait', 'Compare outcomes'],
    mechanics: ['Resource consumption and regeneration', 'Predator-prey interaction with capped populations', 'Trait modifiers with bounded ranges', 'Pause, step and reset simulation'],
    systems: ['Fixed-step simulation', 'Seeded population initialization', 'Telemetry charts sampled at low frequency'],
    controls: ['Tap controls and sliders with accessible labels', 'Pause/step buttons', 'Keyboard shortcuts optional'],
    tags: ['simulation', 'ecosystem', 'science', 'sandbox', 'education'],
    agents: ['planner', 'coder', 'artist', 'tester', 'optimizer'],
    exportTargets: ['Web', 'PC'],
    performanceNotes: ['Use spatial partitioning only above measured entity thresholds.', 'Separate simulation tick from chart rendering and cap population.'],
    qualityGates: ['Population values remain finite and bounded.', 'Pause/step produces deterministic results for the same seed.'],
    implementationNotes: ['Label this as a simplified model, not a scientifically complete ecosystem.', 'Expose assumptions and model parameters.'],
  }),
  preset({
    id: 'mini-golf-physics', label: 'Mini Golf Physics Challenge',
    description: 'Mini golf dengan lintasan, friction, obstacle dan trajectory preview.',
    genre: 'Sports', subgenre: 'Mini golf / physics puzzle', dimension: '2D',
    artStyle: 'Low Poly', complexity: 'Medium', renderer: 'Canvas 2D', mobileTier: 'low-entry',
    camera: 'Top-down course camera with bounded follow',
    playerModes: ['Solo course', 'Local turn-based'],
    coreLoop: ['Aim putt', 'Set power', 'Release', 'Read ball response', 'Complete hole'],
    mechanics: ['Friction and wall restitution with bounded values', 'Obstacle collision and moving hazard timing', 'Trajectory preview as approximate guide', 'Stroke count and par scoring'],
    systems: ['Fixed-step ball simulation', 'Course schema and collision geometry', 'Shot history and reset'],
    controls: ['Drag to aim and set power', 'Tap-and-hold alternative', 'Keyboard arrows/Space'],
    tags: ['mini-golf', 'physics', 'sports', 'trajectory', 'puzzle'],
    agents: ['planner', 'coder', 'artist', 'tester', 'optimizer'],
    exportTargets: ['Web', 'APK', 'PC'],
    performanceNotes: ['Use fixed-step integration with a maximum substep count.', 'Sleep the ball simulation when velocity is below threshold.'],
    qualityGates: ['Ball eventually settles or reaches a bounded timeout.', 'Collision response cannot generate unbounded energy.'],
    implementationNotes: ['Document the simplified physics model and tune with deterministic fixtures.', 'Avoid claiming real-world physical accuracy.'],
  }),
  preset({
    id: 'pixel-farm-defense', label: 'Pixel Farm Defense',
    description: 'Tower defense ringan dengan tema pertanian, tanaman defensif dan wave malam.',
    genre: 'Tower Defense', subgenre: 'Lane defense / cozy strategy', dimension: '2D',
    artStyle: 'Pixel Art', complexity: 'Medium', renderer: 'Canvas 2D', mobileTier: 'low-entry',
    camera: 'Fixed lane board',
    playerModes: ['Single-player', 'Wave challenge'],
    coreLoop: ['Plant defender', 'Gather sunlight', 'Stop pests', 'Upgrade plot', 'Survive night'],
    mechanics: ['Three plant roles: blocker, single-target and area control', 'Resource generation with timing', 'Enemy lane selection and resistance', 'Limited emergency abilities'],
    systems: ['Lane occupancy grid', 'Wave schedule and resource economy', 'Plant upgrade and cooldown registry'],
    controls: ['Tap plant card then lane/tile', 'Large mobile cards and clear placement preview', 'Keyboard hotkeys optional'],
    tags: ['tower-defense', 'farm', 'lane-defense', 'pixel-art', 'strategy'],
    agents: ['planner', 'coder', 'artist', 'audio', 'tester', 'optimizer'],
    exportTargets: ['Web', 'APK'],
    performanceNotes: ['Use fixed lane arrays and pooled projectiles.', 'Keep active enemy and particle counts bounded.'],
    qualityGates: ['Placement feedback explains invalid tiles.', 'Every wave is beatable with the available starting economy.'],
    implementationNotes: ['Use original character designs and avoid copying recognizable franchise assets.', 'Keep balance values data-driven.'],
  }),
];

const composePrompt = (item: PresetDefinition): string => {
  const list = (values: string[]) => values.map((value) => `- ${value}`).join('\n');
  return [
    `# ${item.label} — QEngine Game Generation Brief`,
    item.description,
    '',
    '## Product and runtime contract',
    `- Genre: ${item.genre} / ${item.subgenre}; dimension: ${item.dimension}; camera: ${item.camera}.`,
    `- Visual direction: ${item.artStyle}; preferred renderer: ${item.renderer}.`,
    `- Player modes: ${item.playerModes.join(', ')}.`,
    `- Requested export targets: ${item.exportTargets.join(', ')}. These are desired outputs, not proof of installed exporters. Inspect the active repository, engine adapters and export pipeline; implement only verified targets and explicitly report unsupported targets.`,
    '- Prefer the existing QEngine browser-first runtime and repository APIs. Do not introduce a parallel engine, duplicate pipeline, dependency or native build without evidence and approval.',
    '- Deliver a self-contained playable vertical slice first. If a feature is unsupported, provide a truthful fallback and record the limitation instead of simulating completion.',
    '',
    '## Core gameplay loop',
    list(item.coreLoop),
    '',
    '## Mechanics and rules',
    list(item.mechanics),
    '',
    '## Systems and data architecture',
    list(item.systems),
    '- Use explicit finite-state machines and bounded state transitions; keep simulation rules separate from rendering and input.',
    '- Validate all imported/configurable data before use. Use deterministic seeds for procedural generation and tests.',
    '- Keep save data versioned, bounded and recoverable; handle unavailable storage gracefully.',
    '',
    '## Input and accessibility',
    list(item.controls),
    '- Support keyboard/pointer as appropriate and ensure touch is first-class on mobile.',
    '- Provide visible focus, readable contrast, scalable text and reduced-motion behavior.',
    '',
    '## Art and audio direction',
    `- Art: ${item.artStyle}; keep silhouettes, HUD and gameplay cues legible on a small phone screen.`,
    '- Prefer original or properly licensed assets. Use procedural/vector placeholders when assets are unavailable; do not reference copyrighted characters or copy protected game content.',
    '- Audio must be optional, respect browser autoplay restrictions and expose mute/volume controls.',
    '',
    '## Performance and low-resource profile',
    `- Device tier: ${item.mobileTier}. Renderer: ${item.renderer}.`,
    list(item.performanceNotes),
    list(COMMON_PERFORMANCE),
    '- Avoid per-frame allocations, unbounded arrays, per-entity DOM nodes and unnecessary network calls.',
    '- Profile before adding workers, WebGL complexity or third-party libraries. Keep a graceful low-effects fallback.',
    '',
    '## Verification and acceptance',
    list(item.qualityGates),
    list(COMMON_QUALITY),
    '- Add focused unit tests for deterministic mechanics, state transitions, bounds and save/load behavior.',
    '- Add browser tests for start, primary interaction, pause/resume, game-over/restart and mobile touch controls.',
    '- Run repository build, typecheck, lint and relevant test suites on the exact final commit. Report command output and any skipped checks.',
    '',
    '## Implementation order and agent handoff',
    '- Planner: define scope, state graph, data contracts, risks and vertical-slice acceptance criteria.',
    '- Coder: implement the smallest playable loop using existing modules and strict input/data validation.',
    '- Artist: create consistent original visual assets and small-screen-safe visual hierarchy.',
    '- Audio: provide optional, lightweight original audio cues and autoplay-safe lifecycle.',
    '- Tester: cover happy paths, invalid inputs, edge cases, touch, pause, restart and deterministic replay.',
    '- Optimizer: measure frame time, memory, bundle size and entity limits; optimize only evidenced bottlenecks.',
    list(item.implementationNotes),
    '- Final report must separate implemented, tested, partially supported and unsupported capabilities. Never claim APK/PC/Web export, 60 FPS or physical-device compatibility without corresponding evidence.',
  ].join('\n');
};

export const PROMPT_PRESETS: PromptPreset[] = DEFINITIONS.map((definition) => {
  // Keep catalogue metadata eager but compose the long prompt only on selection.
  const entry: PromptPreset = { ...definition, prompt: '' };
  Object.defineProperty(entry, 'prompt', {
    enumerable: true,
    configurable: false,
    get: () => composePrompt(definition),
  });
  return entry;
});

export const getPresetById = (id: string): PromptPreset | undefined =>
  PROMPT_PRESETS.find((item) => item.id === id);

export const filterPresetsByGenre = (genre: Genre): PromptPreset[] =>
  PROMPT_PRESETS.filter((item) => item.genre === genre);

export const filterPresetsByDimension = (dimension: Dimension): PromptPreset[] =>
  PROMPT_PRESETS.filter((item) => item.dimension === dimension);

export const filterPresetsByExportTarget = (target: ExportTarget): PromptPreset[] =>
  PROMPT_PRESETS.filter((item) => item.exportTargets.includes(target));

export const filterPresetsByAgent = (agent: Agent): PromptPreset[] =>
  PROMPT_PRESETS.filter((item) => item.agents.includes(agent));

export const filterPresetsByComplexity = (complexity: Complexity): PromptPreset[] =>
  PROMPT_PRESETS.filter((item) => item.complexity === complexity);

export const filterPresetsByArtStyle = (artStyle: ArtStyle): PromptPreset[] =>
  PROMPT_PRESETS.filter((item) => item.artStyle === artStyle);

export interface PresetSearchOptions {
  genre?: Genre;
  dimension?: Dimension;
  artStyle?: ArtStyle;
  complexity?: Complexity;
  exportTarget?: ExportTarget;
  agent?: Agent;
  mobileTier?: MobileTier;
  tags?: readonly string[];
}

export const searchPresetsByKeyword = (keyword: string): PromptPreset[] => {
  const query = keyword.trim().toLowerCase();
  if (!query) return [...PROMPT_PRESETS];
  const terms = query.split(/\s+/).filter(Boolean);
  return PROMPT_PRESETS.filter((item) => {
    const haystack = [
      item.id, item.label, item.description, item.genre, item.subgenre,
      item.artStyle, item.dimension, item.camera, ...item.tags,
      ...item.mechanics, ...item.systems,
    ].join(' ').toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
};

/** AND-based metadata filtering; omitted fields do not constrain the result. */
export const filterPresets = (options: PresetSearchOptions = {}): PromptPreset[] =>
  PROMPT_PRESETS.filter((item) =>
    (!options.genre || item.genre === options.genre)
    && (!options.dimension || item.dimension === options.dimension)
    && (!options.artStyle || item.artStyle === options.artStyle)
    && (!options.complexity || item.complexity === options.complexity)
    && (!options.exportTarget || item.exportTargets.includes(options.exportTarget))
    && (!options.agent || item.agents.includes(options.agent))
    && (!options.mobileTier || item.mobileTier === options.mobileTier)
    && (!options.tags?.length || options.tags.every((tag) => item.tags.includes(tag.toLowerCase())))
  );

export const getAllGenres = (): Genre[] =>
  Array.from(new Set(PROMPT_PRESETS.map((item) => item.genre)));

export const getAllArtStyles = (): ArtStyle[] =>
  Array.from(new Set(PROMPT_PRESETS.map((item) => item.artStyle)));

export const getAllDimensions = (): Dimension[] =>
  Array.from(new Set(PROMPT_PRESETS.map((item) => item.dimension)));

export const getAllAgents = (): Agent[] =>
  Array.from(new Set(PROMPT_PRESETS.flatMap((item) => item.agents)));

export const getAllExportTargets = (): ExportTarget[] =>
  Array.from(new Set(PROMPT_PRESETS.flatMap((item) => item.exportTargets)));

export const getPresetCount = (): number => PROMPT_PRESETS.length;
