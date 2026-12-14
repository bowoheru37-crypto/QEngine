import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';

const projectId = 'demo-qengine-firestore-rules';
const validModules = [
  'engine/godot/core/math/transform_3d.h',
  'engine/godot/core/math/quaternion.h'
];
let testEnv;

function gameData(ownerId = 'alice', isPublic = false, godotModules = validModules) {
  return {
    ownerId,
    projectId: 'project_0123456789abcdef0123456789abcdef',
    ownerName: ownerId === 'alice' ? 'Alice' : 'Bob',
    title: 'Rules fixture',
    prompt: 'A deterministic game fixture',
    genre: 'Arcade',
    summary: 'Rules emulator fixture',
    htmlGame: '<html><script>void 0;</script></html>',
    godotProject: '[application]\\nconfig/name="Fixture"',
    godotMainScene: '[gd_scene format=3]\\n[node name="Main" type="Node3D"]',
    godotMainScript: 'extends Node3D\\nfunc _ready():\\n    pass',
    godotModules,
    announcerLine: 'Ready',
    isPublic,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
}

before(async () => {
  const rules = await readFile(new URL('../firestore.rules', import.meta.url), 'utf8');
  testEnv = await initializeTestEnvironment({ projectId, firestore: { rules } });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

after(async () => {
  await testEnv.cleanup();
});

test('default deny blocks anonymous and unverified game writes', async () => {
  const anonymousDb = testEnv.unauthenticatedContext().firestore();
  const unverifiedDb = testEnv.authenticatedContext('alice', { email_verified: false }).firestore();
  await assertFails(setDoc(doc(anonymousDb, 'games', 'anonymous-game'), gameData()));
  await assertFails(setDoc(doc(unverifiedDb, 'games', 'unverified-game'), gameData()));
});

test('verified owner can create, update and delete a private game; other users cannot read or modify it', async () => {
  const aliceDb = testEnv.authenticatedContext('alice', { email_verified: true }).firestore();
  const bobDb = testEnv.authenticatedContext('bob', { email_verified: true }).firestore();
  const gameRef = doc(aliceDb, 'games', 'private-game');

  await assertSucceeds(setDoc(gameRef, gameData('alice', false)));
  await assertSucceeds(getDoc(gameRef));
  await assertFails(getDoc(doc(bobDb, 'games', 'private-game')));
  await assertFails(updateDoc(doc(bobDb, 'games', 'private-game'), {
    title: 'Unauthorized edit',
    updatedAt: serverTimestamp()
  }));
  await assertSucceeds(updateDoc(gameRef, {
    title: 'Owner update',
    updatedAt: serverTimestamp()
  }));
  await assertSucceeds(deleteDoc(gameRef));
});

test('legacy games can acquire one stable project ID but cannot change it later', async () => {
  const aliceDb = testEnv.authenticatedContext('alice', { email_verified: true }).firestore();
  const legacy = gameData('alice', false);
  delete legacy.projectId;
  const legacyRef = doc(aliceDb, 'games', 'legacy-project-id');
  await assertSucceeds(setDoc(legacyRef, legacy));

  const projectId = 'project_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
  await assertSucceeds(updateDoc(legacyRef, { projectId, updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(legacyRef, { title: 'Updated without changing project identity', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(legacyRef, {
    projectId: 'project_bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    updatedAt: serverTimestamp()
  }));
  await assertFails(updateDoc(legacyRef, {
    projectId: 'invalid-project-id',
    updatedAt: serverTimestamp()
  }));
});

test('public games are readable anonymously and verified players can only write their own score', async () => {
  const aliceDb = testEnv.authenticatedContext('alice', { email_verified: true }).firestore();
  const bobDb = testEnv.authenticatedContext('bob', { email_verified: true }).firestore();
  const anonymousDb = testEnv.unauthenticatedContext().firestore();

  await assertSucceeds(setDoc(doc(aliceDb, 'games', 'public-game'), gameData('alice', true)));
  const publicGame = await assertSucceeds(getDoc(doc(anonymousDb, 'games', 'public-game')));
  assert.equal(publicGame.data().isPublic, true);

  await assertSucceeds(setDoc(doc(bobDb, 'games', 'public-game', 'scores', 'bob'), {
    gameId: 'public-game',
    playerId: 'bob',
    playerName: 'Bob',
    score: 135,
    updatedAt: serverTimestamp()
  }));
  await assertFails(setDoc(doc(bobDb, 'games', 'public-game', 'scores', 'alice'), {
    gameId: 'public-game',
    playerId: 'alice',
    playerName: 'Alice',
    score: 999,
    updatedAt: serverTimestamp()
  }));
});

test('every Godot module entry must be a bounded engine path without traversal', async () => {
  const aliceDb = testEnv.authenticatedContext('alice', { email_verified: true }).firestore();
  await assertSucceeds(setDoc(doc(aliceDb, 'games', 'valid-modules'), gameData()));
  await assertFails(setDoc(doc(aliceDb, 'games', 'traversal-module'), gameData('alice', false, [
    validModules[0],
    'engine/godot/../../secrets.json'
  ])));
  await assertFails(setDoc(doc(aliceDb, 'games', 'non-string-module'), gameData('alice', false, [
    validModules[0],
    42
  ])));
  await assertFails(setDoc(doc(aliceDb, 'games', 'wrong-root-module'), gameData('alice', false, [
    'outside/repository/file.h'
  ])));
  await assertFails(setDoc(doc(aliceDb, 'games', 'too-many-modules'), gameData('alice', false,
    Array.from({ length: 17 }, (_, index) => validModules[index % validModules.length])
  )));
});

test('userSettings allows owner read/write and blocks cross-user access or invalid enums', async () => {
  const aliceDb = testEnv.authenticatedContext('alice', { email_verified: true }).firestore();
  const bobDb = testEnv.authenticatedContext('bob', { email_verified: true }).firestore();

  const aliceSettingsRef = doc(aliceDb, 'userSettings', 'alice');
  await assertSucceeds(setDoc(aliceSettingsRef, {
    qualityPreset: 'low-entry-android',
    reducedMotion: false,
    colorBlindMode: 'none',
    highContrast: false,
    targetFps: 60,
    telemetryOptIn: true,
    updatedAt: serverTimestamp(),
  }));

  await assertSucceeds(getDoc(aliceSettingsRef));
  await assertFails(getDoc(doc(bobDb, 'userSettings', 'alice')));
  await assertFails(setDoc(doc(bobDb, 'userSettings', 'alice'), {
    qualityPreset: 'desktop-ultra',
    reducedMotion: true,
    colorBlindMode: 'none',
    highContrast: false,
    targetFps: 60,
    telemetryOptIn: false,
    updatedAt: serverTimestamp(),
  }));

  await assertFails(setDoc(doc(aliceDb, 'userSettings', 'alice'), {
    qualityPreset: 'invalid-preset',
    reducedMotion: false,
    colorBlindMode: 'none',
    highContrast: false,
    targetFps: 60,
    telemetryOptIn: true,
    updatedAt: serverTimestamp(),
  }));
});
