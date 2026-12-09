import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getRiskLevel, peerStanding } from './arcticSecurity';

test('risk levels follow the 10 / 100 / 200 event limits', () => {
  assert.equal(getRiskLevel(10), 'Low');
  assert.equal(getRiskLevel(11), 'Medium');
  assert.equal(getRiskLevel(100), 'Medium');
  assert.equal(getRiskLevel(200), 'High');
  assert.equal(getRiskLevel(201), 'Critical');
});

test('an institution with fewer events than most is shown as better, in green', () => {
  const s = peerStanding(12, 68, 30);
  assert.equal(s.label, 'Better than 68%');
  assert.equal(s.tone, 'good');
});

test('an institution with more events than most is flagged, in red', () => {
  const s = peerStanding(900, 5, 93);
  assert.equal(s.label, 'More events than 93%');
  assert.equal(s.tone, 'attention');
});

test('an institution in the middle is amber', () => {
  assert.equal(peerStanding(40, 50, 48).tone, 'middle');
});

test('no events is always good, even when most institutions also have none', () => {
  const s = peerStanding(0, 2, 0);
  assert.equal(s.label, 'No events');
  assert.equal(s.tone, 'good');
});
