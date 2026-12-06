import { fail, ok } from './result.js';

export function isLowStock(item) {
  return Number(item.stock) <= Number(item.safetyStock);
}

export function suggestedRestock(item) {
  return Math.max(0, Number(item.targetStock) - Number(item.stock));
}

export function restockLabel(item) {
  if (!isLowStock(item)) return '充足';
  if (item.restockStatus === 'ordered') return '已訂購';
  return '待補';
}

export function planWithdraw(item, amount) {
  if (!Number.isInteger(amount) || amount <= 0) return fail('bad_amount', 'error.badAmount');
  if (amount > Number(item.stock)) return fail('insufficient', 'error.insufficientStock');
  return ok({ item: { ...item, stock: Number(item.stock) - amount } });
}

export function planRestock(item) {
  const amount = suggestedRestock(item);
  if (amount <= 0) return fail('not_needed', 'error.notNeeded');
  return ok({
    amount,
    item: { ...item, stock: Number(item.stock) + amount, restockStatus: 'done' },
  });
}

export function summarizeUsage(logs, month) {
  const rows = (logs || []).filter((row) => row.kind === 'withdraw' && String(row.at).slice(0, 7) === month);
  const byItem = new Map();
  const byStudent = new Map();
  const byProject = new Map();
  for (const row of rows) {
    byItem.set(row.itemId, (byItem.get(row.itemId) || 0) + row.amount);
    byStudent.set(row.userId, (byStudent.get(row.userId) || 0) + 1);
    byProject.set(row.projectId || '', (byProject.get(row.projectId || '') || 0) + 1);
  }
  const pairs = (map) => [...map.entries()].map(([id, value]) => ({ id, value })).sort((a, b) => b.value - a.value);
  return { byItem: pairs(byItem), byStudent: pairs(byStudent), byProject: pairs(byProject), totalEvents: rows.length };
}
