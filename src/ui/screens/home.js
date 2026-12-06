import { trainingAlerts } from '../../domain/biosafety.js';
import { isBlocking } from '../../domain/booking.js';
import { daysBetween, hourLabel } from '../../domain/dates.js';
import { isLowStock } from '../../domain/stock.js';
import { L, formatDate, greetingKey, roomLabel, t } from '../../i18n.js';
import { esc, personName } from '../html.js';
import { announcementPreview } from './board.js';
import { recommendedReading } from './academic.js';

const STAGES = ['計畫書', '實驗中', '撰寫中', '口試', '已畢業'];

export function renderHome(ctx) {
  const { state, today, me, isProf } = ctx;
  const greet = t(greetingKey());
  const hello = isProf
    ? t('hello.professor', { greet })
    : t('hello.student', { greet, name: me.name });
  const duty = state.users.find((user) => user.id === state.duty.userId);
  const low = state.items.filter(isLowStock);
  const openReports = state.reports.filter((row) => row.status !== '已解決');
  const pending = state.bookings.filter((row) => row.status === 'pending');
  const todays = state.bookings
    .filter((row) => row.date === today && isBlocking(row.status))
    .sort((a, b) => a.start - b.start);
  const mine = todays.filter((row) => row.userId === me.id);
  const alerts = trainingAlerts(state.trainings, today);
  const dateLine = isProf
    ? t('home.dutyNamed', { date: formatDate(today), name: duty?.name || t('thesis.unassigned') })
    : (me.id === duty?.id ? t('home.dutyToday', { date: formatDate(today) }) : formatDate(today));

  if (!isProf) {
    return `<section class="stack">
      <div class="greet">
        <p class="eyebrow">${esc(t('home.eyebrow'))}</p>
        <h1>${esc(hello)}</h1>
        <p class="muted">${esc(dateLine)}</p>
      </div>
      ${announcementPreview(ctx)}
      ${me.id === duty?.id ? `<a class="card card-link" href="#/restock"><div class="row"><div><h2>${esc(t('home.restockTitle'))}</h2><p class="muted">${esc(t('home.restockLow', { count: low.length }))}</p></div><b style="font-size:28px;color:var(--red)">${low.length}</b></div></a>` : ''}
      <article class="card stack">
        <h2>${esc(t('home.todayMine'))}</h2>
        ${mine.length ? mine.map((row) => bookingLine(state, row)).join('') : `<p class="empty">${esc(t('home.noBookings'))} <a href="#/rooms">${esc(t('home.goBook'))}</a></p>`}
      </article>
      <a class="card card-link" href="#/thesis">
        <p class="eyebrow">${esc(t('home.myThesis'))}</p>
        <h2>${esc(me.thesisTitle)}</h2>
        <p class="muted" style="margin-top:6px">${esc(L('degree', me.degree))}・${esc(L('stage', me.stage))}・${esc(t('thesis.expected', { date: me.expectedGrad }))}</p>
      </a>
      ${recommendedReading(ctx, me)}
      ${myTraining(state, me)}
    </section>`;
  }

  const counts = Object.fromEntries(STAGES.map((stage) => [stage, state.users.filter((user) => user.stage === stage).length]));
  const projects = state.projects.filter((project) => project.status === '執行中');
  return `<section class="stack">
    <div class="greet">
      <p class="eyebrow">${esc(t('home.eyebrow'))}</p>
      <h1>${esc(hello)}</h1>
      <p class="muted">${esc(dateLine)}</p>
    </div>
    ${announcementPreview(ctx)}
    <div class="stats">
      <a class="stat" href="#/usage"><b>${todays.length}</b><span>${esc(t('home.todayMine'))}</span></a>
      <a class="stat ${pending.length ? 'warn' : ''}" href="#/approvals"><b>${pending.length}</b><span>${esc(t('home.pendingShort'))}</span></a>
      <a class="stat ${low.length ? 'warn' : ''}" href="#/restock"><b>${low.length}</b><span>${esc(t('home.lowStock'))}</span></a>
      <a class="stat ${openReports.length ? 'warn' : ''}" href="#/reports"><b>${openReports.length}</b><span>${esc(t('reports.title'))}</span></a>
    </div>
    <article class="card stack">
      <div class="head"><h2>${esc(t('home.todayRooms'))}</h2><a class="section-link" href="#/rooms">${esc(t('home.book'))}</a></div>
      ${todays.length ? todays.map((row) => bookingLine(state, row)).join('') : `<p class="empty">${esc(t('home.noneToday'))}</p>`}
    </article>
    ${pending.length ? `<article class="card stack"><div class="head"><h2>${esc(t('home.pending'))}</h2><a class="section-link" href="#/approvals">${esc(t('home.all'))}</a></div>${pending.map((row) => `<div class="person"><p><strong>${esc(personName(state, row.userId))}</strong>・${esc(roomName(state, row.roomId))}</p><p class="muted small">${esc(formatDate(row.date))} ${hourLabel(row.start)}–${hourLabel(row.end)}・${esc(row.purpose)}</p><div class="actions" style="margin-top:8px"><button type="button" class="btn small" data-action="decide" data-id="${esc(row.id)}" data-status="approved">${esc(t('room.approve'))}</button><button type="button" class="btn ghost small" data-action="decide" data-id="${esc(row.id)}" data-status="rejected">${esc(t('room.reject'))}</button></div></div>`).join('')}</article>` : ''}
    <article class="card stack">
      <div class="head"><h2>${esc(t('home.stages'))}</h2><a class="section-link" href="#/thesis">${esc(t('home.students'))}</a></div>
      <div class="stages">${STAGES.map((stage) => `<div><b>${counts[stage]}</b><span>${esc(L('stage', stage))}</span></div>`).join('')}</div>
    </article>
    <article class="card stack">
      <div class="head"><h2>${esc(t('home.projects'))}</h2><a class="section-link" href="#/projects">${esc(t('home.all'))}</a></div>
      ${projects.map((project) => {
        const left = daysBetween(today, project.end);
        const remain = left < 0 ? t('home.ended') : t('home.daysLeft', { count: left });
        return `<a class="person card-link" href="#/projects/${esc(project.id)}"><strong>${esc(project.name)}</strong><p class="muted small">${esc(remain)}・${esc(t('home.progress', { progress: project.progress }))}</p><div class="progress" style="margin-top:6px"><span style="width:${project.progress}%"></span></div></a>`;
      }).join('')}
    </article>
    ${alerts.length ? `<article class="card stack"><div class="head"><h2>${esc(t('home.alerts'))}</h2><a class="section-link" href="#/biosafety">${esc(t('home.biosafety'))}</a></div>${alerts.slice(0, 4).map((row) => `<p class="row"><span>${esc(personName(state, row.userId))}・${esc(row.level)}</span><span class="tag ${row.status === 'expired' ? 'bad' : 'warn'}">${esc(L('training', row.status))}</span></p>`).join('')}</article>` : ''}
    ${low.length ? `<article class="card stack"><div class="head"><h2>${esc(t('home.lowStock'))}</h2><a class="section-link" href="#/restock">${esc(t('home.restockLink'))}</a></div>${low.slice(0, 4).map((item) => `<p class="row"><span>${esc(item.name)}</span><span class="tag bad">${item.stock}／${item.safetyStock} ${esc(item.unit)}</span></p>`).join('')}</article>` : ''}
    ${openReports.length ? `<article class="card stack"><div class="head"><h2>${esc(t('home.reports'))}</h2><a class="section-link" href="#/reports">${esc(t('home.reportLink'))}</a></div>${openReports.map((row) => `<a class="person card-link" href="#/reports/${esc(row.id)}"><strong>${esc(instrumentName(state, row.instrumentId))}</strong><p class="muted small">${esc(L('severity', row.severity))}・${esc(L('report', row.status))}</p></a>`).join('')}</article>` : ''}
  </section>`;
}

function bookingLine(state, row) {
  const room = state.rooms.find((item) => item.id === row.roomId);
  const pending = row.status === 'pending' ? `・${t('home.pendingShort')}` : '';
  return `<div class="person"><strong>${esc(roomLabel(room) || t('room.title'))}</strong><p class="muted small">${hourLabel(row.start)}–${hourLabel(row.end)}・${esc(personName(state, row.userId))}${esc(pending)}</p><p class="small">${esc(row.purpose)}</p></div>`;
}

function roomName(state, id) {
  return roomLabel(state.rooms.find((room) => room.id === id)) || t('room.title');
}

function instrumentName(state, id) {
  return state.instruments.find((item) => item.id === id)?.name || t('reports.instrument');
}

function myTraining(state, me) {
  const rows = state.trainings.filter((row) => row.userId === me.id);
  if (!rows.length) return `<article class="card"><h2>${esc(t('home.myTraining'))}</h2><p class="empty">${esc(t('home.noTraining'))}</p></article>`;
  return `<article class="card stack"><div class="head"><h2>${esc(t('home.myTraining'))}</h2><a class="section-link" href="#/biosafety">${esc(t('home.records'))}</a></div>${rows.map((row) => `<p class="row"><span>${esc(row.courseName)}</span><span class="muted small">${esc(t('home.expires', { date: row.expiresOn }))}</span></p>`).join('')}</article>`;
}
