import assert from 'node:assert/strict';
import { test } from 'node:test';
import { needsReplacementContact } from './contactVerification';

test('unverified, not-found, and unknown contacts trigger a current-contact search', () => {
  for (const status of ['UNVERIFIED', 'NOT_FOUND', 'UNKNOWN', 'unverified', null, undefined]) {
    assert.equal(needsReplacementContact(status), true);
  }
});

test('verified and likely contacts do not trigger a replacement search', () => {
  assert.equal(needsReplacementContact('VERIFIED'), false);
  assert.equal(needsReplacementContact('LIKELY'), false);
});
