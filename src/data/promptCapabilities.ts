export type PromptCapabilityStatus = 'implemented' | 'conditional' | 'opt-in' | 'optional';

export interface PromptCapability {
  id: string;
  label: string;
  summary: string;
  status: PromptCapabilityStatus;
  evidence: string[];
  activation: string;
  defaultSelected: boolean;
}

export const PROMPT_CAPABILITIES: PromptCapability[] = [
  {
    id: 'browser-game-generation',
    label: 'Browser game generation & refinement',
    summary: 'Generate a self-contained HTML5 game through the existing streaming generator and refine an active game.',
    status: 'implemented',
    evidence: ['src/App.tsx', 'server.ts (/api/games/generate-stream, /api/games/refine)'],
    activation: 'Requires the existing server API and at least one configured generation provider.',
    defaultSelected: true,
  },
  {
    id: 'artifact-preflight',
    label: 'HTML5 artifact safety preflight',
    summary: 'Apply the existing static HTML artifact checks before a generated game is returned.',
    status: 'implemented',
    evidence: ['server/gameArtifact.ts', 'server.ts'],
    activation: 'Static preflight is not a substitute for browser runtime, gameplay, or physical-device testing.',
    defaultSelected: true,
  },
  {
    id: 'provider-routing',
    label: 'Gemini / OpenAI provider routing',
    summary: 'Reuse the existing provider selection and fallback adapter instead of introducing a second AI client.',
    status: 'conditional',
    evidence: ['server/aiProvider.ts', 'server/geminiClient.ts'],
    activation: 'Provider credentials and AI_PROVIDER configuration remain server-side; never place secrets in browser storage or prompts.',
    defaultSelected: true,
  },
  {
    id: 'local-drafts',
    label: 'Local game drafts',
    summary: 'Keep recent generated games in the existing browser-local draft store.',
    status: 'implemented',
    evidence: ['src/App.tsx (qengine-local-games)'],
    activation: 'Browser storage may be unavailable or quota-limited; preserve graceful fallback behavior.',
    defaultSelected: true,
  },
  {
    id: 'pwa-offline',
    label: 'PWA install & offline shell',
    summary: 'Reuse the root React PWA manifest, scoped service worker, app-shell cache, and offline fallback.',
    status: 'implemented',
    evidence: ['src/main.tsx', 'public/manifest.webmanifest', 'public/sw.js', 'public/offline.html'],
    activation: 'Offline shell availability does not imply that AI generation or remote APIs work offline.',
    defaultSelected: true,
  },
  {
    id: 'cloud-library',
    label: 'Optional Firebase cloud game library',
    summary: 'Use existing Firebase authentication and game repository functions for private/public saved games.',
    status: 'conditional',
    evidence: ['src/firebase.ts', 'src/lib/gameRepository.ts', 'firestore.rules'],
    activation: 'Requires owner-managed Firebase configuration, valid auth, and verified Firestore/Storage rules. Keep local drafts usable without it.',
    defaultSelected: false,
  },
  {
    id: 'offline-procedural-generation',
    label: 'Offline procedural game & asset generation',
    summary: 'Generate playable HTML5 prototypes and seeded scene, eight-direction vector character atlas, separate camera studies, static low-poly GLB proxy, tiles, VFX sheets and WAV audio with local algorithms.',
    status: 'implemented',
    evidence: ['src/lib/offlineGameGenerator.ts', 'src/lib/proceduralRefinement.ts', 'src/lib/gameAssets.ts'],
    activation: 'No provider credential or API call is required. Reuse the same prompt and seed for deterministic replay; change the seed for a new procedural variant. This is a bounded stylized/procedural fallback, not LLM/diffusion inference, photoreal output, or a rigged 3D character.',
    defaultSelected: true,
  },
  {
    id: 'local-ai-learning-memory',
    label: 'User-scoped Local AI Learning Memory',
    summary: 'Retrieve explicit user-taught preferences, workflow notes and art-technique notes through the existing bounded ranked memory context.',
    status: 'implemented',
    evidence: ['src/lib/aiLearningMemory.ts', 'src/components/PromptStudioView.tsx'],
    activation: 'Memory is isolated by scope and learns only from explicit user-authored notes. Generation count or unreviewed output is not treated as positive feedback; this is retrieval memory, not model fine-tuning or autonomous source-code modification.',
    defaultSelected: true,
  },
  {
    id: 'local-diffusion-media',
    label: 'Local diffusion image & media generation',
    summary: 'Use the existing stable-diffusion.cpp adapter for local image inference, sequential eight-view character turnarounds and optional reference-image conditioning; local video generation is capability-gated by the runtime.',
    status: 'conditional',
    evidence: ['src/lib/localDiffusion.ts', 'src/lib/localDiffusionTurnaround.ts', 'src/lib/localVideoDiffusion.ts', 'src/components/AssetStudioView.tsx'],
    activation: 'Requires a compatible local runtime, downloaded model weights, supported device/host and browser network/CORS access. No paid provider API is needed when inference stays on the user-controlled local host; model, hardware and storage costs remain. Reference conditioning is best-effort; eight generated frames are currently stored individually and still require visual identity review.',
    defaultSelected: false,
  },
  {
    id: 'concept-planning',
    label: 'Mungil concept planning adapter',
    summary: 'Use the deterministic, repository-owned planning adapter only for explicitly eligible browser 2D prompts.',
    status: 'opt-in',
    evidence: ['server/mungilPlanningAdapter.ts', 'server/conceptIntelligence.ts'],
    activation: 'Disabled by default. Requires QENGINE_MUNGIL_PLANNING_ENABLED=true; ambiguous, 2.5D, 3D, and unsupported prompts must retain canonical generation.',
    defaultSelected: false,
  },
  {
    id: 'godot-web',
    label: 'Optional Godot Web source exploration / project bundle',
    summary: 'Reuse the existing Godot source index and optional Web project packaging when the brief explicitly justifies it.',
    status: 'optional',
    evidence: ['server/godotIndex.ts', 'server.ts (/api/godot/*)', 'src/components/GodotExplorerView.tsx'],
    activation: 'Web-only and opt-in. Do not build native Android/desktop targets or treat source files as a ready-made editor/runtime.',
    defaultSelected: false,
  },
];

export function getPromptCapability(id: string): PromptCapability | undefined {
  return PROMPT_CAPABILITIES.find((capability) => capability.id === id);
}
