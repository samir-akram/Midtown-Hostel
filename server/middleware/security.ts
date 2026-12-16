import type { Request, Response, NextFunction } from 'express';
import { initializeApp, getApps, getApp, cert } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import rateLimit from 'express-rate-limit';
// Vercel runs this file as ESM on Node, which refuses a bare JSON import without an
// import attribute: without it the function dies at load with
// ERR_IMPORT_ATTRIBUTE_MISSING before Express ever handles a request.
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

function adminCredential() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) return undefined;
  try {
    return cert(JSON.parse(raw));
  } catch {
    // A malformed service account must not silently fall back to no credentials: that
    // would turn every authenticated route into a confusing 401 instead of a clear boot
    // failure.
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is set but is not valid JSON');
  }
}

const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: firebaseConfig.projectId,
      // On a host with no application default credentials (Vercel), the service account
      // comes from the environment. Locally, ADC from `gcloud auth` still works.
      ...(adminCredential() ? { credential: adminCredential() } : {}),
    });

export const adminAuth = getAuth(adminApp);

/** Firestore with admin privileges. Writes here bypass the client rules on purpose. */
export const adminDb = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 90,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please wait a moment and try again.' },
});

export const requireFirebaseAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing Bearer token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
  } catch {
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};
