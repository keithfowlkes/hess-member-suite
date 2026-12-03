import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addProposedPollSlot } from './meetingPolls';

test('each added start time belongs only to the selected date', () => {
  const firstDay = new Date(2026, 11, 10);
  const secondDay = new Date(2026, 11, 11);
  let slots = addProposedPollSlot([], firstDay, '09:00');
  slots = addProposedPollSlot(slots, firstDay, '13:00');
  slots = addProposedPollSlot(slots, secondDay, '10:30');
  assert.deepEqual(slots.map((slot) => slot.key), [
    '2026-12-10T09:00', '2026-12-10T13:00', '2026-12-11T10:30',
  ]);
  assert.equal(slots[2].start.getHours(), 10);
  assert.equal(slots[2].start.getMinutes(), 30);
});

test('adding an existing date/time does not duplicate it', () => {
  const day = new Date(2026, 11, 10);
  const slots = addProposedPollSlot([], day, '09:00');
  assert.equal(addProposedPollSlot(slots, day, '09:00').length, 1);
});

test('removing one start time preserves all other dates and times', () => {
  let slots = addProposedPollSlot([], new Date(2026, 11, 10), '09:00');
  slots = addProposedPollSlot(slots, new Date(2026, 11, 11), '13:00');
  slots = slots.filter((slot) => slot.key !== '2026-12-10T09:00');
  assert.deepEqual(slots.map((slot) => slot.key), ['2026-12-11T13:00']);
});