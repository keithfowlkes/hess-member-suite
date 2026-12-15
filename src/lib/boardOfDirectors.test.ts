import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getBoardOfDirectorsAccess } from './boardOfDirectors';

test('board members get revenue without cohort information', () => {
  assert.deepEqual(getBoardOfDirectorsAccess(['board_member']), {
    canViewPage: true,
    canViewCohorts: false,
    canViewRevenue: true,
  });
});

test('cohort leaders keep cohort information without revenue access', () => {
  assert.deepEqual(getBoardOfDirectorsAccess(['cohort_leader']), {
    canViewPage: true,
    canViewCohorts: true,
    canViewRevenue: false,
  });
});

test('admins get both Board of Directors tabs', () => {
  assert.deepEqual(getBoardOfDirectorsAccess(['admin']), {
    canViewPage: true,
    canViewCohorts: true,
    canViewRevenue: true,
  });
});

test('ordinary members cannot open the Board of Directors page', () => {
  assert.deepEqual(getBoardOfDirectorsAccess(['member']), {
    canViewPage: false,
    canViewCohorts: false,
    canViewRevenue: false,
  });
});

test('multi-role users retain every permitted tab', () => {
  assert.deepEqual(getBoardOfDirectorsAccess(['member', 'board_member', 'cohort_leader']), {
    canViewPage: true,
    canViewCohorts: true,
    canViewRevenue: true,
  });
});
