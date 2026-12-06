import { bestCoverage } from '../../domain/biosafety.js';
import { DAY_END, DAY_START, isBlocking } from '../../domain/booking.js';
import { addDays, formatShort, hourLabel, mondayOf } from '../../domain/dates.js';
import { L, formatDate, roomBlurb, roomLabel, t } from '../../i18n.js';
import { esc, personName } from '../html.js';

const STATUS_CLASS = { pending: 'warn', approved: '', rejected: 'bad', cancelled: 'flat' };
const WEEKDAYS = ['weekday.mon', 'weekday.tue', 'weekday.wed', 'weekday.thu', 'weekday.fri', 'weekday.sat', 'weekday.sun'];

function roomChips(room) {
  return [
    room.needsApproval ? `<span class="tag warn">${esc(t('room.needsApproval'))}</span>` : '',
    room.requiredTraining ? `<span class="tag">${esc(room.requiredTraining)}</span>` : '',
  ].join('');
}

function calendar(ui, roomId, today) {
  if (!ui.cal[roomId]) ui.cal[roomId] = { monday: mondayOf(today), selected: today };
  const cal = ui.cal[roomId];
  if (cal.selected < cal.monday || cal.selected > addDays(cal.monday, 6)) cal.selected = cal.monday;
  return cal;
}

export function renderRooms(ctx) {
  const cards = ctx.state.rooms.map((room) => `<a class="card card-link stack" href="#/rooms/${esc(room.id)}">
    <div class="head"><h2>${esc(roomLabel(room))}</h2></div>
    <p class="muted small">${esc(roomBlurb(room))}</p>
    <div class="tags">${roomChips(room)}</div>
  </a>`).join('');
  const extra = ctx.isProf ? `<a class="btn ghost" href="#/room-admin">${esc(t('room.manage'))}</a>` : '';
  return `<section class="stack"><div class="head"><h2>${esc(t('room.title'))}</h2>${extra}</div>${cards}<a class="section-link" href="#/bookings">${esc(t('room.myBookings'))}</a></section>`;
}

export function renderRoom(ctx) {
  const room = ctx.state.rooms.find((item) => item.id === ctx.route.parts[1]);
  if (!room) return missing(t('room.missing'));
  const cal = calendar(ctx.ui, room.id, ctx.today);
  const days = Array.from({ length: 7 }, (_, index) => addDays(cal.monday, index));
  const coverage = room.requiredTraining
    ? bestCoverage(ctx.state.trainings, ctx.me.id, room.requiredTraining, ctx.today)
    : { status: 'valid' };
  let warn = '';
  if (coverage.status === 'missing') warn = `<p class="alert">${esc(t('room.trainingMissing', { level: room.requiredTraining }))}</p>`;
  if (coverage.status === 'expired') warn = `<p class="alert">${esc(t('room.trainingExpired', { level: room.requiredTraining }))}</p>`;
  if (coverage.status === 'expiring') warn = `<p class="note">${esc(t('room.trainingSoon', { level: room.requiredTraining, date: coverage.record.expiresOn }))}</p>`;
  return `<section class="stack">
    <div>
      <p class="eyebrow">${esc(t('room.title'))}</p>
      <h2>${esc(roomLabel(room))}</h2>
      <p class="muted small" style="margin-top:4px">${esc(roomBlurb(room))}</p>
      <div class="tags" style="margin-top:8px">${roomChips(room)}</div>
    </div>
    ${warn}
    <div class="week-nav">
      <button type="button" data-action="shift-week" data-room="${esc(room.id)}" data-dir="-1">${esc(t('room.prevWeek'))}</button>
      <strong>${formatShort(cal.monday)}–${formatShort(addDays(cal.monday, 6))}</strong>
      <button type="button" data-action="shift-week" data-room="${esc(room.id)}" data-dir="1">${esc(t('room.nextWeek'))}</button>
    </div>
    <div class="days">${days.map((date, index) => {
      const has = ctx.state.bookings.some((row) => row.roomId === room.id && row.date === date && isBlocking(row.status));
      return `<button type="button" class="day ${date === cal.selected ? 'is-on' : ''} ${date === ctx.today ? 'is-today' : ''}" data-action="pick-day" data-room="${esc(room.id)}" data-date="${date}"><small>${esc(t(WEEKDAYS[index]))}</small><b>${Number(date.slice(8))}</b>${has ? '<i class="dot"></i>' : ''}</button>`;
    }).join('')}</div>
    <h3>${esc(formatDate(cal.selected))}</h3>
    <div class="list">${daySlots(ctx, room, cal.selected)}</div>
  </section>`;
}

function daySlots(ctx, room, date) {
  const bookings = ctx.state.bookings.filter((row) => row.roomId === room.id && row.date === date && isBlocking(row.status));
  const html = [];
  let hour = DAY_START;
  while (hour < DAY_END) {
    const hit = bookings.find((row) => row.start <= hour && row.end > hour);
    if (hit && hit.start === hour) {
      html.push(busySlot(ctx, hit));
      hour = Math.max(hit.end, hour + 1);
    } else if (hit) {
      hour += 1;
    } else if (date < ctx.today) {
      html.push(`<article class="slot"><span class="muted">${esc(t('room.past', { time: hourLabel(hour) }))}</span></article>`);
      hour += 1;
    } else {
      html.push(`<button type="button" class="slot-free" data-action="start-book" data-room="${esc(room.id)}" data-date="${date}" data-start="${hour}">${esc(t('room.free', { time: hourLabel(hour) }))}</button>`);
      hour += 1;
    }
  }
  return html.join('');
}

function busySlot(ctx, booking) {
  const canCancel = booking.date >= ctx.today && (ctx.isProf || booking.userId === ctx.me.id);
  return `<article class="slot is-${esc(booking.status)}">
    <div class="row">
      <div class="grow">
        <strong>${hourLabel(booking.start)}–${hourLabel(booking.end)}</strong>
        <p>${esc(personName(ctx.state, booking.userId))}</p>
        <p class="muted small">${esc(booking.purpose)}</p>
      </div>
      <span class="tag ${STATUS_CLASS[booking.status] || ''}">${esc(L('status', booking.status))}</span>
    </div>
    ${canCancel ? `<button type="button" class="btn ghost small" data-action="cancel-booking" data-id="${esc(booking.id)}" data-confirm="${esc(t('room.cancelConfirm'))}">${esc(t('room.cancel'))}</button>` : ''}
  </article>`;
}

export function bookingSheet(ctx) {
  const draft = ctx.ui.booking;
  if (!draft) return '';
  const room = ctx.state.rooms.find((item) => item.id === draft.roomId);
  if (!room) return '';
  return `<div class="sheet">
    <form class="sheet-card stack" data-action="confirm-book">
      <div class="handle"></div>
      <h2>${esc(t('room.bookTitle', { name: roomLabel(room) }))}</h2>
      <p class="muted">${esc(t('room.bookAs', { date: formatDate(draft.date), time: hourLabel(draft.start), name: ctx.me.name }))}</p>
      ${room.needsApproval ? `<p class="note">${esc(t('room.needsNote'))}</p>` : ''}
      ${ctx.ui.bookingError ? `<p class="alert">${esc(ctx.ui.bookingError)}</p>` : ''}
      <label class="field"><span>${esc(t('room.duration'))}</span><select name="hours"><option value="1">${esc(t('room.hour1'))}</option><option value="2">${esc(t('room.hour2'))}</option><option value="3">${esc(t('room.hour3'))}</option><option value="4">${esc(t('room.hour4'))}</option></select></label>
      <label class="field"><span>${esc(t('room.purpose'))}</span><input name="purpose" required placeholder="${esc(t('room.purposePh'))}"></label>
      <button class="btn full" type="submit">${esc(t('room.submit'))}</button>
      <button class="btn ghost full" type="button" data-action="close-book">${esc(t('room.later'))}</button>
    </form>
  </div>`;
}

export function renderBookings(ctx) {
  const rows = ctx.state.bookings
    .filter((row) => row.userId === ctx.me.id)
    .sort((a, b) => b.date.localeCompare(a.date) || b.start - a.start);
  return `<section class="stack"><h2>${esc(t('room.myBookings'))}</h2><div class="list">${rows.length ? rows.map((row) => bookingCard(ctx, row)).join('') : `<p class="empty">${esc(t('room.emptyBookings'))}</p>`}</div></section>`;
}

export function renderApprovals(ctx) {
  if (!ctx.isProf) return locked();
  const rows = ctx.state.bookings.filter((row) => row.status === 'pending');
  return `<section class="stack"><h2>${esc(t('room.approvals'))}</h2><div class="list">${rows.length ? rows.map((row) => `${bookingCard(ctx, row)}<div class="actions"><button type="button" class="btn" data-action="decide" data-id="${esc(row.id)}" data-status="approved">${esc(t('room.approve'))}</button><button type="button" class="btn ghost" data-action="decide" data-id="${esc(row.id)}" data-status="rejected">${esc(t('room.reject'))}</button></div>`).join('') : `<p class="empty">${esc(t('room.noPending'))}</p>`}</div></section>`;
}

export function renderUsage(ctx) {
  if (!ctx.isProf) return locked();
  const rows = [...ctx.state.bookings].sort((a, b) => b.date.localeCompare(a.date) || b.start - a.start);
  return `<section class="stack"><h2>${esc(t('room.usage'))}</h2><div class="list">${rows.map((row) => bookingCard(ctx, row)).join('')}</div></section>`;
}

function bookingCard(ctx, row) {
  const room = ctx.state.rooms.find((item) => item.id === row.roomId);
  const canCancel = isBlocking(row.status) && row.date >= ctx.today && (ctx.isProf || row.userId === ctx.me.id);
  return `<article class="card stack">
    <div class="row"><strong>${esc(roomLabel(room) || t('room.title'))}</strong><span class="tag ${STATUS_CLASS[row.status] || ''}">${esc(L('status', row.status))}</span></div>
    <p>${esc(formatDate(row.date))} ${hourLabel(row.start)}–${hourLabel(row.end)}</p>
    <p class="muted small">${esc(personName(ctx.state, row.userId))}・${esc(row.purpose)}</p>
    ${canCancel ? `<button type="button" class="btn ghost small" data-action="cancel-booking" data-id="${esc(row.id)}" data-confirm="${esc(t('room.cancelConfirm'))}">${esc(t('room.cancelShort'))}</button>` : ''}
  </article>`;
}

export function renderRoomAdmin(ctx) {
  if (!ctx.isProf) return locked();
  const id = ctx.route.parts[1];
  if (!id) {
    return `<section class="stack">
      <div class="head"><h2>${esc(t('room.admin'))}</h2><a class="btn ghost" href="#/room-admin/new">${esc(t('room.add'))}</a></div>
      ${ctx.state.rooms.map((room) => `<a class="card card-link" href="#/room-admin/${esc(room.id)}"><strong>${esc(roomLabel(room))}</strong><p class="muted small">${esc(room.needsApproval ? t('room.needsApproval') : t('room.noApproval'))}${room.requiredTraining ? `・${esc(room.requiredTraining)}` : ''}</p></a>`).join('')}
    </section>`;
  }
  const room = id === 'new' ? { id: '', name: '', description: '', needsApproval: false, requiredTraining: '' } : ctx.state.rooms.find((item) => item.id === id);
  if (!room) return missing(t('room.notFound'));
  return `<section class="stack">
    <h2>${esc(room.id ? t('room.edit') : t('room.create'))}</h2>
    <form class="stack" data-action="save-room">
      <input type="hidden" name="id" value="${esc(room.id)}">
      <label class="field"><span>${esc(t('room.name'))}</span><input name="name" required value="${esc(room.name)}"></label>
      <label class="field"><span>${esc(t('room.description'))}</span><textarea name="description">${esc(room.description)}</textarea></label>
      <label class="check"><input type="checkbox" name="needsApproval" ${room.needsApproval ? 'checked' : ''}>${esc(t('room.approvalCheck'))}</label>
      <label class="field"><span>${esc(t('room.training'))}</span>
        <select name="requiredTraining">
          <option value="" ${room.requiredTraining ? '' : 'selected'}>${esc(t('room.trainingNone'))}</option>
          <option value="BSL-2" ${room.requiredTraining === 'BSL-2' ? 'selected' : ''}>BSL-2</option>
          <option value="BSL-3" ${room.requiredTraining === 'BSL-3' ? 'selected' : ''}>BSL-3</option>
        </select>
      </label>
      <button class="btn full" type="submit">${esc(t('room.save'))}</button>
    </form>
  </section>`;
}

function missing(text) {
  return `<section class="stack"><p class="empty">${esc(text)}</p><a href="#/rooms">${esc(t('room.back'))}</a></section>`;
}

function locked() {
  return `<section class="stack"><p class="empty">${esc(t('room.professorOnly'))}</p><a href="#/">${esc(t('room.home'))}</a></section>`;
}
