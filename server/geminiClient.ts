import { GoogleGenAI, Type } from '@google/genai';

export function getAiClient(): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function getTtsClient(): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export const GAME_GENERATION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'Short catchy title of the generated game (max 60 chars).',
    },
    genre: {
      type: Type.STRING,
      description: 'Primary game genre (e.g. Arcade Shooter, Platformer, Puzzle, Tower Defense, Survival).',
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
      description: 'List of procedural game assets generated (sprites, shaders, SFX cues, pools).',
    },
    htmlGame: {
      type: Type.STRING,
      description:
        'Complete standalone playable HTML5 document (<!doctype html>...</html>) with inline CSS and JS, procedural vector/pixel sprites, Web Audio SFX, TITLE_MENU/PLAYING/PAUSED/GAME_OVER state machine, low-end Android DPR cap (<=1.5), object pooling, >=44px mobile touch controls, and window.parent.postMessage({type:"qengine-score",score}, "*").',
    },
    godotMainScene: {
      type: Type.STRING,
      description: 'Valid Godot 4.x scenes/main.tscn scene file referencing scripts/main.gd.',
    },
    godotMainScript: {
      type: Type.STRING,
      description: 'Complete Godot 4.x scripts/main.gd using Engine.max_fps = 60, object pooling, Vector2 math, and touch/input handling.',
    },
    godotAssetsScript: {
      type: Type.STRING,
      description: 'Godot 4.x scripts/assets.gd procedural sprite/palette/audio-pitch generator helper.',
    },
    engineeringPrompt: {
      type: Type.STRING,
      description: 'Concise QEngine technical architecture note referencing matched engine/godot/ modules.',
    },
  },
  required: [
    'title',
    'genre',
    'summary',
    'controls',
    'announcerLine',
    'assetManifest',
    'htmlGame',
    'godotMainScene',
    'godotMainScript',
    'godotAssetsScript',
    'engineeringPrompt',
  ],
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
