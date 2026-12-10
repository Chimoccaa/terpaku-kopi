export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId: string;
}

export interface FirebaseEnvInput {
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_AUTH_DOMAIN?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_STORAGE_BUCKET?: string;
  VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  VITE_FIREBASE_APP_ID?: string;
  VITE_FIREBASE_FIRESTORE_DATABASE_ID?: string;
}

function clean(val: string | undefined): string {
  return (val || '').trim();
}

/**
 * Resolves Firebase web configuration without mixing fields across two different
 * Firebase projects. If `VITE_FIREBASE_PROJECT_ID` points to a different project
 * than `appletConfig.projectId`, fields omitted from env will NOT fall back to
 * the other project's `appletConfig` (in particular `firestoreDatabaseId` defaults
 * to `(default)` instead of inheriting the provisioned project's named database ID).
 */
export function resolveClientFirebaseConfig(
  env: FirebaseEnvInput,
  appletConfig: Partial<FirebaseClientConfig>
): FirebaseClientConfig {
  const envProjectId = clean(env.VITE_FIREBASE_PROJECT_ID);
  const fallbackProjectId = clean(appletConfig.projectId);
  const usesCustomProject =
    envProjectId.length > 0 && envProjectId !== fallbackProjectId;

  const pick = (envVal: string | undefined, fallbackVal: string | undefined, defaultVal = ''): string => {
    const trimmed = clean(envVal);
    if (trimmed.length > 0) return trimmed;
    if (!usesCustomProject) {
      const fb = clean(fallbackVal);
      if (fb.length > 0) return fb;
    }
    return defaultVal;
  };

  const projectId = envProjectId || fallbackProjectId;

  return {
    apiKey: pick(env.VITE_FIREBASE_API_KEY, appletConfig.apiKey),
    authDomain: pick(
      env.VITE_FIREBASE_AUTH_DOMAIN,
      appletConfig.authDomain,
      projectId ? `${projectId}.firebaseapp.com` : ''
    ),
    projectId,
    storageBucket: pick(
      env.VITE_FIREBASE_STORAGE_BUCKET,
      appletConfig.storageBucket,
      projectId ? `${projectId}.firebasestorage.app` : ''
    ),
    messagingSenderId: pick(
      env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appletConfig.messagingSenderId
    ),
    appId: pick(env.VITE_FIREBASE_APP_ID, appletConfig.appId),
    firestoreDatabaseId: pick(
      env.VITE_FIREBASE_FIRESTORE_DATABASE_ID,
      appletConfig.firestoreDatabaseId,
      '(default)'
    ),
  };
}
