import { daysBetween } from './dates.js';

const RANK = { 'BSL-2': 2, 'BSL-3': 3 };
export const EXPIRING_DAYS = 30;

export function levelCovers(have, need) {
  if (!need) return true;
  return (RANK[have] || 0) >= (RANK[need] || 99);
}

export function assessTraining(record, today, expiringDays = EXPIRING_DAYS) {
  if (!record) return 'missing';
  if (record.expiresOn < today) return 'expired';
  if (daysBetween(today, record.expiresOn) <= expiringDays) return 'expiring';
  return 'valid';
}

export function bestCoverage(trainings, userId, level, today) {
  const list = (trainings || []).filter((row) => row.userId === userId && levelCovers(row.level, level));
  if (!list.length) return { status: 'missing', record: null };
  list.sort((a, b) => b.expiresOn.localeCompare(a.expiresOn));
  const record = list[0];
  return { status: assessTraining(record, today), record };
}

export function trainingAlerts(trainings, today) {
  return (trainings || [])
    .map((row) => ({ ...row, status: assessTraining(row, today) }))
    .filter((row) => row.status === 'expired' || row.status === 'expiring')
    .sort((a, b) => a.expiresOn.localeCompare(b.expiresOn));
}
