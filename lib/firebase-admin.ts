import 'server-only'

import {
  cert,
  getApps,
  initializeApp,
  type ServiceAccount,
} from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function getServiceAccount(): ServiceAccount {
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
  if (!serviceAccountJson) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is not configured.')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(serviceAccountJson)
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON must contain valid JSON.')
  }

  if (
    !isRecord(parsed)
    || typeof parsed.project_id !== 'string'
    || typeof parsed.client_email !== 'string'
    || typeof parsed.private_key !== 'string'
  ) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is missing required fields.')
  }

  return {
    projectId: parsed.project_id,
    clientEmail: parsed.client_email,
    privateKey: parsed.private_key.replace(/\\n/g, '\n'),
  }
}

export function getFirebaseAdminFirestore() {
  const existingApp = getApps().find((app) => app.name === 'registration-admin')
  const app = existingApp ?? initializeApp({
    credential: cert(getServiceAccount()),
  }, 'registration-admin')

  return getFirestore(app)
}
