import assert from 'node:assert/strict';
import test from 'node:test';
import { book } from '../src/data/actions.js';
import { createSeed } from '../src/data/seed.js';
import { planBooking } from '../src/domain/booking.js';
import { assessTraining } from '../src/domain/biosafety.js';

const today = '2026-12-06';

test('expired BSL-2 training blocks a BSL-2 room', () => {
  const state = createSeed({ today });
  const result = book(state, {
    actorId: 'wang',
    userId: 'wang',
    roomId: 'cell',
    date: '2026-12-09',
    start: 8,
    hours: 1,
    purpose: '細胞培養',
    today,
  });
  assert.equal(result.ok, false);
  assert.equal(result.code, 'training_expired');
});

test('a student without BSL-3 training cannot book the P3 lab', () => {
  const state = createSeed({ today });
  const result = book(state, {
    actorId: 'zhang',
    userId: 'zhang',
    roomId: 'bsl3',
    date: '2026-12-09',
    start: 8,
    hours: 2,
    purpose: '高防護實驗',
    today,
  });
  assert.equal(result.code, 'training_missing');
});

test('valid BSL-3 training covers a BSL-2 room, and expiring training can still book', () => {
  const state = createSeed({ today });
  const bsl2 = book(state, {
    actorId: 'chen',
    userId: 'chen',
    roomId: 'bsl2',
    date: '2026-12-09',
    start: 8,
    hours: 2,
    purpose: '病毒實驗',
    today,
  });
  assert.equal(bsl2.ok, true);
  assert.equal(bsl2.state.bookings.at(-1).status, 'approved');

  const p3 = book(state, {
    actorId: 'chen',
    userId: 'chen',
    roomId: 'bsl3',
    date: '2026-12-10',
    start: 8,
    hours: 2,
    purpose: 'P3 實驗',
    today,
  });
  assert.equal(p3.ok, true);
  assert.equal(p3.state.bookings.at(-1).status, 'pending');
});

test('a room without a training requirement can be booked by a student whose training expired', () => {
  const state = createSeed({ today });
  const result = book(state, {
    actorId: 'wang',
    userId: 'wang',
    roomId: 'mol',
    date: '2026-12-09',
    start: 9,
    hours: 2,
    purpose: 'PCR',
    today,
  });
  assert.equal(result.ok, true);
});

test('training that expires today is still valid, and yesterday is expired', () => {
  assert.equal(assessTraining({ expiresOn: today }, today), 'expiring');
  assert.equal(assessTraining({ expiresOn: '2026-12-05' }, today), 'expired');
  assert.equal(assessTraining({ expiresOn: '2027-06-01' }, today), 'valid');
});

test('direct plan rejects an expired record even if another room would allow it', () => {
  const result = planBooking({
    today,
    bookings: [],
    trainings: [{ userId: 'wang', level: 'BSL-2', expiresOn: '2026-11-01' }],
    room: { id: 'bsl2', requiredTraining: 'BSL-2', needsApproval: false },
    userId: 'wang',
    date: '2026-12-08',
    start: 8,
    end: 9,
    id: 'x',
    createdAt: today,
  });
  assert.equal(result.code, 'training_expired');
});
