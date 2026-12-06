import { bestCoverage } from './biosafety.js';
import { fail, ok } from './result.js';

export const DAY_START = 8;
export const DAY_END = 20;
export const BLOCKING_STATUSES = ['pending', 'approved'];

export function isBlocking(status) {
  return BLOCKING_STATUSES.includes(status);
}

export function rangesOverlap(start, end, otherStart, otherEnd) {
  return start < otherEnd && otherStart < end;
}

export function conflictingBooking(bookings, { roomId, date, start, end, ignoreId }) {
  return (bookings || []).find((row) => (
    row.id !== ignoreId
    && row.roomId === roomId
    && row.date === date
    && isBlocking(row.status)
    && rangesOverlap(start, end, row.start, row.end)
  ));
}

export function planBooking({
  today,
  bookings,
  trainings,
  room,
  userId,
  date,
  start,
  end,
  purpose = '',
  id,
  createdAt,
}) {
  const slotStart = Number(start);
  const slotEnd = Number(end);
  if (!Number.isInteger(slotStart) || !Number.isInteger(slotEnd) || slotStart < DAY_START || slotEnd > DAY_END || slotStart >= slotEnd) {
    return fail('invalid_range', 'error.invalidRange');
  }
  if (!date || date < today) return fail('past', 'error.past');
  if (conflictingBooking(bookings, { roomId: room.id, date, start: slotStart, end: slotEnd })) {
    return fail('conflict', 'error.conflict');
  }
  if (room.requiredTraining) {
    const coverage = bestCoverage(trainings, userId, room.requiredTraining, today);
    if (coverage.status === 'missing') {
      return fail('training_missing', 'error.trainingMissing', { level: room.requiredTraining });
    }
    if (coverage.status === 'expired') {
      return fail('training_expired', 'error.trainingExpired', { level: room.requiredTraining });
    }
  }
  return ok({
    booking: {
      id,
      roomId: room.id,
      userId,
      date,
      start: slotStart,
      end: slotEnd,
      status: room.needsApproval ? 'pending' : 'approved',
      purpose: String(purpose || '').trim(),
      createdAt,
    },
  });
}

export function planCancel(booking, { actorId, isProfessor }) {
  if (!booking) return fail('not_found', 'error.bookingMissing');
  if (booking.status === 'cancelled' || booking.status === 'rejected') {
    return fail('closed', 'error.closed');
  }
  if (!isProfessor && booking.userId !== actorId) return fail('forbidden', 'error.cancelOwn');
  return ok({ booking: { ...booking, status: 'cancelled' } });
}

export function planDecision(booking, status, { trainings, room, today } = {}) {
  if (!booking) return fail('not_found', 'error.bookingMissing');
  if (booking.status !== 'pending') return fail('not_pending', 'error.notPending');
  if (status !== 'approved' && status !== 'rejected') return fail('bad_status', 'error.badStatus');
  if (status === 'approved' && room?.requiredTraining) {
    const coverage = bestCoverage(trainings, booking.userId, room.requiredTraining, today);
    if (coverage.status === 'missing' || coverage.status === 'expired') {
      return fail('training_expired', 'error.approveTraining');
    }
  }
  return ok({ booking: { ...booking, status } });
}
