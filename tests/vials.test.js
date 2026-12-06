import assert from 'node:assert/strict';
import test from 'node:test';
import { checkoutVial } from '../src/data/actions.js';
import { createSeed } from '../src/data/seed.js';
import { filterVials, planCheckout, positionTaken, vialsInBox } from '../src/domain/vials.js';

test('check-out decrements vial count and refuses more than what is stored', () => {
  const vial = { id: 'v1', count: 4, freezerId: 'fz80', rack: 1, box: 1, position: 'A3' };
  const next = planCheckout(vial, 1);
  assert.equal(next.ok, true);
  assert.equal(next.vial.count, 3);
  assert.equal(planCheckout(vial, 5).code, 'insufficient');
  assert.equal(planCheckout(next.vial, 3).vial.count, 0);
});

test('a box grid sees occupied positions and rejects a second vial there', () => {
  const state = createSeed({ today: '2026-12-06' });
  const box = vialsInBox(state.vials, { freezerId: 'fz80', rack: 1, box: 1 });
  assert.deepEqual(box.map((row) => row.position).sort(), ['A3', 'B5']);
  assert.equal(positionTaken(state.vials, { id: 'new', freezerId: 'fz80', rack: 1, box: 1, position: 'A3', count: 1 }), true);
  assert.equal(positionTaken(state.vials, { id: 'v1', freezerId: 'fz80', rack: 1, box: 1, position: 'A3', count: 4 }), false);
  assert.equal(positionTaken(state.vials, { id: 'new', freezerId: 'fz80', rack: 1, box: 1, position: 'C1', count: 1 }), false);
});

test('search matches the strain name', () => {
  const state = createSeed({ today: '2026-12-06' });
  const found = filterVials(state.vials, { q: 'EV-A71', kind: '病毒株' });
  assert.equal(found.length, 1);
  assert.equal(found[0].id, 'v1');
  assert.equal(filterVials(state.vials, { q: 'MDCK', kind: '病毒株' }).length, 0);
});

test('checking a vial out writes a lower count and a log', () => {
  const state = createSeed({ today: '2026-12-06' });
  const result = checkoutVial(state, { actorId: 'lin', userId: 'lin', vialId: 'v1', amount: 1, note: '解凍' });
  assert.equal(result.ok, true);
  assert.equal(result.state.vials.find((row) => row.id === 'v1').count, 3);
  assert.equal(result.state.vialLogs.at(-1).note, '解凍');
  const again = checkoutVial(result.state, { actorId: 'lin', userId: 'lin', vialId: 'v6', amount: 2, note: '' });
  assert.equal(again.code, 'insufficient');
});
