import { GoogleGenAI, Type } from '@google/genai';
import { isGeminiAllowed } from './aiProvider.ts';

/**
 * Keep one SDK client per active credential and API surface.
 * The cache stores only the current key; rotating GEMINI_API_KEY replaces both
 * clients on the next getter call without requiring a process restart.
 *
 * Configuration is deliberately resolved lazily: importing this module must
 * remain safe when Gemini is not configured (for OpenAI-only deployments).
 */
let cachedApiKey: string | undefined;
let cachedAiClient: GoogleGenAI | undefined;
let cachedTtsClient: GoogleGenAI | undefined;

function getGeminiApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error('AI_PROVIDER_NOT_CONFIGURED');
  if (!isGeminiAllowed()) throw new Error('AI_PROVIDER_NOT_CONFIGURED');
  return apiKey;
}

function getClientsForActiveKey(apiKey: string): void {
  if (cachedApiKey === apiKey && cachedAiClient && cachedTtsClient) return;

  // Construct both clients before publishing the new cache entry. If either
  // constructor throws, the cache cannot become a mixed-key generation/TTS pair.
  const aiClient = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
        'X-QEngine-Client': 'QEngine-Game-Studio',
      },
    },
  });
  const ttsClient = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
        'X-QEngine-Client': 'QEngine-TTS',
      },
    },
  });

  cachedApiKey = apiKey;
  cachedAiClient = aiClient;
  cachedTtsClient = ttsClient;
}

export function getAiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  getClientsForActiveKey(apiKey);
  return cachedAiClient!;
}

export function getTtsClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  getClientsForActiveKey(apiKey);
  return cachedTtsClient!;
}

export const GAME_GENERATION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'Short catchy title of the generated game (max 60 chars).',
    },
    dimension: {
      type: Type.STRING,
      enum: ['2D', '3D'],
      description: 'Canonical renderer dimension. Use exactly 2D or 3D; describe 2.5D/isometric presentation in genre and summary until the backend contract supports a separate dimension value.',
    },
    genre: {
      type: Type.STRING,
      description: 'Primary game genre (e.g. 3D Space Combat, 3D Kart Racing, 3D Cyber Runner, Arcade Shooter, Platformer).',
    },
    summary: {
      type: Type.STRING,
      description: 'Concise 2-sentence gameplay objective and controls guide.',
    },
    controls: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Short list of desktop and mobile touch controls.',
    },
    announcerLine: {
      type: Type.STRING,
      description: 'Exciting 1-sentence voice intro line for the game announcer (max 160 chars).',
    },
    assetManifest: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'List of procedural 3D/2D game assets, materials, shaders, particle pools, and SFX buses generated.',
    },
    htmlGame: {
      type: Type.STRING,
      description:
        'Complete standalone playable HTML5 document (<!doctype html>...</html>) with inline CSS and JS. For 3D games: real-time 3D rendering (WebGL with depth test & directional lighting OR true 3D perspective camera projection with backface culling, face normals/shading, horizon/sky fog, and 3D particle bursts). Includes procedural audio SFX, TITLE_MENU/PLAYING/PAUSED/GAME_OVER state machine, DPR<=1.5, >=48px mobile touch controls, and window.parent.postMessage({type:"qengine-score",score}, "*").',
    },
    godotMainScene: {
      type: Type.STRING,
      description: 'Valid Godot 4.x scenes/main.tscn scene file. For 3D games: Node3D root with WorldEnvironment (ProceduralSkyMaterial + fog), DirectionalLight3D, Camera3D, CharacterBody3D/Node3D entities, and CanvasLayer touch HUD. References scripts/main.gd.',
    },
    godotMainScript: {
      type: Type.STRING,
      description: 'Complete Godot 4.x scripts/main.gd using Engine.max_fps = 60, Transform3D/Basis/Quaternion/AABB or Vector2 math, RandomNumberGenerator, object pooling, and Input/touch handling.',
    },
    godotAssetsScript: {
      type: Type.STRING,
      description: 'Godot 4.x scripts/assets.gd procedural 3D Mesh/StandardMaterial3D/palette/AudioStreamRandomizer factory.',
    },
    godotShader: {
      type: Type.STRING,
      description: 'Valid Godot 4.x shaders/mobile_fx.gdshader (shader_type spatial or canvas_item) optimized for GL Compatibility mobile devices.',
    },
    engineeringPrompt: {
      type: Type.STRING,
      description: 'Concise QEngine technical architecture note referencing matched engine/godot/ modules.',
    },
  },
  required: [
    'title',
    'dimension',
    'genre',
    'summary',
    'controls',
    'announcerLine',
    'assetManifest',
    'htmlGame',
    'godotMainScene',
    'godotMainScript',
    'godotAssetsScript',
    'godotShader',
    'engineeringPrompt',
  ],
};

export const BROWSER_GAME_GENERATION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: 'Short catchy title of the browser game.' },
    dimension: {
      type: Type.STRING,
      enum: ['2D', '3D'],
      description: 'Canonical renderer dimension. Use exactly 2D or 3D; describe 2.5D/isometric presentation in genre and summary.',
    },
    genre: { type: Type.STRING, description: 'Primary game genre.' },
    summary: { type: Type.STRING, description: 'Concise gameplay objective and controls guide.' },
    controls: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Desktop and mobile web controls.' },
    announcerLine: { type: Type.STRING, description: 'Short game intro line.' },
    assetManifest: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Browser game assets, materials, effects and audio.' },
    htmlGame: {
      type: Type.STRING,
      description: 'Complete standalone playable HTML5 document with inline CSS and JS. For 3D use real WebGL or true perspective 3D Canvas rendering. Include mobile touch and desktop controls, robust game state, responsive UI, safe storage, procedural audio and qengine-score postMessage. No external dependencies.'
    },
    engineeringPrompt: { type: Type.STRING, description: 'Concise browser game architecture and implementation notes.' },
  },
  required: ['title', 'dimension', 'genre', 'summary', 'controls', 'announcerLine', 'assetManifest', 'htmlGame', 'engineeringPrompt'],
};

export const BROWSER_GAME_REFINE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    summary: { type: Type.STRING },
    changeNotes: { type: Type.STRING, description: 'Short summary of browser game changes.' },
    htmlGame: { type: Type.STRING, description: 'Updated complete standalone playable HTML5 document.' },
  },
  required: ['title', 'summary', 'changeNotes', 'htmlGame'],
};

export const GAME_REFINE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    summary: { type: Type.STRING },
    changeNotes: {
      type: Type.STRING,
      description: 'Short summary of what changed in gameplay, assets, and Godot scripts.',
    },
    htmlGame: {
      type: Type.STRING,
      description: 'Updated complete standalone playable HTML5 document.',
    },
    godotMainScene: {
      type: Type.STRING,
      description: 'Updated Godot 4.x scenes/main.tscn.',
    },
    godotMainScript: {
      type: Type.STRING,
      description: 'Updated Godot 4.x scripts/main.gd.',
    },
  },
  required: ['title', 'summary', 'changeNotes', 'htmlGame', 'godotMainScene', 'godotMainScript'],
};

export const AI_ASSIST_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    recommendedDimension: {
      type: Type.STRING,
      enum: ['2D', '3D'],
      description: 'Recommended canonical renderer dimension: exactly 2D or 3D.',
    },
    prototypeHook: {
      type: Type.STRING,
      description: 'Concise 2-sentence playable gameplay prototype core loop & feel summary.',
    },
    sceneNodes: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Recommended Godot 4 / QEngine scene hierarchy nodes (e.g. Node3D/Main -> Camera3D, DirectionalLight3D, CanvasLayer/HUD).',
    },
    assetMetadata: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Procedural meshes, materials, mobile shaders, and Web Audio SFX metadata items.',
    },
    engineeringBrief: {
      type: Type.STRING,
      description: 'Ready-to-use concise prompt snippet combining controls, core loop, and mobile optimizations.',
    },
  },
  required: ['recommendedDimension', 'prototypeHook', 'sceneNodes', 'assetMetadata', 'engineeringBrief'],
};

