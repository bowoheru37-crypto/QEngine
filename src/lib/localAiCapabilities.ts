/**
 * Serverless, local-first capability registry.
 *
 * This registry describes what QEngine can actually execute today versus optional
 * local companion processes and capabilities that are not integrated yet. It is
 * deliberately declarative: it does not download models, open sockets, or silently
 * route work to remote providers.
 */

export type LocalAiTask =
  | 'reasoning'
  | 'memory'
  | 'art-direction'
  | 'procedural-assets'
  | 'audio'
  | 'video'
  | 'image-generation'
  | 'speech-to-text'
  | 'text-to-speech'
  | 'computer-vision'
  | 'semantic-search';

export type LocalAiCapabilityId =
  | 'deterministic-prompt-analysis'
  | 'user-scoped-learning-memory'
  | 'constructive-art-direction'
  | 'procedural-game-assets'
  | 'offline-audio-synthesis'
  | 'offline-video-animation'
  | 'local-image-inference'
  | 'speech-recognition'
  | 'speech-synthesis'
  | 'computer-vision'
  | 'embedding-retrieval';

export type LocalAiCapabilityStatus =
  | 'built-in'
  | 'optional-local-companion'
  | 'not-integrated';

export type LocalAiExecutionBoundary =
  | 'in-process'
  | 'loopback-companion'
  | 'none';

export interface LocalAiCapability {
  id: LocalAiCapabilityId;
  tasks: readonly LocalAiTask[];
  status: LocalAiCapabilityStatus;
  executionBoundary: LocalAiExecutionBoundary;
  owner: string | null;
  description: string;
  requiresModelWeights: boolean;
  requiresLocalService: boolean;
  externalNetworkAllowed: false;
  serviceFee: 'none';
  evidenceBoundary: string;
}

export interface LocalAiTaskResolution {
  task: LocalAiTask;
  capabilityId: LocalAiCapabilityId | null;
  available: boolean;
  executionBoundary: LocalAiExecutionBoundary;
  requiresLocalService: boolean;
  externalNetworkAllowed: false;
  reason: string;
}

export interface ResolveLocalAiTaskOptions {
  /** Companion processes are opt-in; the default path is strictly in-process. */
  allowLocalCompanion?: boolean;
}

export const LOCAL_AI_CAPABILITIES: readonly LocalAiCapability[] = [
  {
    id: 'deterministic-prompt-analysis',
    tasks: ['reasoning'],
    status: 'built-in',
    executionBoundary: 'in-process',
    owner: 'server/conceptIntelligence.ts',
    description: 'Offline heuristic prompt analysis and constraint extraction; not a frontier LLM.',
    requiresModelWeights: false,
    requiresLocalService: false,
    externalNetworkAllowed: false,
    serviceFee: 'none',
    evidenceBoundary: 'Deterministic rule-based analysis only; no neural language-model inference is claimed.',
  },
  {
    id: 'user-scoped-learning-memory',
    tasks: ['memory', 'semantic-search'],
    status: 'built-in',
    executionBoundary: 'in-process',
    owner: 'src/lib/aiLearningMemory.ts',
    description: 'Bounded user-scoped local notes with lexical relevance ranking.',
    requiresModelWeights: false,
    requiresLocalService: false,
    externalNetworkAllowed: false,
    serviceFee: 'none',
    evidenceBoundary: 'This is keyword-based memory retrieval, not vector embeddings or semantic neural search.',
  },
  {
    id: 'constructive-art-direction',
    tasks: ['art-direction'],
    status: 'built-in',
    executionBoundary: 'in-process',
    owner: 'src/lib/constructiveDrawing.ts + server/creativeVariation.ts',
    description: 'Deterministic construction planning, drawing grammar, style constraints and visual QA criteria.',
    requiresModelWeights: false,
    requiresLocalService: false,
    externalNetworkAllowed: false,
    serviceFee: 'none',
    evidenceBoundary: 'Produces plans and constraints; does not itself render pixels or prove visual quality.',
  },
  {
    id: 'procedural-game-assets',
    tasks: ['procedural-assets'],
    status: 'built-in',
    executionBoundary: 'in-process',
    owner: 'src/lib/offlineGameGenerator.ts',
    description: 'Seeded procedural 2D/3D-proxy game assets and bounded offline prototype generation.',
    requiresModelWeights: false,
    requiresLocalService: false,
    externalNetworkAllowed: false,
    serviceFee: 'none',
    evidenceBoundary: 'Procedural geometry and proxy assets are not equivalent to learned generative-model output or production art.',
  },
  {
    id: 'offline-audio-synthesis',
    tasks: ['audio'],
    status: 'built-in',
    executionBoundary: 'in-process',
    owner: 'src/lib/offlineMusicSynth.ts',
    description: 'Deterministic offline WAV music and sound-effect synthesis.',
    requiresModelWeights: false,
    requiresLocalService: false,
    externalNetworkAllowed: false,
    serviceFee: 'none',
    evidenceBoundary: 'Procedural synthesis; no neural voice or music model is claimed.',
  },
  {
    id: 'offline-video-animation',
    tasks: ['video'],
    status: 'built-in',
    executionBoundary: 'in-process',
    owner: 'src/lib/offlineVideoAnimator.ts',
    description: 'Offline procedural animation/video asset path.',
    requiresModelWeights: false,
    requiresLocalService: false,
    externalNetworkAllowed: false,
    serviceFee: 'none',
    evidenceBoundary: 'Procedural animation is not neural video generation.',
  },
  {
    id: 'local-image-inference',
    tasks: ['image-generation'],
    status: 'optional-local-companion',
    executionBoundary: 'loopback-companion',
    owner: 'src/lib/localDiffusion.ts',
    description: 'Optional image inference through a user-owned local diffusion companion process.',
    requiresModelWeights: true,
    requiresLocalService: true,
    externalNetworkAllowed: false,
    serviceFee: 'none',
    evidenceBoundary: 'Requires a separately running local service and licensed model weights; not serverless in-process execution.',
  },
  {
    id: 'speech-recognition',
    tasks: ['speech-to-text'],
    status: 'not-integrated',
    executionBoundary: 'none',
    owner: null,
    description: 'Candidate future local integration: whisper.cpp or sherpa-onnx with an in-process/WASM-compatible build.',
    requiresModelWeights: true,
    requiresLocalService: false,
    externalNetworkAllowed: false,
    serviceFee: 'none',
    evidenceBoundary: 'Candidate only; no speech recognition runtime is currently integrated or verified.',
  },
  {
    id: 'speech-synthesis',
    tasks: ['text-to-speech'],
    status: 'not-integrated',
    executionBoundary: 'none',
    owner: null,
    description: 'Candidate future local integration: a permissively licensed offline TTS runtime and voice model.',
    requiresModelWeights: true,
    requiresLocalService: false,
    externalNetworkAllowed: false,
    serviceFee: 'none',
    evidenceBoundary: 'Candidate only; no offline neural TTS runtime or voice model is currently integrated or verified.',
  },
  {
    id: 'computer-vision',
    tasks: ['computer-vision'],
    status: 'not-integrated',
    executionBoundary: 'none',
    owner: null,
    description: 'Candidate future local integration: OpenCV or MediaPipe-compatible in-process/WASM modules.',
    requiresModelWeights: false,
    requiresLocalService: false,
    externalNetworkAllowed: false,
    serviceFee: 'none',
    evidenceBoundary: 'Candidate only; no complete object/pose/segmentation inference pipeline is currently integrated or verified.',
  },
  {
    id: 'embedding-retrieval',
    tasks: ['semantic-search'],
    status: 'not-integrated',
    executionBoundary: 'none',
    owner: null,
    description: 'Candidate future local embedding model plus a local vector index; current lexical memory remains the fallback.',
    requiresModelWeights: true,
    requiresLocalService: false,
    externalNetworkAllowed: false,
    serviceFee: 'none',
    evidenceBoundary: 'No embedding inference or vector database is currently integrated or verified.',
  },
] as const;

const TASK_CAPABILITY: Readonly<Record<LocalAiTask, LocalAiCapabilityId>> = {
  reasoning: 'deterministic-prompt-analysis',
  memory: 'user-scoped-learning-memory',
  'art-direction': 'constructive-art-direction',
  'procedural-assets': 'procedural-game-assets',
  audio: 'offline-audio-synthesis',
  video: 'offline-video-animation',
  'image-generation': 'local-image-inference',
  'speech-to-text': 'speech-recognition',
  'text-to-speech': 'speech-synthesis',
  'computer-vision': 'computer-vision',
  'semantic-search': 'user-scoped-learning-memory',
};

export function getLocalAiCapability(id: LocalAiCapabilityId): LocalAiCapability {
  const capability = LOCAL_AI_CAPABILITIES.find((item) => item.id === id);
  if (!capability) throw new RangeError('LOCAL_AI_CAPABILITY_UNKNOWN');
  return capability;
}

export function resolveLocalAiTask(
  task: LocalAiTask,
  options: ResolveLocalAiTaskOptions = {},
): LocalAiTaskResolution {
  const capabilityId = TASK_CAPABILITY[task];
  const capability = getLocalAiCapability(capabilityId);
  const companionAllowed = options.allowLocalCompanion === true;
  const available = capability.status === 'built-in'
    || (capability.status === 'optional-local-companion' && companionAllowed);

  let reason: string;
  if (capability.status === 'built-in') {
    reason = 'Built-in in-process capability; no external service or network is required.';
  } else if (capability.status === 'optional-local-companion' && !companionAllowed) {
    reason = 'Optional local companion is disabled; no remote fallback will be attempted.';
  } else if (capability.status === 'optional-local-companion') {
    reason = 'Local companion is permitted by the caller; runtime health and model availability must still be checked.';
  } else {
    reason = 'Capability is not integrated; no download, remote API, or substitute execution is attempted.';
  }

  return {
    task,
    capabilityId,
    available,
    executionBoundary: available ? capability.executionBoundary : 'none',
    requiresLocalService: available && capability.requiresLocalService,
    externalNetworkAllowed: false,
    reason,
  };
}
