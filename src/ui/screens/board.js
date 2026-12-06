import { CATEGORIES, isUnread, readership, visibleAnnouncements } from '../../domain/announcements.js';
import { L, formatStamp, t } from '../../i18n.js';
import { esc, personName } from '../html.js';

const CATEGORY_CLASS = { 生物安全: 'bad', 儀器保養: 'warn', 會議: '', 一般: 'flat' };

export function announcementPreview(ctx) {
  const rows = visibleAnnouncements(ctx.state.announcements, ctx.today).slice(0, 2);
  return `<article class="card stack">
    <div class="head"><h2>${esc(t('board.titleShort'))}</h2><a class="section-link" href="#/board">${esc(t('board.all'))}</a></div>
    ${rows.length ? rows.map((row) => previewRow(ctx, row)).join('') : `<p class="empty">${esc(t('board.none'))} <a href="#/board/new">${esc(t('board.write'))}</a></p>`}
  </article>`;
}

function previewRow(ctx, row) {
  const unread = isUnread(row, ctx.me.id);
  return `<a class="person card-link" href="#/board/${esc(row.id)}">
    <div class="row"><strong>${esc(row.title)}</strong>${unread ? `<span class="tag warn">${esc(t('board.unread'))}</span>` : ''}</div>
    <p class="muted small">${row.pinned ? `${esc(t('board.pinned'))}・` : ''}${esc(L('announce', row.category))}・${esc(personName(ctx.state, row.authorId))}・${esc(formatStamp(row.createdAt))}</p>
  </a>`;
}

export function renderBoard(ctx) {
  const id = ctx.route.parts[1];
  if (id === 'new') return announcementForm(ctx, null);
  if (id && ctx.route.parts[2] === 'edit') return announcementForm(ctx, id);
  if (id) return announcementDetail(ctx, id);
  const rows = visibleAnnouncements(ctx.state.announcements, ctx.today);
  return `<section class="stack">
    <div class="head"><h2>${esc(t('board.heading'))}</h2><a class="btn" href="#/board/new">${esc(t('board.post'))}</a></div>
    <p class="muted small">${esc(t('board.help'))}</p>
    <div class="list">${rows.length ? rows.map((row) => boardCard(ctx, row)).join('') : `<p class="empty">${esc(t('board.noneActive'))}</p>`}</div>
  </section>`;
}

function boardCard(ctx, row) {
  const unread = isUnread(row, ctx.me.id);
  return `<a class="card card-link stack" href="#/board/${esc(row.id)}">
    <div class="row">
      <span class="tag ${CATEGORY_CLASS[row.category] || ''}">${esc(L('announce', row.category))}</span>
      <span class="tags">${row.pinned ? `<span class="tag">${esc(t('board.pinned'))}</span>` : ''}${unread ? `<span class="tag warn">${esc(t('board.unread'))}</span>` : `<span class="tag flat">${esc(t('board.read'))}</span>`}</span>
    </div>
    <strong>${esc(row.title)}</strong>
    <p class="muted small">${esc(personName(ctx.state, row.authorId))}・${esc(formatStamp(row.createdAt))}${row.expiresOn ? `・${esc(t('board.expires', { date: row.expiresOn }))}` : ''}</p>
  </a>`;
}

function announcementDetail(ctx, id) {
  const row = (ctx.state.announcements || []).find((item) => item.id === id);
  if (!row) return `<section class="stack"><p class="empty">${esc(t('board.missing'))}</p><a href="#/board">${esc(t('board.back'))}</a></section>`;
  const mine = row.authorId === ctx.me.id;
  const unread = isUnread(row, ctx.me.id);
  const people = readership(row, ctx.state.users);
  return `<section class="stack">
    <article class="card stack">
      <div class="tags"><span class="tag ${CATEGORY_CLASS[row.category] || ''}">${esc(L('announce', row.category))}</span>${row.pinned ? `<span class="tag">${esc(t('board.pinned'))}</span>` : ''}${unread ? `<span class="tag warn">${esc(t('board.unread'))}</span>` : ''}</div>
      <h2>${esc(row.title)}</h2>
      <p class="muted small">${esc(personName(ctx.state, row.authorId))}・${esc(formatStamp(row.createdAt))}${row.expiresOn ? `・${esc(t('board.until', { date: row.expiresOn }))}` : ''}</p>
      <p>${esc(row.body)}</p>
    </article>
    ${unread ? `<button type="button" class="btn" data-action="mark-read" data-id="${esc(row.id)}">${esc(t('board.markRead'))}</button>` : ''}
    <div class="actions">
      ${mine ? `<a class="btn ghost" href="#/board/${esc(row.id)}/edit">${esc(t('board.edit'))}</a>` : ''}
      ${ctx.isProf ? `<button type="button" class="btn ghost" data-action="pin-announcement" data-id="${esc(row.id)}" data-pinned="${row.pinned ? '0' : '1'}">${esc(row.pinned ? t('board.unpin') : t('board.pin'))}</button>` : ''}
      ${mine || ctx.isProf ? `<button type="button" class="btn danger" data-action="delete-announcement" data-id="${esc(row.id)}" data-confirm="${esc(t('board.deleteConfirm'))}">${esc(t('board.delete'))}</button>` : ''}
    </div>
    ${ctx.isProf ? `<article class="card stack"><h3>${esc(t('board.who'))}</h3><p class="small">${esc(t('board.readBy', { names: people.read.map((user) => user.name).join('、') || t('board.nobody') }))}</p><p class="small">${esc(t('board.unreadBy', { names: people.unread.map((user) => user.name).join('、') || t('board.everyone') }))}</p></article>` : ''}
  </section>`;
}

function announcementForm(ctx, id) {
  const current = id ? (ctx.state.announcements || []).find((row) => row.id === id) : null;
  if (id && !current) return `<section class="stack"><p class="empty">${esc(t('board.missing'))}</p></section>`;
  if (current && current.authorId !== ctx.me.id) return `<section class="stack"><p class="empty">${esc(t('board.ownOnly'))}</p></section>`;
  const value = current || { id: '', title: '', body: '', category: '一般', expiresOn: '', pinned: false };
  return `<section class="stack">
    <h2>${esc(current ? t('board.editTitle') : t('board.newTitle'))}</h2>
    <form class="stack" data-action="save-announcement">
      <input type="hidden" name="id" value="${esc(value.id)}">
      <label class="field"><span>${esc(t('board.fieldTitle'))}</span><input name="title" required value="${esc(value.title)}"></label>
      <label class="field"><span>${esc(t('board.fieldCategory'))}</span><select name="category">${CATEGORIES.map((category) => `<option value="${category}" ${category === value.category ? 'selected' : ''}>${esc(L('announce', category))}</option>`).join('')}</select></label>
      <label class="field"><span>${esc(t('board.fieldBody'))}</span><textarea name="body" required>${esc(value.body)}</textarea></label>
      <label class="field"><span>${esc(t('board.fieldExpiry'))}</span><input type="date" name="expiresOn" value="${esc(value.expiresOn)}"></label>
      ${ctx.isProf ? `<label class="check"><input type="checkbox" name="pinned" ${value.pinned ? 'checked' : ''}>${esc(t('board.pin'))}</label>` : `<p class="muted small">${esc(t('board.pinHint'))}</p>`}
      <button class="btn full" type="submit">${esc(current ? t('board.save') : t('board.publish'))}</button>
    </form>
  </section>`;
}
