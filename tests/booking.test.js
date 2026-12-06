import assert from 'node:assert/strict';
import test from 'node:test';
import { book } from '../src/data/actions.js';
import { createSeed } from '../src/data/seed.js';
import { planBooking } from '../src/domain/booking.js';

const today = '2026-12-06';

function room(overrides = {}) {
  return { id: 'room', name: '分子實驗區', needsApproval: false, requiredTraining: '', ...overrides };
}

function plan(overrides = {}) {
  return planBooking({
    today,
    bookings: [],
    trainings: [],
    room: room(),
    userId: 'lin',
    date: '2026-12-08',
    start: 9,
    end: 11,
    purpose: '實驗',
    id: 'new',
    createdAt: '2026-12-06T00:00:00.000Z',
    ...overrides,
  });
}

test('adjacent slots in the same room are allowed', () => {
  const existing = { id: 'a', roomId: 'room', date: '2026-12-08', start: 9, end: 11, status: 'approved' };
  const result = plan({ bookings: [existing], start: 11, end: 13 });
  assert.equal(result.ok, true);
});

test('overlapping pending and approved bookings conflict', () => {
  for (const status of ['pending', 'approved']) {
    const existing = { id: 'a', roomId: 'room', date: '2026-12-08', start: 10, end: 12, status };
    const result = plan({ bookings: [existing], start: 9, end: 11 });
    assert.equal(result.ok, false);
    assert.equal(result.code, 'conflict');
  }
});

test('cancelled and rejected bookings do not block the slot', () => {
  for (const status of ['cancelled', 'rejected']) {
    const existing = { id: 'a', roomId: 'room', date: '2026-12-08', start: 9, end: 12, status };
    assert.equal(plan({ bookings: [existing] }).ok, true);
  }
});

test('the same hours in another room are allowed', () => {
  const existing = { id: 'a', roomId: 'other', date: '2026-12-08', start: 9, end: 12, status: 'approved' };
  assert.equal(plan({ bookings: [existing] }).ok, true);
});

test('rooms that need approval stay pending', () => {
  const approved = plan();
  const pending = plan({ room: room({ needsApproval: true }) });
  assert.equal(approved.booking.status, 'approved');
  assert.equal(pending.booking.status, 'pending');
});

test('past dates and hours outside 08:00–20:00 are rejected', () => {
  assert.equal(plan({ date: '2026-12-05' }).code, 'past');
  assert.equal(plan({ start: 7, end: 8 }).code, 'invalid_range');
  assert.equal(plan({ start: 18, end: 21 }).code, 'invalid_range');
  assert.equal(plan({ start: 19, end: 20 }).ok, true);
});

test('seeded bookings do not overlap or break training rules', () => {
  const state = createSeed({ today });
  for (const booking of state.bookings) {
    if (booking.date < today) continue;
    const found = state.rooms.find((row) => row.id === booking.roomId);
    const others = state.bookings.filter((row) => row.id !== booking.id);
    const again = planBooking({
      today,
      bookings: others,
      trainings: state.trainings,
      room: found,
      userId: booking.userId,
      date: booking.date,
      start: booking.start,
      end: booking.end,
      purpose: booking.purpose,
      id: 'again',
      createdAt: booking.createdAt,
    });
    assert.equal(again.ok, true, again.error);
  }
});

test('booking action rejects a slot that overlaps an existing one', () => {
  const state = createSeed({ today });
  const result = book(state, {
    actorId: 'lin',
    userId: 'lin',
    roomId: 'cell',
    date: today,
    start: 10,
    hours: 1,
    purpose: '重疊測試',
    today,
  });
  assert.equal(result.ok, false);
  assert.equal(result.code, 'conflict');
});
