import {
  createChallenge,
  verifySolution,
} from 'npm:altcha-lib@2.10.0';
import { deriveKey } from 'npm:altcha-lib@2.10.0/algorithms/web/sha';
import type { Challenge, Payload } from 'npm:altcha-lib@2.10.0/types';

const CHALLENGE_LIFETIME_MS = 10 * 60 * 1000;

export interface VerifiedAltchaPayload {
  nonce: string;
  expiresAt: Date;
}

export async function createAltchaChallenge(hmacKey: string): Promise<Challenge> {
  if (!hmacKey) throw new Error('ALTCHA_HMAC_KEY is not configured.');
  return await createChallenge({
    algorithm: 'SHA-256',
    cost: 1,
    deriveKey,
    expiresAt: new Date(Date.now() + CHALLENGE_LIFETIME_MS),
    hmacSignatureSecret: hmacKey,
    // About 65,000 SHA-256 attempts on average; the widget adds a short minimum delay.
    keyPrefix: '0000',
  });
}

function decodePayload(payload: string): Payload {
  const bytes = Uint8Array.from(atob(payload), (character) => character.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes)) as Payload;
}

/** Verify the signature, expiry and proof of work. Replay storage is handled by the caller. */
export async function verifyAltchaPayload(
  payload: string,
  hmacKey: string,
): Promise<VerifiedAltchaPayload | null> {
  if (!hmacKey || !payload) return null;
  try {
    const decoded = decodePayload(payload);
    const nonce = decoded.challenge?.parameters?.nonce;
    const expiresAt = decoded.challenge?.parameters?.expiresAt;
    if (!/^[a-f0-9]{16,128}$/.test(nonce) || typeof expiresAt !== 'number' || !Number.isFinite(expiresAt)) {
      return null;
    }
    const result = await verifySolution({
      challenge: decoded.challenge,
      solution: decoded.solution,
      deriveKey,
      hmacSignatureSecret: hmacKey,
    });
    if (!result.verified) return null;
    return { nonce, expiresAt: new Date(expiresAt * 1000) };
  } catch {
    return null;
  }
}
