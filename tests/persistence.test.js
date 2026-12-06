import assert from 'node:assert/strict';
import test from 'node:test';
import { book } from '../src/data/actions.js';
import { createMemoryStorage, createLocalRepository } from '../src/data/repository.js';
import { createSeed } from '../src/data/seed.js';

test('state round-trips through the repository and can be cleared', async () => {
  const repository = createLocalRepository(createMemoryStorage(), 'demo');
  assert.equal(await repository.load(), null);
  const seed = createSeed({ today: '2026-12-06' });
  await repository.save(seed);
  const loaded = await repository.load();
  assert.deepEqual(loaded, seed);
  await repository.clear();
  assert.equal(await repository.load(), null);
});

test('a new booking is still there after save and load', async () => {
  const repository = createLocalRepository(createMemoryStorage(), 'demo');
  const seed = createSeed({ today: '2026-12-06' });
  let state = await repository.save(seed);
  const result = book(state, {
    actorId: 'lin',
    userId: 'lin',
    roomId: 'mol',
    date: '2026-12-08',
    start: 8,
    hours: 2,
    purpose: 'PCR 測試',
    today: '2026-12-06',
  });
  assert.equal(result.ok, true);
  state = await repository.save(result.state);
  const loaded = await repository.load();
  const saved = loaded.bookings.find((row) => row.purpose === 'PCR 測試');
  assert.ok(saved);
  assert.equal(saved.roomId, 'mol');
  assert.equal(saved.start, 8);
  assert.equal(saved.end, 10);
  assert.equal(saved.status, 'approved');
  assert.equal(state.bookings.length, loaded.bookings.length);
});

test('corrupt storage is treated as empty', async () => {
  const storage = createMemoryStorage();
  storage.setItem('demo', '{');
  const repository = createLocalRepository(storage, 'demo');
  assert.equal(await repository.load(), null);
});
