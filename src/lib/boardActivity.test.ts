import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EMPTY_BOARD_ACTIVITY,
  getUpdatedBoardTabs,
  parseBoardActivitySummary,
} from './boardActivity';

test('parses the activity and viewed timestamps returned for each Board tab', () => {
  const summary = parseBoardActivitySummary({
    cohorts: {
      latest_activity_at: '2026-12-15T19:00:00Z',
      last_viewed_at: '2026-12-15T18:00:00Z',
      has_updates: true,
    },
    revenue: {
      latest_activity_at: '2026-12-15T17:00:00Z',
      last_viewed_at: '2026-12-15T17:00:00Z',
      has_updates: false,
    },
  });

  assert.equal(summary.cohorts.hasUpdates, true);
  assert.equal(summary.cohorts.latestActivityAt, '2026-12-15T19:00:00Z');
  assert.equal(summary.revenue.lastViewedAt, '2026-12-15T17:00:00Z');
  assert.equal(summary.contracts.hasUpdates, false);
});

test('the menu badge counts only tabs with new information', () => {
  assert.deepEqual(getUpdatedBoardTabs({
    ...EMPTY_BOARD_ACTIVITY,
    cohorts: { ...EMPTY_BOARD_ACTIVITY.cohorts, hasUpdates: true },
    contracts: { ...EMPTY_BOARD_ACTIVITY.contracts, hasUpdates: true },
  }), ['cohorts', 'contracts']);
  assert.deepEqual(getUpdatedBoardTabs(EMPTY_BOARD_ACTIVITY), []);
});

test('missing or malformed activity never creates a false alert', () => {
  assert.deepEqual(parseBoardActivitySummary(null), EMPTY_BOARD_ACTIVITY);
  assert.deepEqual(parseBoardActivitySummary({ cohorts: { has_updates: 'yes' } }), EMPTY_BOARD_ACTIVITY);
});
