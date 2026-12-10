import fs from 'node:fs';
import path from 'node:path';

export interface ServerFirebaseConfig {
  projectId: string;
  firestoreDatabaseId: string;
  storageBucket: string;
  apiKey: string;
}

function readAppletConfigFallback(): Partial<ServerFirebaseConfig> {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return {};
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as Record<string, unknown>;
    return {
      projectId: typeof parsed.projectId === 'string' ? parsed.projectId : '',
      firestoreDatabaseId:
        typeof parsed.firestoreDatabaseId === 'string'
          ? parsed.firestoreDatabaseId
          : '',
      storageBucket:
        typeof parsed.storageBucket === 'string' ? parsed.storageBucket : '',
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
    };
  } catch {
    return {};
  }
}

export function getServerFirebaseConfig(): ServerFirebaseConfig {
  const fallback = readAppletConfigFallback();

  const envProjectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    ''
  ).trim();
  const usesCustomProject =
    envProjectId.length > 0 && envProjectId !== (fallback.projectId || '').trim();

  const projectId = envProjectId || (fallback.projectId || '').trim();

  const firestoreDatabaseId = (
    process.env.FIREBASE_FIRESTORE_DATABASE_ID ||
    process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
    (usesCustomProject ? '(default)' : fallback.firestoreDatabaseId) ||
    '(default)'
  ).trim();

  const storageBucket = (
    process.env.FIREBASE_STORAGE_BUCKET ||
    process.env.VITE_FIREBASE_STORAGE_BUCKET ||
    (usesCustomProject
      ? projectId
        ? `${projectId}.firebasestorage.app`
        : ''
      : fallback.storageBucket) ||
    ''
  ).trim();

  const apiKey = (
    process.env.FIREBASE_API_KEY ||
    process.env.VITE_FIREBASE_API_KEY ||
    (usesCustomProject ? '' : fallback.apiKey) ||
    ''
  ).trim();

  return {
    projectId,
    firestoreDatabaseId,
    storageBucket,
    apiKey,
  };
}

/**
 * Calls the Firestore v1 REST API using an end-user Firebase ID token
 * (`Authorization: Bearer <idToken>`) so Firestore Security Rules remain
 * enforced without requiring server-side Admin SDK IAM keys.
 */
export async function firestoreRestRequest(
  documentPath: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    bearerToken?: string | null;
    body?: unknown;
  } = {}
): Promise<Response> {
  const cfg = getServerFirebaseConfig();
  if (!cfg.projectId) {
    throw new Error(
      'FIREBASE_PROJECT_ID belum dikonfigurasi pada environment variables.'
    );
  }

  const cleanPath = documentPath.replace(/^\/+/, '');
  const dbId = encodeURIComponent(cfg.firestoreDatabaseId || '(default)');
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${dbId}/documents/${cleanPath}`;

  const url = cfg.apiKey
    ? `${baseUrl}?key=${encodeURIComponent(cfg.apiKey)}`
    : baseUrl;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.bearerToken) {
    headers.Authorization = `Bearer ${options.bearerToken}`;
  }

  return fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}
