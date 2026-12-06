import { assessTraining } from '../../domain/biosafety.js';
import { L, formatStamp, t } from '../../i18n.js';
import { esc, personName, safeImage } from '../html.js';

const TRAINING_CLASS = { valid: '', expiring: 'warn', expired: 'bad', missing: 'flat' };
const REPORT_STATUSES = ['待處理', '處理中', '已解決'];
const SEVERITIES = ['低', '中', '高'];
const AUTOCLAVE = ['合格', '不合格', '待確認'];

export function renderBiosafety(ctx) {
  const page = ctx.route.parts[1] || 'training';
  return `<section class="stack">
    <h2>${esc(t('safety.title'))}</h2>
    <div class="subnav">
      <a href="#/biosafety" class="${page === 'training' ? 'is-on' : ''}">${esc(t('safety.training'))}</a>
      <a href="#/biosafety/entry">${esc(t('safety.entry'))}</a>
      <a href="#/biosafety/autoclave">${esc(t('safety.autoclave'))}</a>
    </div>
    ${page === 'entry' ? entryPage(ctx) : page === 'autoclave' ? autoclavePage(ctx) : trainingPage(ctx)}
  </section>`;
}

function trainingPage(ctx) {
  const rows = [...ctx.state.trainings].sort((a, b) => a.expiresOn.localeCompare(b.expiresOn) || a.userId.localeCompare(b.userId));
  return `<div class="stack">
    <div class="list">${rows.map((row) => {
      const status = assessTraining(row, ctx.today);
      return `<article class="card row"><div><strong>${esc(personName(ctx.state, row.userId))}</strong><p class="muted small">${esc(row.courseName)}</p><p class="small">${esc(t('safety.expires', { date: row.expiresOn }))}</p></div><span class="tag ${TRAINING_CLASS[status]}">${esc(L('training', status))}</span></article>`;
    }).join('')}</div>
    ${ctx.isProf ? `<form class="card stack" data-action="save-training"><h3>${esc(t('safety.addTraining'))}</h3><label class="field"><span>${esc(t('safety.person'))}</span><select name="userId">${ctx.state.users.map((user) => `<option value="${esc(user.id)}">${esc(user.name)}</option>`).join('')}</select></label><label class="field"><span>${esc(t('safety.level'))}</span><select name="level"><option>BSL-2</option><option>BSL-3</option></select></label><label class="field"><span>${esc(t('safety.completed'))}</span><input type="date" name="completedOn" required value="${esc(ctx.today)}"></label><label class="field"><span>${esc(t('safety.expiresOn'))}</span><input type="date" name="expiresOn" required></label><button class="btn full" type="submit">${esc(t('safety.save'))}</button></form>` : ''}
  </div>`;
}

function entryPage(ctx) {
  const logs = [...ctx.state.entryLogs].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);
  const latest = ctx.state.entryLogs.filter((row) => row.userId === ctx.me.id).sort((a, b) => b.at.localeCompare(a.at))[0];
  const last = latest ? (latest.direction === 'in' ? t('safety.lastIn') : t('safety.lastOut')) : '';
  return `<div class="stack">
    <p class="muted small">${esc(t('safety.entryHelp'))} ${esc(last)}</p>
    <form class="stack" data-action="add-entry">
      <label class="field"><span>${esc(t('safety.note'))}</span><input name="note" placeholder="${esc(t('safety.notePh'))}"></label>
      <div class="actions">
        <button class="btn" type="submit" name="direction" value="in">${esc(t('safety.enter'))}</button>
        <button class="btn ghost" type="submit" name="direction" value="out">${esc(t('safety.leave'))}</button>
      </div>
    </form>
    <div class="list">${logs.map((row) => `<article class="card"><strong>${esc(personName(ctx.state, row.userId))}</strong> ${esc(row.direction === 'in' ? t('safety.entered') : t('safety.left'))}<p class="muted small">${esc(formatStamp(row.at))} ${esc(row.note)}</p></article>`).join('')}</div>
  </div>`;
}

function autoclavePage(ctx) {
  const logs = [...ctx.state.autoclaveLogs].sort((a, b) => b.at.localeCompare(a.at));
  return `<div class="stack">
    <form class="card stack" data-action="add-autoclave">
      <h3>${esc(t('safety.autoclaveNew'))}</h3>
      <label class="field"><span>${esc(t('safety.load'))}</span><input name="load" required placeholder="${esc(t('safety.loadPh'))}"></label>
      <label class="field"><span>${esc(t('safety.result'))}</span><select name="result">${AUTOCLAVE.map((result) => `<option value="${result}">${esc(L('autoclave', result))}</option>`).join('')}</select></label>
      <label class="field"><span>${esc(t('safety.note'))}</span><input name="note"></label>
      <button class="btn full" type="submit">${esc(t('safety.log'))}</button>
    </form>
    <div class="list">${logs.map((row) => `<article class="card"><div class="row"><strong>${esc(row.load)}</strong><span class="tag ${row.result === '合格' ? '' : 'bad'}">${esc(L('autoclave', row.result))}</span></div><p class="muted small">${esc(formatStamp(row.at))}・${esc(personName(ctx.state, row.operatorId))} ${esc(row.note)}</p></article>`).join('')}</div>
  </div>`;
}

export function renderReports(ctx) {
  const part = ctx.route.parts[1];
  if (part === 'new') return reportForm(ctx);
  if (part) return reportDetail(ctx, part);
  const rows = [...ctx.state.reports].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return `<section class="stack">
    <div class="head"><h2>${esc(t('reports.title'))}</h2><a class="btn" href="#/reports/new">${esc(t('reports.new'))}</a></div>
    <div class="list">${rows.map((row) => `<a class="card card-link" href="#/reports/${esc(row.id)}"><div class="row"><strong>${esc(instrument(ctx, row.instrumentId))}</strong><span class="tag ${row.status === '已解決' ? '' : row.severity === '高' ? 'bad' : 'warn'}">${esc(L('report', row.status))}</span></div><p class="small" style="margin-top:6px">${esc(row.description)}</p><p class="muted small">${esc(L('severity', row.severity))}・${esc(t('reports.by', { name: personName(ctx.state, row.reporterId) }))}</p></a>`).join('')}</div>
  </section>`;
}

function reportForm(ctx) {
  return `<section class="stack">
    <h2>${esc(t('reports.form'))}</h2>
    <form class="stack" data-action="save-report">
      <label class="field"><span>${esc(t('reports.instrument'))}</span><select name="instrumentId">${ctx.state.instruments.map((item) => `<option value="${esc(item.id)}">${esc(item.name)}・${esc(item.location)}</option>`).join('')}</select></label>
      <label class="field"><span>${esc(t('reports.severity'))}</span><select name="severity">${SEVERITIES.map((severity) => `<option value="${severity}" ${severity === '中' ? 'selected' : ''}>${esc(L('severity', severity))}</option>`).join('')}</select></label>
      <label class="field"><span>${esc(t('reports.what'))}</span><textarea name="description" required placeholder="${esc(t('reports.whatPh'))}"></textarea></label>
      <label class="field"><span>${esc(t('reports.photo'))}</span><input name="photo" type="file" accept="image/*" capture="environment"></label>
      <button class="btn full" type="submit">${esc(t('reports.submit'))}</button>
    </form>
  </section>`;
}

function reportDetail(ctx, id) {
  const report = ctx.state.reports.find((row) => row.id === id);
  if (!report) return `<section class="stack"><p class="empty">${esc(t('reports.missing'))}</p></section>`;
  const photo = safeImage(report.photo);
  return `<section class="stack">
    <article class="card stack">
      <div class="row"><h2>${esc(instrument(ctx, report.instrumentId))}</h2><span class="tag ${report.severity === '高' ? 'bad' : 'warn'}">${esc(L('severity', report.severity))}</span></div>
      <p>${esc(report.description)}</p>
      <p class="muted small">${esc(t('reports.when', { name: personName(ctx.state, report.reporterId), when: formatStamp(report.createdAt), status: L('report', report.status) }))}</p>
      ${photo ? `<img class="photo" alt="${esc(t('reports.photoAlt'))}" src="${photo}">` : ''}
      ${report.notes ? `<p class="note">${esc(report.notes)}</p>` : ''}
    </article>
    ${ctx.isProf ? `<form class="card stack" data-action="update-report"><input type="hidden" name="id" value="${esc(report.id)}"><label class="field"><span>${esc(t('reports.status'))}</span><select name="status">${REPORT_STATUSES.map((status) => `<option value="${status}" ${status === report.status ? 'selected' : ''}>${esc(L('report', status))}</option>`).join('')}</select></label><label class="field"><span>${esc(t('reports.handler'))}</span><select name="handlerId"><option value="">${esc(t('reports.unassigned'))}</option>${ctx.state.users.map((user) => `<option value="${esc(user.id)}" ${user.id === report.handlerId ? 'selected' : ''}>${esc(user.name)}</option>`).join('')}</select></label><label class="field"><span>${esc(t('reports.notes'))}</span><textarea name="notes">${esc(report.notes)}</textarea></label><button class="btn full" type="submit">${esc(t('reports.update'))}</button></form>` : ''}
  </section>`;
}

function instrument(ctx, id) {
  return ctx.state.instruments.find((item) => item.id === id)?.name || t('reports.instrument');
}
