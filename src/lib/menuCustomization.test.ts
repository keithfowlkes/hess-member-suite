import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyMenuCustomization, buildMenuSettings, parseMenuCustomization } from './menuCustomization';

const items = [
  { id: 'dashboard', title: 'Dashboard' },
  { id: 'partners', title: 'Business Partners' },
  { id: 'surveys', title: 'Surveys' },
];

test('saved order and names are applied to the menu', () => {
  const result = applyMenuCustomization(items, { order: ['surveys', 'dashboard', 'partners'], labels: { partners: 'Vendors' } });
  assert.deepEqual(result.map((i) => i.title), ['Surveys', 'Dashboard', 'Vendors']);
});

test('an item with no saved position is kept, after the ordered ones', () => {
  const result = applyMenuCustomization(items, { order: ['surveys'], labels: {} });
  assert.deepEqual(result.map((i) => i.id), ['surveys', 'dashboard', 'partners']);
});

test('with nothing saved the menu is unchanged', () => {
  assert.deepEqual(applyMenuCustomization(items, parseMenuCustomization(null).member), items);
});

test('a malformed or unknown saved value never breaks or alters the menu', () => {
  assert.deepEqual(parseMenuCustomization('not json').admin, { order: [], labels: {} });
  const parsed = parseMenuCustomization(JSON.stringify({ member: { order: ['nope', 'surveys', 'surveys', 5], labels: { nope: 'X', surveys: '   ', map: 'Campus Map' } } }));
  assert.deepEqual(parsed.member, { order: ['surveys'], labels: { map: 'Campus Map' } });
});

test('a blank or unchanged name is saved as the built-in name', () => {
  const settings = buildMenuSettings('member', [
    { id: 'surveys', label: '  ' },
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'map', label: ' Campus Map ' },
  ]);
  assert.deepEqual(settings, { order: ['surveys', 'dashboard', 'map'], labels: { map: 'Campus Map' } });
});
