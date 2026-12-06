import assert from 'node:assert/strict';
import test from 'node:test';
import { completeRestock, withdrawStock } from '../src/data/actions.js';
import { createSeed } from '../src/data/seed.js';
import { isLowStock, planRestock, planWithdraw, restockLabel, suggestedRestock, summarizeUsage } from '../src/domain/stock.js';

const today = '2026-12-06';

test('withdrawing stock deducts the amount and stops at zero', () => {
  const item = { id: 'tips10', stock: 6, safetyStock: 4, targetStock: 15, restockStatus: '' };
  const next = planWithdraw(item, 1);
  assert.equal(next.ok, true);
  assert.equal(next.item.stock, 5);
  assert.equal(planWithdraw(item, 7).code, 'insufficient');
  assert.equal(planWithdraw(item, 0).code, 'bad_amount');
  assert.equal(planWithdraw(item, 1.5).code, 'bad_amount');
});

test('safety stock is inclusive and restock fills up to the target', () => {
  const low = { stock: 2, safetyStock: 2, targetStock: 6, restockStatus: '' };
  const okItem = { stock: 3, safetyStock: 2, targetStock: 6, restockStatus: '' };
  assert.equal(isLowStock(low), true);
  assert.equal(isLowStock(okItem), false);
  assert.equal(suggestedRestock(low), 4);
  assert.equal(restockLabel(low), '待補');
  assert.equal(restockLabel({ ...low, restockStatus: 'ordered' }), '已訂購');
  const filled = planRestock(low);
  assert.equal(filled.amount, 4);
  assert.equal(filled.item.stock, 6);
  assert.equal(filled.item.restockStatus, 'done');
  assert.equal(isLowStock(filled.item), false);
  assert.equal(planRestock(filled.item).code, 'not_needed');
});

test('seeded low items and a duty-student restock update the saved stock', () => {
  const state = createSeed({ today });
  const lowIds = state.items.filter(isLowStock).map((item) => item.id).sort();
  assert.deepEqual(lowIds, ['fbs', 'glove', 'rna', 't75', 'tips200', 'trypsin']);
  const glove = state.items.find((item) => item.id === 'glove');
  assert.equal(restockLabel(glove), '已訂購');

  const restocked = completeRestock(state, { itemId: 'fbs', actorId: 'zhang' });
  assert.equal(restocked.ok, true);
  assert.equal(restocked.amount, 5);
  assert.equal(restocked.state.items.find((item) => item.id === 'fbs').stock, 6);
  assert.equal(restocked.state.usageLogs.at(-1).kind, 'restock');
  assert.equal(restocked.state.usageLogs.at(-1).userId, 'zhang');
  assert.equal(completeRestock(state, { itemId: 'fbs', actorId: 'wang' }).code, 'forbidden');
});

test('a withdrawal is recorded against the student and project', () => {
  const state = createSeed({ today });
  const result = withdrawStock(state, {
    actorId: 'zhang',
    userId: 'zhang',
    itemId: 'tips10',
    amount: 1,
    projectId: 'p_ev',
    note: '分注',
  });
  assert.equal(result.ok, true);
  assert.equal(result.state.items.find((item) => item.id === 'tips10').stock, 5);
  const log = result.state.usageLogs.at(-1);
  assert.equal(log.kind, 'withdraw');
  assert.equal(log.amount, 1);
  const summary = summarizeUsage(result.state.usageLogs, '2026-12');
  assert.equal(summary.byItem.find((row) => row.id === 'tips10').value, 1);
  assert.ok(summary.byStudent.find((row) => row.id === 'zhang').value >= 1);
  assert.ok(summary.byProject.find((row) => row.id === 'p_ev').value >= 1);
});
