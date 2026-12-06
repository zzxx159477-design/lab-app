export function taipeiToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function parseISODate(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function formatISODate(date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(iso, days) {
  const date = parseISODate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return formatISODate(date);
}

export function mondayOf(iso) {
  const weekday = parseISODate(iso).getUTCDay();
  const delta = weekday === 0 ? -6 : 1 - weekday;
  return addDays(iso, delta);
}

export function daysBetween(from, to) {
  return Math.round((parseISODate(to) - parseISODate(from)) / 86400000);
}

export function formatLong(iso) {
  const date = parseISODate(iso);
  const weeks = ['日', '一', '二', '三', '四', '五', '六'];
  return `${date.getUTCMonth() + 1}月${date.getUTCDate()}日（${weeks[date.getUTCDay()]}）`;
}

export function formatShort(iso) {
  const date = parseISODate(iso);
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}`;
}

export function hourLabel(hour) {
  return `${String(hour).padStart(2, '0')}:00`;
}

export function greeting(now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Taipei',
    hour: 'numeric',
    hourCycle: 'h23',
  }).format(now));
  if (hour < 11) return '早安';
  if (hour < 18) return '午安';
  return '晚安';
}

export function formatWhen(iso) {
  if (!iso) return '尚未查詢';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '尚未查詢';
  return new Intl.DateTimeFormat('zh-TW', {
    timeZone: 'Asia/Taipei',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}
