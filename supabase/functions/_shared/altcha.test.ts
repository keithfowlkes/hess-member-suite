import assert from 'node:assert/strict';
import { solveChallenge } from 'npm:altcha-lib@2.10.0';
import { deriveKey } from 'npm:altcha-lib@2.10.0/algorithms/web/sha';
import { createAltchaChallenge, verifyAltchaPayload } from './altcha.ts';

const test = Deno.test;
const key = 'test-only-altcha-key';

async function solvedPayload() {
  const challenge = await createAltchaChallenge(key);
  const solution = await solveChallenge({ challenge, deriveKey });
  assert.ok(solution);
  const payload = btoa(JSON.stringify({ challenge, solution }));
  return { challenge, solution, payload };
}

test('a correctly solved signed challenge verifies with its unique nonce', async () => {
  const { challenge, payload } = await solvedPayload();
  const verified = await verifyAltchaPayload(payload, key);
  assert.equal(verified?.nonce, challenge.parameters.nonce);
  assert.ok(verified!.expiresAt.getTime() > Date.now());
});

test('an altered solution and a signature made with another key are rejected', async () => {
  const { challenge, solution, payload } = await solvedPayload();
  const altered = btoa(JSON.stringify({
    challenge,
    solution: { ...solution, counter: solution!.counter + 1 },
  }));
  assert.equal(await verifyAltchaPayload(altered, key), null);
  assert.equal(await verifyAltchaPayload(payload, 'another-key'), null);
  assert.equal(await verifyAltchaPayload('not-base64', key), null);
});
