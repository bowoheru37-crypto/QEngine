import type { QEngineAssetManifestV1 } from './assets';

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

export interface GeneratedGame {
  id?: string;
  title: string;
  dimension?: '2D' | '3D';
  genre: string;
  summary: string;
  controls: string[];
  announcerLine: string;
  assetManifest?: QEngineAssetManifestV1 | string[];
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
  assetManifest?: QEngineAssetManifestV1 | string[];
  isPublic: boolean;
}

export interface ScoreEntryDoc {
  id: string;
  gameId: string;
  playerId: string;
  playerName: string;
  score: number;
}
