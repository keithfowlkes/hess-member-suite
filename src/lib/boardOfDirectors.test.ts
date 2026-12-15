import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getBoardOfDirectorsAccess } from './boardOfDirectors';

test('board members can open the page and every tab', () => {
  assert.deepEqual(getBoardOfDirectorsAccess(['board_member']), {
    canViewPage: true,
    canViewCohorts: true,
    canViewRevenue: true,
    canViewContracts: true,
  });
});

test('cohort leaders without the board role cannot open any Board of Directors view', () => {
  assert.deepEqual(getBoardOfDirectorsAccess(['cohort_leader']), {
    canViewPage: false,
    canViewCohorts: false,
    canViewRevenue: false,
    canViewContracts: false,
  });
});

test('admins without the board role cannot open any Board of Directors view', () => {
  assert.deepEqual(getBoardOfDirectorsAccess(['admin']), {
    canViewPage: false,
    canViewCohorts: false,
    canViewRevenue: false,
    canViewContracts: false,
  });
});

test('ordinary members cannot open the Board of Directors page', () => {
  assert.deepEqual(getBoardOfDirectorsAccess(['member']), {
    canViewPage: false,
    canViewCohorts: false,
    canViewRevenue: false,
    canViewContracts: false,
  });
});

test('multi-role users still need the board role', () => {
  assert.deepEqual(getBoardOfDirectorsAccess(['member', 'admin', 'cohort_leader']), {
    canViewPage: false,
    canViewCohorts: false,
    canViewRevenue: false,
    canViewContracts: false,
  });
});

test('admins and cohort leaders with the board role can open every tab', () => {
  assert.deepEqual(getBoardOfDirectorsAccess(['admin', 'board_member', 'cohort_leader']), {
    canViewPage: true,
    canViewCohorts: true,
    canViewRevenue: true,
    canViewContracts: true,
  });
});
