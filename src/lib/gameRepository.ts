import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import type { CloudGameDoc, GeneratedGame, ScoreEntryDoc } from '../types/game';
import { assertAssetManifestCloudSafe } from './assetPipeline';

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 120) || `game-${Date.now()}`;
}

export async function saveGameToCloud(
  game: GeneratedGame,
  isPublic: boolean
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan login dengan Google terlebih dahulu untuk menyimpan game ke Cloud.');
  }

  const gameId = sanitizeId(
    game.id && game.ownerId === user.uid ? game.id : `q-${user.uid.slice(0, 8)}-${Date.now()}`
  );
  const path = `games/${gameId}`;
  const assetManifest = game.assetManifest || [];
  assertAssetManifestCloudSafe(assetManifest);

  const payload = {
    ownerId: user.uid,
    ownerName: (user.displayName || user.email?.split('@')[0] || 'Creator').slice(0, 80),
    title: game.title.slice(0, 120),
    prompt: (game.promptUsed || game.title).slice(0, 2000),
    genre: game.genre.slice(0, 60),
    summary: game.summary.slice(0, 1000),
    htmlGame: game.htmlGame.slice(0, 180000),
    godotProject: game.godotProject.slice(0, 20000),
    godotMainScene: game.godotMainScene.slice(0, 40000),
    godotMainScript: game.godotMainScript.slice(0, 80000),
    godotAssetsScript: (game.godotAssetsScript || '').slice(0, 30000),
    godotShader: (game.godotShader || '').slice(0, 20000),
    godotExportPreset: (game.godotExportPreset || '').slice(0, 10000),
    dimension: game.dimension || '2D',
    godotModules: game.godotModules.slice(0, 16).map((m) => m.slice(0, 160)),
    announcerLine: (game.announcerLine || '').slice(0, 400),
    assetManifest,
    isPublic,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'games', gameId), payload);
    return gameId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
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
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CloudGameDoc, 'id'>),
    }));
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
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CloudGameDoc, 'id'>),
    }));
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

export async function submitGameScore(gameId: string, score: number): Promise<void> {
  const user = auth.currentUser;
  if (!user || !gameId || gameId.startsWith('starter-')) return;

  const cleanScore = Math.max(0, Math.min(1000000000, Math.floor(score)));
  const path = `games/${gameId}/scores/${user.uid}`;
  try {
    await setDoc(doc(db, 'games', gameId, 'scores', user.uid), {
      gameId,
      playerId: user.uid,
      playerName: (user.displayName || 'Player').slice(0, 80),
      score: cleanScore,
      updatedAt: serverTimestamp(),
    });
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
