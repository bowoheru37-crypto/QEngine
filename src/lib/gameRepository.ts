import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import { ensureAssetProjectId } from './assetProjectIdentity';
import type { UserEngineSettings } from './engineArchitecture';
import type { CloudGameDoc, GeneratedGame, ScoreEntryDoc } from '../types/game';

const MAX_CLOUD_DOCUMENT_BYTES = 950 * 1024;
const MAX_SCORE_CACHE_ENTRIES = 64;
const bestScoreSessionCache = new Map<string, { score: number; exists: boolean }>();

function setBestScoreCache(key: string, entry: { score: number; exists: boolean }): void {
  if (bestScoreSessionCache.has(key)) bestScoreSessionCache.delete(key);
  bestScoreSessionCache.set(key, entry);
  if (bestScoreSessionCache.size > MAX_SCORE_CACHE_ENTRIES) {
    const oldest = bestScoreSessionCache.keys().next().value;
    if (oldest !== undefined) bestScoreSessionCache.delete(oldest);
  }
}

function getDocTimestampSeconds(raw: unknown): number {
  if (!raw || typeof raw !== 'object') return 0;
  const ts = raw as { seconds?: unknown; toMillis?: () => number };
  if (typeof ts.toMillis === 'function') return ts.toMillis() / 1000;
  return typeof ts.seconds === 'number' ? ts.seconds : 0;
}

function sortGamesNewestFirst(docs: CloudGameDoc[]): CloudGameDoc[] {
  return [...docs].sort((a, b) => {
    const bSec = getDocTimestampSeconds((b as CloudGameDoc & { updatedAt?: unknown }).updatedAt);
    const aSec = getDocTimestampSeconds((a as CloudGameDoc & { updatedAt?: unknown }).updatedAt);
    return bSec - aSec;
  });
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 120) || `game-${Date.now()}`;
}

function assertDocumentByteBudget(payload: Record<string, unknown>): void {
  const byteLength = new TextEncoder().encode(JSON.stringify(payload)).byteLength;
  if (byteLength > MAX_CLOUD_DOCUMENT_BYTES) {
    throw new Error(
      `Ukuran paket game (${Math.round(byteLength / 1024)} KB) melebihi batas dokumen Cloud Firestore (950 KB).`
    );
  }
}

export async function saveGameToCloud(
  game: GeneratedGame,
  isPublic: boolean
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan login dengan Google terlebih dahulu untuk menyimpan game ke Cloud.');
  }
  if (!user.emailVerified) {
    throw new Error('Akun Google perlu verifikasi email sebelum dapat menulis ke Cloud Firestore.');
  }

  const isExistingOwned = Boolean(game.id && game.ownerId === user.uid && !game.id.startsWith('starter-'));
  const gameId = sanitizeId(
    isExistingOwned && game.id ? game.id : `q-${user.uid.slice(0, 8)}-${Date.now()}`
  );
  const path = `games/${gameId}`;
  const docRef = doc(db, 'games', gameId);

  const strippedHtml = game.htmlGame.replace(
    /<!--\s*QENGINE_BUNDLED_ASSETS_START\s*-->[\s\S]*?<!--\s*QENGINE_BUNDLED_ASSETS_END\s*-->\n?/g,
    ''
  );
  if (strippedHtml.length > 180000) {
    throw new Error(
      `Ukuran htmlGame (${Math.round(strippedHtml.length / 1024)} KB) melebihi batas Cloud Firestore 180 KB.`
    );
  }

  const mutableFields = {
    projectId: ensureAssetProjectId(game.projectId, gameId),
    title: (game.title || 'QEngine Game').slice(0, 120),
    prompt: (game.promptUsed || game.title || 'Custom game').slice(0, 2000),
    genre: (game.genre || 'Arcade').slice(0, 60),
    summary: (game.summary || 'Playable QEngine game').slice(0, 1000),
    htmlGame: strippedHtml,
    godotProject: (game.godotProject || '; browser-only').slice(0, 20000),
    godotMainScene: (game.godotMainScene || '[gd_scene format=3]').slice(0, 40000),
    godotMainScript: (game.godotMainScript || 'extends Node').slice(0, 80000),
    godotAssetsScript: (game.godotAssetsScript || '').slice(0, 30000),
    godotShader: (game.godotShader || '').slice(0, 20000),
    godotExportPreset: (game.godotExportPreset || '').slice(0, 10000),
    dimension: (game.dimension === '3D' ? '3D' : '2D') as '2D' | '3D',
    godotModules: (game.godotModules || [])
      .filter((m) => m.startsWith('engine/godot/') && !m.includes('..'))
      .slice(0, 16)
      .map((m) => m.slice(0, 160)),
    announcerLine: (game.announcerLine || '').slice(0, 400),
    ...(Array.isArray(game.assetManifest)
      ? { assetManifest: game.assetManifest.slice(0, 200).map((entry) => String(entry).slice(0, 240)) }
      : {}),
    isPublic,
  };

  assertDocumentByteBudget(mutableFields);

  try {
    if (isExistingOwned) {
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists() && existingSnap.data()?.ownerId === user.uid) {
        await updateDoc(docRef, {
          ...mutableFields,
          updatedAt: serverTimestamp(),
        });
        return gameId;
      }
    }

    await setDoc(docRef, {
      ownerId: user.uid,
      ownerName: (user.displayName || user.email?.split('@')[0] || 'Creator').slice(0, 80),
      ...mutableFields,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return gameId;
  } catch (error) {
    handleFirestoreError(
      error,
      isExistingOwned ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function fetchPublicArcadeGames(): Promise<CloudGameDoc[]> {
  try {
    const q = query(
      collection(db, 'games'),
      where('isPublic', '==', true),
      limit(20)
    );
    const snap = await getDocs(q);
    const docs = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CloudGameDoc, 'id'>),
    }));
    return sortGamesNewestFirst(docs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'games');
  }
}

export async function fetchMyCloudGames(): Promise<CloudGameDoc[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const q = query(
      collection(db, 'games'),
      where('ownerId', '==', uid),
      limit(24)
    );
    const snap = await getDocs(q);
    const docs = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CloudGameDoc, 'id'>),
    }));
    return sortGamesNewestFirst(docs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'games');
  }
}

export async function deleteCloudGame(gameId: string): Promise<void> {
  const path = `games/${gameId}`;
  try {
    await deleteDoc(doc(db, 'games', gameId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateCloudGameVisibility(gameId: string, isPublic: boolean): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Silakan login dengan akun Google terverifikasi terlebih dahulu.');
  }
  const path = `games/${gameId}`;
  try {
    await updateDoc(doc(db, 'games', gameId), {
      isPublic,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitGameScore(gameId: string, score: number): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !gameId || gameId.startsWith('starter-')) return;

  const cleanScore = Math.max(0, Math.min(1000000000, Math.floor(score)));
  const cacheKey = `${gameId}:${user.uid}`;
  const cached = bestScoreSessionCache.get(cacheKey);
  if (cached && cached.score >= cleanScore) return;

  const path = `games/${gameId}/scores/${user.uid}`;
  const scoreRef = doc(db, 'games', gameId, 'scores', user.uid);
  try {
    let exists = cached?.exists ?? false;
    if (!cached) {
      const existingSnap = await getDoc(scoreRef);
      exists = existingSnap.exists();
      const prevBest = exists ? Number(existingSnap.data()?.score || 0) : -1;
      setBestScoreCache(cacheKey, { score: prevBest, exists });
      if (prevBest >= cleanScore) return;
    }

    const payload = {
      playerName: (user.displayName || user.email?.split('@')[0] || 'Player').slice(0, 80),
      score: cleanScore,
      updatedAt: serverTimestamp(),
    };

    if (exists) {
      await updateDoc(scoreRef, payload);
    } else {
      await setDoc(scoreRef, {
        gameId,
        playerId: user.uid,
        ...payload,
      });
    }
    setBestScoreCache(cacheKey, { score: cleanScore, exists: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchGameLeaderboard(gameId: string): Promise<ScoreEntryDoc[]> {
  if (!gameId || gameId.startsWith('starter-')) return [];
  const path = `games/${gameId}/scores`;
  try {
    const q = query(
      collection(db, 'games', gameId, 'scores'),
      orderBy('score', 'desc'),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ScoreEntryDoc, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadUserEngineSettings(): Promise<UserEngineSettings | null> {
  const user = auth.currentUser;
  if (!user) return null;
  const path = `userSettings/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'userSettings', user.uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      qualityPreset:
        d.qualityPreset === 'mid-mobile' || d.qualityPreset === 'desktop-ultra'
          ? d.qualityPreset
          : 'low-entry-android',
      reducedMotion: Boolean(d.reducedMotion),
      colorBlindMode:
        d.colorBlindMode === 'protanopia' ||
        d.colorBlindMode === 'deuteranopia' ||
        d.colorBlindMode === 'tritanopia'
          ? d.colorBlindMode
          : 'none',
      highContrast: Boolean(d.highContrast),
      targetFps: d.targetFps === 30 ? 30 : 60,
      telemetryOptIn: d.telemetryOptIn !== false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserEngineSettings(settings: UserEngineSettings): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Silakan login dengan akun Google terverifikasi untuk menyinkronkan profil QEngine.');
  }
  const path = `userSettings/${user.uid}`;
  const docRef = doc(db, 'userSettings', user.uid);
  const cleanPayload = {
    qualityPreset: settings.qualityPreset,
    reducedMotion: Boolean(settings.reducedMotion),
    colorBlindMode: settings.colorBlindMode,
    highContrast: Boolean(settings.highContrast),
    targetFps: settings.targetFps === 30 ? 30 : 60,
    telemetryOptIn: Boolean(settings.telemetryOptIn),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(docRef, cleanPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
