import express, { type Request, type Response, type Router } from 'express';
import { firestoreRestRequest, getServerFirebaseConfig } from './firebase.ts';

function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || typeof auth !== 'string') return null;
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export function createApiRouter(): Router {
  const router = express.Router();

  // Healthcheck (verifies Firebase environment configuration without exposing secrets)
  router.get('/health', (_req: Request, res: Response) => {
    const cfg = getServerFirebaseConfig();
    if (!cfg.projectId) {
      res.status(503).json({
        ok: false,
        provider: 'firebase',
        error:
          'FIREBASE_PROJECT_ID belum dikonfigurasi di .env atau Environment Variables Vercel.',
      });
      return;
    }

    res.json({
      ok: true,
      provider: 'firebase',
      projectId: cfg.projectId,
      databaseId: cfg.firestoreDatabaseId,
      storageConfigured: Boolean(cfg.storageBucket),
    });
  });

  // Optional REST proxy check for public shop profile via Firestore REST API
  router.get('/profile-status', async (_req: Request, res: Response) => {
    try {
      const restRes = await firestoreRestRequest('shop_profiles/main');
      if (restRes.status === 404) {
        res.json({ exists: false });
        return;
      }
      if (!restRes.ok) {
        res.status(restRes.status).json({ error: 'Gagal memeriksa profil Firestore.' });
        return;
      }
      res.json({ exists: true });
    } catch (err) {
      res.status(503).json({
        error:
          err instanceof Error
            ? err.message
            : 'Gagal terhubung ke layanan Firebase.',
      });
    }
  });

  // Forward authenticated Firebase ID Token to verify caller access on protected paths
  router.get('/admin/session-check', async (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Token Firebase Auth wajib disertakan.' });
      return;
    }
    try {
      const restRes = await firestoreRestRequest('orders?pageSize=1', {
        bearerToken: token,
      });
      if (restRes.status === 401 || restRes.status === 403) {
        res.status(403).json({ error: 'Akun tidak memiliki hak akses Admin.' });
        return;
      }
      res.json({ ok: restRes.ok });
    } catch (err) {
      res.status(503).json({
        error:
          err instanceof Error
            ? err.message
            : 'Gagal memverifikasi sesi ke Firestore.',
      });
    }
  });

  return router;
}
