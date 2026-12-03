import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addProposedPollSlot, formatSlot, rezoneProposedPollSlots, zonedTimeToUtc } from './meetingPolls';

test('each added start time belongs only to the selected date', () => {
  const firstDay = new Date(2026, 11, 10);
  const secondDay = new Date(2026, 11, 11);
  let slots = addProposedPollSlot([], firstDay, '09:00');
  slots = addProposedPollSlot(slots, firstDay, '13:00');
  slots = addProposedPollSlot(slots, secondDay, '10:30');
  assert.deepEqual(slots.map((slot) => slot.key), [
    '2026-12-10T09:00', '2026-12-10T13:00', '2026-12-11T10:30',
  ]);
  assert.equal(slots[2].start.toISOString(), '2026-12-11T15:30:00.000Z');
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

test('proposed times default to Eastern and follow the time zone the organizer chooses', () => {
  const day = new Date(2026, 11, 10);
  const eastern = addProposedPollSlot([], day, '09:00');
  assert.equal(eastern[0].start.toISOString(), '2026-12-10T14:00:00.000Z');
  const pacific = rezoneProposedPollSlots(eastern, 'America/Los_Angeles');
  assert.equal(pacific[0].key, '2026-12-10T09:00');
  assert.equal(pacific[0].start.toISOString(), '2026-12-10T17:00:00.000Z');
  assert.equal(zonedTimeToUtc('2026-07-10T09:00', 'America/New_York').toISOString(), '2026-07-10T13:00:00.000Z');
  assert.equal(zonedTimeToUtc('2026-07-10T09:00', 'America/Phoenix').toISOString(), '2026-07-10T16:00:00.000Z');
});

test('times are shown in the poll time zone with its U.S. abbreviation', () => {
  assert.equal(
    formatSlot('2026-12-10T14:00:00.000Z', '2026-12-10T15:00:00.000Z', 'America/New_York'),
    'Thu, Dec 10, 2026 · 9:00 AM – 10:00 AM EST',
  );
  assert.match(formatSlot('2026-07-10T16:00:00.000Z', '2026-07-10T17:00:00.000Z', 'America/Los_Angeles'), /9:00 AM – 10:00 AM PDT$/);
});
