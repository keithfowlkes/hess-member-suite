import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterBoardDirectoryByCohort, getBoardDirectoryCohorts } from './boardDirectory';

const members = [
  { name: 'First', cohorts: ['Workday', 'Ellucian Banner'] },
  { name: 'Second', cohorts: ['Workday'] },
  { name: 'Third', cohorts: [] },
  { name: 'Fourth', cohorts: null },
];

test('cohort dropdown lists unique led cohorts in alphabetical order', () => {
  assert.deepEqual(getBoardDirectoryCohorts(members), ['Ellucian Banner', 'Workday']);
});

test('cohort filter includes only board members who lead the selected cohort', () => {
  assert.deepEqual(filterBoardDirectoryByCohort(members, 'Workday').map((member) => member.name), ['First', 'Second']);
  assert.deepEqual(filterBoardDirectoryByCohort(members, 'Ellucian Banner').map((member) => member.name), ['First']);
  assert.deepEqual(filterBoardDirectoryByCohort(members, 'Unknown'), []);
});

test('all cohorts restores every board member including those without cohort leadership', () => {
  assert.deepEqual(filterBoardDirectoryByCohort(members, ''), members);
});