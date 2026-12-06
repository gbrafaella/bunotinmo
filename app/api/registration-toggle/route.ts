import { createHmac, pbkdf2, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { FieldValue } from 'firebase-admin/firestore'
import { getFirebaseAdminFirestore } from '../../../lib/firebase-admin'

const pbkdf2Async = promisify(pbkdf2)
const PASSWORD_HASH_ITERATIONS = 310_000
const PASSWORD_HASH_BYTES = 32
const MAX_PASSWORD_LENGTH = 256
const MAX_REQUEST_BYTES = 4096
const MAX_ATTEMPTS = 5
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000

export const runtime = 'nodejs'

function jsonResponse(
  body: Record<string, string>,
  status = 200,
  extraHeaders: Record<string, string> = {},
) {
  return Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function decodeBase64(value: string) {
  const decoded = Buffer.from(value, 'base64')
  if (decoded.toString('base64') !== value) {
    throw new Error('Registration password document contains invalid base64 data.')
  }
  return decoded
}

function getAttemptDocumentId(request: Request) {
  const address = request.headers.get('x-real-ip')
    ?? request.headers.get('cf-connecting-ip')
    ?? request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()
    ?? 'unknown'
  const rateLimitKey = process.env.FIREBASE_SERVICE_ACCOUNT_JSON

  if (!rateLimitKey) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is not configured.')
  }

  return createHmac('sha256', rateLimitKey).update(address).digest('hex')
}

async function consumePasswordAttempt(
  firestore: ReturnType<typeof getFirebaseAdminFirestore>,
  attemptId: string,
) {
  const attemptRef = firestore.collection('registrationPasswordAttempts').doc(attemptId)
  const now = Date.now()

  return firestore.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(attemptRef)
    const data = snapshot.data()
    const windowStartedAt = data?.windowStartedAt
    const attempts = data?.attempts

    if (
      typeof windowStartedAt !== 'number'
      || typeof attempts !== 'number'
      || now < windowStartedAt
      || now - windowStartedAt >= ATTEMPT_WINDOW_MS
    ) {
      transaction.set(attemptRef, {
        windowStartedAt: now,
        attempts: 1,
        expiresAt: new Date(now + ATTEMPT_WINDOW_MS),
      })
      return { allowed: true, retryAfterSeconds: 0 }
    }

    if (attempts >= MAX_ATTEMPTS) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((windowStartedAt + ATTEMPT_WINDOW_MS - now) / 1000)),
      }
    }

    transaction.update(attemptRef, { attempts: attempts + 1 })
    return { allowed: true, retryAfterSeconds: 0 }
  })
}

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (!origin || origin !== new URL(request.url).origin) {
    return jsonResponse({ error: 'Request origin is not allowed.' }, 403)
  }

  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
    return jsonResponse({ error: 'Expected a JSON request.' }, 415)
  }

  const contentLength = Number(request.headers.get('content-length') ?? 0)
  if (contentLength > MAX_REQUEST_BYTES) {
    return jsonResponse({ error: 'Request is too large.' }, 413)
  }

  let body: unknown
  try {
    const bodyText = await request.text()
    if (Buffer.byteLength(bodyText, 'utf8') > MAX_REQUEST_BYTES) {
      return jsonResponse({ error: 'Request is too large.' }, 413)
    }
    body = JSON.parse(bodyText)
  } catch {
    return jsonResponse({ error: 'Invalid JSON request.' }, 400)
  }

  if (
    !isRecord(body)
    || typeof body.enabled !== 'boolean'
    || typeof body.password !== 'string'
    || body.password.length === 0
    || body.password.length > MAX_PASSWORD_LENGTH
  ) {
    return jsonResponse({ error: 'Invalid request.' }, 400)
  }

  try {
    const firestore = getFirebaseAdminFirestore()
    const attempt = await consumePasswordAttempt(firestore, getAttemptDocumentId(request))
    if (!attempt.allowed) {
      return jsonResponse(
        { error: 'Too many attempts.' },
        429,
        { 'Retry-After': String(attempt.retryAfterSeconds) },
      )
    }

    const passwordSnapshot = await firestore.doc('settings/registrationPassword').get()
    const passwordData = passwordSnapshot.data()
    if (
      !passwordSnapshot.exists
      || !passwordData
      || typeof passwordData.salt !== 'string'
      || typeof passwordData.passwordHash !== 'string'
      || passwordData.iterations !== PASSWORD_HASH_ITERATIONS
    ) {
      throw new Error('Registration password document is missing or invalid.')
    }

    const salt = decodeBase64(passwordData.salt)
    const expectedHash = decodeBase64(passwordData.passwordHash)
    if (salt.length !== 16 || expectedHash.length !== PASSWORD_HASH_BYTES) {
      throw new Error('Registration password document contains invalid hash data.')
    }

    const actualHash = await pbkdf2Async(
      body.password,
      salt,
      PASSWORD_HASH_ITERATIONS,
      PASSWORD_HASH_BYTES,
      'sha256',
    )
    if (!timingSafeEqual(actualHash, expectedHash)) {
      return jsonResponse({ error: 'Password is incorrect.' }, 401)
    }

    await firestore.doc('settings/registration').set({
      enabled: body.enabled,
      updatedAt: FieldValue.serverTimestamp(),
    })

    return jsonResponse({ success: 'Registration setting updated.' })
  } catch (error) {
    console.error('The registration toggle API failed.', error)
    return jsonResponse({ error: 'The registration password control is unavailable.' }, 503)
  }
}
