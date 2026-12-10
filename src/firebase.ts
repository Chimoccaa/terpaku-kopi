import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import appletConfig from '../firebase-applet-config.json';
import { resolveClientFirebaseConfig } from './lib/firebaseConfig.ts';

export const resolvedFirebaseConfig = resolveClientFirebaseConfig(
  {
    VITE_FIREBASE_API_KEY: import.meta.env.VITE_FIREBASE_API_KEY,
    VITE_FIREBASE_AUTH_DOMAIN: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    VITE_FIREBASE_PROJECT_ID: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    VITE_FIREBASE_STORAGE_BUCKET: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    VITE_FIREBASE_MESSAGING_SENDER_ID:
      import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    VITE_FIREBASE_APP_ID: import.meta.env.VITE_FIREBASE_APP_ID,
    VITE_FIREBASE_FIRESTORE_DATABASE_ID:
      import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID,
  },
  appletConfig
);

export const app = getApps().length
  ? getApp()
  : initializeApp(resolvedFirebaseConfig);

const databaseId = resolvedFirebaseConfig.firestoreDatabaseId || '(default)';

// CRITICAL: Always pass resolvedFirebaseConfig.firestoreDatabaseId (never default to '(default)' when
// using the provisioned named database). Use experimentalForceLongPolling in browsers so proxied/iframe
// hosts do not fail with "client is offline" due to buffered WebChannel persistent streams.
export const db: Firestore = (() => {
  if (typeof window === 'undefined') {
    return getFirestore(app, databaseId);
  }
  try {
    return initializeFirestore(
      app,
      { experimentalForceLongPolling: true },
      databaseId
    );
  } catch {
    return getFirestore(app, databaseId);
  }
})();

export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

async function testConnection() {
  const probe = () => getDocFromServer(doc(db, 'test', 'connection'));
  try {
    await probe();
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      try {
        await probe();
        return;
      } catch (retryError) {
        if (
          retryError instanceof Error &&
          retryError.message.includes('the client is offline')
        ) {
          console.error('Please check your Firebase configuration.');
        }
      }
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}
