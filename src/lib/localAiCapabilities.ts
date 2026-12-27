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
  | 'language-generation'
  | 'memory'
  | 'art-direction'
  | 'procedural-assets'
  | 'audio'
  | 'video'
  | 'neural-video-generation'
  | 'image-generation'
  | 'speech-to-text'
  | 'text-to-speech'
  | 'computer-vision'
  | 'semantic-search';

export type LocalAiCapabilityId =
  | 'deterministic-prompt-analysis'
  | 'local-neural-llm'
  | 'user-scoped-learning-memory'
  | 'constructive-art-direction'
  | 'procedural-game-assets'
  | 'offline-audio-synthesis'
  | 'offline-video-animation'
  | 'local-image-inference'
  | 'local-video-inference'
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
  | 'app-process'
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
  /** App-process code may be remote depending on deployment; it is not part of the strict no-server baseline. */
  allowAppProcess?: boolean;
}

export const LOCAL_AI_CAPABILITIES: readonly LocalAiCapability[] = [
  {
    id: 'deterministic-prompt-analysis',
    tasks: ['reasoning'],
    status: 'built-in',
    executionBoundary: 'app-process',
    owner: 'server/conceptIntelligence.ts',
    description: 'Built-in deterministic heuristic prompt analysis in the QEngine app process; not a client-only serverless capability or a frontier LLM.',
    requiresModelWeights: false,
    requiresLocalService: false,
    externalNetworkAllowed: false,
    serviceFee: 'none',
    evidenceBoundary: 'Runs in the QEngine app process, which may be remote depending on deployment. Deterministic rules only; no neural language-model inference is claimed.',
  },
  {
    id: 'local-neural-llm',
    tasks: ['language-generation'],
    status: 'optional-local-companion',
    executionBoundary: 'loopback-companion',
    owner: 'src/lib/localLlmCompanion.ts',
    description: 'Opt-in local GGUF language generation through a user-run llama.cpp llama-server process bound to loopback.',
    requiresModelWeights: true,
    requiresLocalService: true,
    externalNetworkAllowed: false,
    serviceFee: 'none',
    evidenceBoundary: 'The adapter targets the local llama.cpp health and OpenAI-compatible chat-completions API. Runtime and GGUF weights must be installed and license-reviewed by the user; mocked adapter tests do not prove live inference or Prompt Studio UI wiring.',
  },
  {
    id: 'user-scoped-learning-memory',
    tasks: ['memory'],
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
    owner: 'src/lib/constructiveDrawing.ts',
    description: 'Client-side deterministic construction planning, drawing grammar and anatomy/perspective metrics. Server art-style profiles remain a separate app-process feature.',
    requiresModelWeights: false,
    requiresLocalService: false,
    externalNetworkAllowed: false,
    serviceFee: 'none',
    evidenceBoundary: 'Client-side planner only; does not itself render pixels or prove visual quality. The separate server/creativeVariation.ts profile resolver is not part of the strict no-server path.',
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
    id: 'local-video-inference',
    tasks: ['neural-video-generation'],
    status: 'optional-local-companion',
    executionBoundary: 'loopback-companion',
    owner: 'src/lib/localVideoDiffusion.ts',
    description: 'Optional neural video inference through a user-owned local stable-diffusion.cpp-compatible vid_gen runtime.',
    requiresModelWeights: true,
    requiresLocalService: true,
    externalNetworkAllowed: false,
    serviceFee: 'none',
    evidenceBoundary: 'Requires a loaded, compatible video model (for example a supported Wan checkpoint), matching component weights and a local vid_gen runtime. Adapter tests do not prove live model inference or low-end mobile feasibility.',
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
  'language-generation': 'local-neural-llm',
  memory: 'user-scoped-learning-memory',
  'art-direction': 'constructive-art-direction',
  'procedural-assets': 'procedural-game-assets',
  audio: 'offline-audio-synthesis',
  video: 'offline-video-animation',
  'neural-video-generation': 'local-video-inference',
  'image-generation': 'local-image-inference',
  'speech-to-text': 'speech-recognition',
  'text-to-speech': 'speech-synthesis',
  'computer-vision': 'computer-vision',
  'semantic-search': 'embedding-retrieval',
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
  const available = (capability.status === 'built-in' && capability.executionBoundary === 'in-process')
    || (capability.status === 'built-in' && capability.executionBoundary === 'app-process' && options.allowAppProcess === true)
    || (capability.status === 'optional-local-companion' && companionAllowed);

  let reason: string;
  if (capability.status === 'built-in' && capability.executionBoundary === 'in-process') {
    reason = 'Built-in in-process capability; no external service or network is required.';
  } else if (capability.status === 'built-in' && capability.executionBoundary === 'app-process' && !options.allowAppProcess) {
    reason = 'Available only in the QEngine app process; strict no-server mode keeps it disabled.';
  } else if (capability.status === 'built-in' && capability.executionBoundary === 'app-process') {
    reason = 'QEngine app-process capability explicitly allowed; deployment may still be remote.';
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
