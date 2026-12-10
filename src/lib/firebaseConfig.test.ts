import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveClientFirebaseConfig } from './firebaseConfig.ts';

const APPLET_FALLBACK = {
  projectId: 'natural-fastness-fg33w',
  appId: '1:843464740055:web:f3c1e3fad89e3267047492',
  apiKey: 'fallback-key',
  authDomain: 'natural-fastness-fg33w.firebaseapp.com',
  firestoreDatabaseId: 'ai-studio-terpakukopicoffe-747cef73-d159-4846-b692-7c2e03ab8c3e',
  storageBucket: 'natural-fastness-fg33w.firebasestorage.app',
  messagingSenderId: '843464740055',
};

test('uses appletConfig defaults when no env project override is present', () => {
  const cfg = resolveClientFirebaseConfig({}, APPLET_FALLBACK);
  assert.equal(cfg.projectId, 'natural-fastness-fg33w');
  assert.equal(
    cfg.firestoreDatabaseId,
    'ai-studio-terpakukopicoffe-747cef73-d159-4846-b692-7c2e03ab8c3e'
  );
  assert.equal(cfg.apiKey, 'fallback-key');
});

test('defaults firestoreDatabaseId to (default) when VITE_FIREBASE_PROJECT_ID overrides project without database ID', () => {
  const cfg = resolveClientFirebaseConfig(
    {
      VITE_FIREBASE_PROJECT_ID: 'terpaku-kopi',
      VITE_FIREBASE_API_KEY: 'custom-key',
    },
    APPLET_FALLBACK
  );
  assert.equal(cfg.projectId, 'terpaku-kopi');
  assert.equal(cfg.firestoreDatabaseId, '(default)');
  assert.equal(cfg.apiKey, 'custom-key');
  assert.equal(cfg.authDomain, 'terpaku-kopi.firebaseapp.com');
  assert.equal(cfg.storageBucket, 'terpaku-kopi.firebasestorage.app');
});

test('honors explicit VITE_FIREBASE_FIRESTORE_DATABASE_ID when provided with custom project', () => {
  const cfg = resolveClientFirebaseConfig(
    {
      VITE_FIREBASE_PROJECT_ID: 'terpaku-kopi',
      VITE_FIREBASE_FIRESTORE_DATABASE_ID: 'prod-db',
    },
    APPLET_FALLBACK
  );
  assert.equal(cfg.projectId, 'terpaku-kopi');
  assert.equal(cfg.firestoreDatabaseId, 'prod-db');
});
