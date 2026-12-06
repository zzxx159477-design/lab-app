import { fail, ok } from './result.js';

export const BOX_ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
export const BOX_COLS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export function isPosition(value) {
  return /^[A-I][1-9]$/.test(String(value || ''));
}

export function sameSlot(a, b) {
  return a.freezerId === b.freezerId
    && String(a.rack) === String(b.rack)
    && String(a.box) === String(b.box)
    && a.position === b.position;
}

export function planCheckout(vial, amount) {
  if (!Number.isInteger(amount) || amount <= 0) return fail('bad_amount', 'error.badAmount');
  if (amount > Number(vial.count)) return fail('insufficient', 'error.insufficientVials');
  return ok({ vial: { ...vial, count: Number(vial.count) - amount } });
}

export function positionTaken(vials, candidate) {
  return (vials || []).some((row) => row.id !== candidate.id && row.count > 0 && sameSlot(row, candidate));
}

export function vialsInBox(vials, { freezerId, rack, box }) {
  return (vials || []).filter((row) => (
    row.freezerId === freezerId
    && String(row.rack) === String(rack)
    && String(row.box) === String(box)
    && row.count > 0
  ));
}

export function filterVials(vials, { q = '', kind = '' } = {}) {
  const needle = q.trim().toLowerCase();
  return (vials || []).filter((row) => {
    if (kind && row.kind !== kind) return false;
    if (!needle) return true;
    const haystack = row.haystack || [row.name, row.strain, row.position, row.kind].join(' ');
    return haystack.toLowerCase().includes(needle);
  });
}
