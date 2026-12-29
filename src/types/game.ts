export interface GodotSubsystem {
  id: string;
  name: string;
  category: string;
  summary: string;
  files: string[];
  symbols: string[];
  godotApiHints: string[];
}

export interface GodotEcosystemStats {
  rootPath: string;
  available: boolean;
  totalFiles: number;
  headerFiles: number;
  cppFiles: number;
  glslShaders: number;
  editorIcons: number;
  subsystems: GodotSubsystem[];
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface AgentProgressStep {
  id: string;
  status: 'active' | 'done';
  label: string;
  detail?: string;
  files?: string[];
  sources?: GroundingSource[];
}

export type GameAssetRole =
  | 'sprite'
  | 'spritesheet'
  | 'atlas'
  | 'model-3d'
  | 'audio'
  | 'video'
  | 'midi';

export type GameAssetFormat =
  | 'png'
  | 'jpeg'
  | 'webp'
  | 'gif'
  | 'svg'
  | 'atlas-json'
  | 'atlas-txt'
  | 'glb'
  | 'gltf'
  | 'fbx'
  | 'ogg'
  | 'webm'
  | 'mp4'
  | 'mp3'
  | 'aac'
  | 'midi'
  | 'wav';

export interface GameAssetAtlasFrame {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GameAssetModelSummary {
  format: 'GLB' | 'glTF' | 'FBX';
  version?: string;
  meshCount: number;
  materialCount: number;
  animationCount: number;
  nodeNames: string[];
  materialNames: string[];
  warnings: string[];
}

export interface GameAssetAnimationSummary {
  frameCount: number;
  animated: boolean;
  durationMs: number;
  loopCount: number | null;
}

export interface GameAssetVideoSummary {
  container: 'webm' | 'mp4';
  brand?: string;
  videoCodec?: string;
  audioCodec?: string;
  hasVideoTrack: boolean;
}

/** [startSec, midiNote, durationSec, velocity0to1] */
export type MidiNoteTuple = [number, number, number, number];

export interface GameAssetMidiSummary {
  format: number;
  trackCount: number;
  ticksPerQuarterNote: number;
  bpm: number;
  noteCount: number;
  durationSec: number;
  trackNames: string[];
  noteRange: [number, number];
  events: MidiNoteTuple[];
}

export interface BundledGameAsset {
  id: string;
  name: string;
  role: GameAssetRole;
  format: GameAssetFormat;
  mimeType: string;
  byteLength: number;
  dataUrl: string;
  godotPath: string;
  summary: string;
  width?: number;
  height?: number;
  cols?: number;
  rows?: number;
  atlasFrames?: GameAssetAtlasFrame[];
  modelInfo?: GameAssetModelSummary;
  midiInfo?: GameAssetMidiSummary;
  animationInfo?: GameAssetAnimationSummary;
  videoInfo?: GameAssetVideoSummary;
  durationSec?: number;
}

export interface GeneratedGame {
  id?: string;
  /** Stable local namespace for project assets; independent of the Cloud document ID. */
  projectId?: string;
  title: string;
  dimension?: '2D' | '3D';
  genre: string;
  summary: string;
  controls: string[];
  announcerLine: string;
  assetManifest?: string[];
  bundledAssets?: BundledGameAsset[];
  htmlGame: string;
  godotProject: string;
  godotMainScene: string;
  godotMainScript: string;
  godotAssetsScript?: string;
  godotShader?: string;
  godotExportPreset: string;
  engineeringPrompt: string;
  godotModules: string[];
  promptUsed: string;
  isPublic?: boolean;
  ownerId?: string;
  ownerName?: string;
}

export interface CloudGameDoc {
  id: string;
  /** Optional for legacy Cloud documents; migrated to a stable value on the next owner save. */
  projectId?: string;
  ownerId: string;
  ownerName: string;
  title: string;
  prompt: string;
  genre: string;
  summary: string;
  htmlGame: string;
  godotProject: string;
  godotMainScene: string;
  godotMainScript: string;
  godotAssetsScript?: string;
  godotShader?: string;
  godotExportPreset?: string;
  dimension?: '2D' | '3D';
  godotModules: string[];
  announcerLine: string;
  /** Legacy filename references retained until project graph migration resolves them. */
  assetManifest?: string[];
  isPublic: boolean;
}

export interface ScoreEntryDoc {
  id: string;
  gameId: string;
  playerId: string;
  playerName: string;
  score: number;
}
