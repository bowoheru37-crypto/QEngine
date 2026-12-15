import type { CloudGameDoc, GeneratedGame } from '../types/game';
import { ensureAssetProjectId } from './assetProjectIdentity';

const DEFAULT_GODOT_WEB_EXPORT_PRESET = `[preset.0]
name="Web"
platform="Web"
runnable=true
export_filter="all_resources"
`;

/**
 * Single canonical mapper converting a Firestore CloudGameDoc into a local
 * studio GeneratedGame while preserving project identity and legacy manifests.
 */
export function cloudDocToGeneratedGame(doc: CloudGameDoc): GeneratedGame {
  return {
    id: doc.id,
    projectId: ensureAssetProjectId(doc.projectId, doc.id),
    ownerId: doc.ownerId,
    ownerName: doc.ownerName,
    title: doc.title,
    genre: doc.genre,
    summary: doc.summary,
    controls: [],
    announcerLine: doc.announcerLine || '',
    assetManifest: Array.isArray(doc.assetManifest) ? doc.assetManifest : undefined,
    htmlGame: doc.htmlGame,
    godotProject: doc.godotProject,
    godotMainScene: doc.godotMainScene,
    godotMainScript: doc.godotMainScript,
    godotAssetsScript: doc.godotAssetsScript || '',
    godotShader: doc.godotShader || '',
    godotExportPreset: doc.godotExportPreset || DEFAULT_GODOT_WEB_EXPORT_PRESET,
    dimension: doc.dimension || '2D',
    engineeringPrompt: '',
    godotModules: doc.godotModules || [],
    promptUsed: doc.prompt,
    isPublic: doc.isPublic,
  };
}
