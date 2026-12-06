import { isLowStock, restockLabel, suggestedRestock, summarizeUsage } from '../../domain/stock.js';
import { BOX_COLS, BOX_ROWS, filterVials, vialsInBox } from '../../domain/vials.js';
import { L, formatStamp, t } from '../../i18n.js';
import { esc, personName } from '../html.js';

export function renderStocks(ctx) {
  const part = ctx.route.parts[1];
  if (part === 'stats') return renderStats(ctx);
  if (part === 'use') return renderWithdraw(ctx);
  if (part === 'new') return renderItemForm(ctx, null);
  if (part === 'edit') return renderItemForm(ctx, ctx.route.parts[2]);
  const low = ctx.state.items.filter(isLowStock).length;
  return `<section class="stack">
    <div class="head"><h2>${esc(t('stocks.title'))}</h2><a class="btn ghost" href="#/stocks/stats">${esc(t('stocks.stats'))}</a></div>
    <div class="actions">
      <a class="btn" href="#/stocks/use">${esc(t('stocks.withdraw'))}</a>
      ${ctx.isProf ? `<a class="btn ghost" href="#/stocks/new">${esc(t('stocks.add'))}</a>` : ''}
      ${ctx.me.id === ctx.state.duty.userId || ctx.isProf ? `<a class="btn ghost" href="#/restock">${esc(t('stocks.restockCount', { count: low }))}</a>` : ''}
    </div>
    ${ctx.isProf ? dutyPicker(ctx) : ''}
    <div class="list">${ctx.state.items.map((item) => itemCard(ctx, item)).join('')}</div>
  </section>`;
}

function dutyPicker(ctx) {
  const students = ctx.state.users.filter((user) => user.role === 'student');
  return `<form class="card stack" data-action="set-duty">
    <strong>${esc(t('stocks.duty'))}</strong>
    <label class="field"><span>${esc(t('stocks.dutyWho'))}</span>
      <select name="userId">${students.map((user) => `<option value="${esc(user.id)}" ${user.id === ctx.state.duty.userId ? 'selected' : ''}>${esc(user.name)}</option>`).join('')}</select>
    </label>
    <p class="muted small">${esc(t('stocks.dutyHint'))}</p>
    <button class="btn full" type="submit">${esc(t('stocks.dutySave'))}</button>
  </form>`;
}

function itemCard(ctx, item) {
  const low = isLowStock(item);
  return `<article class="card stack">
    <div class="row"><div><strong>${esc(item.name)}</strong><p class="muted small">${esc(L('stockCat', item.category))}・${esc(item.location || t('dash.none'))}</p></div><span class="tag ${low ? 'bad' : ''}">${esc(low ? L('restock', restockLabel(item)) : t('restock.ok'))}</span></div>
    <p>${item.stock} ${esc(item.unit)} <span class="muted small">${esc(t('stocks.safetyLine', { safety: item.safetyStock, target: item.targetStock }))}</span></p>
    <div class="actions">
      <a class="btn small" href="#/stocks/use?item=${esc(item.id)}">${esc(t('stocks.use'))}</a>
      ${ctx.isProf ? `<a class="btn ghost small" href="#/stocks/edit/${esc(item.id)}">${esc(t('stocks.edit'))}</a>` : ''}
    </div>
  </article>`;
}

function renderWithdraw(ctx) {
  const selected = ctx.route.query.item || ctx.state.items[0]?.id || '';
  const projects = ctx.state.projects.filter((project) => project.status !== '結案');
  return `<section class="stack">
    <h2>${esc(t('stocks.useTitle'))}</h2>
    <form class="stack" data-action="withdraw">
      <label class="field"><span>${esc(t('stocks.item'))}</span><select name="itemId">${ctx.state.items.map((item) => `<option value="${esc(item.id)}" ${item.id === selected ? 'selected' : ''}>${esc(t('stocks.remaining', { name: item.name, count: item.stock, unit: item.unit }))}</option>`).join('')}</select></label>
      <label class="field"><span>${esc(t('stocks.amount'))}</span><input name="amount" type="number" min="1" step="1" value="1" required></label>
      <label class="field"><span>${esc(t('stocks.forProject'))}</span><select name="projectId"><option value="">${esc(t('stocks.unspecified'))}</option>${projects.map((project) => `<option value="${esc(project.id)}">${esc(project.name)}</option>`).join('')}</select></label>
      <label class="field"><span>${esc(t('stocks.note'))}</span><input name="note" placeholder="${esc(t('stocks.notePh'))}"></label>
      <button class="btn full" type="submit">${esc(t('stocks.submitUse'))}</button>
    </form>
  </section>`;
}

function renderItemForm(ctx, id) {
  if (!ctx.isProf) return `<section class="stack"><p class="empty">${esc(t('stocks.editOnly'))}</p></section>`;
  const item = id ? ctx.state.items.find((row) => row.id === id) : null;
  if (id && !item) return `<section class="stack"><p class="empty">${esc(t('stocks.missing'))}</p></section>`;
  const current = item || { id: '', name: '', category: '耗材', unit: '盒', stock: 0, safetyStock: 1, targetStock: 2, location: '', vendor: '' };
  return `<section class="stack">
    <h2>${esc(item ? t('stocks.editTitle') : t('stocks.newTitle'))}</h2>
    <form class="stack" data-action="save-item">
      <input type="hidden" name="id" value="${esc(current.id)}">
      <label class="field"><span>${esc(t('stocks.fieldName'))}</span><input name="name" required value="${esc(current.name)}"></label>
      <label class="field"><span>${esc(t('stocks.fieldCategory'))}</span><input name="category" value="${esc(current.category)}"></label>
      <label class="field"><span>${esc(t('stocks.fieldUnit'))}</span><input name="unit" required value="${esc(current.unit)}"></label>
      <label class="field"><span>${esc(t('stocks.fieldStock'))}</span><input name="stock" type="number" min="0" step="1" required value="${esc(current.stock)}"></label>
      <label class="field"><span>${esc(t('stocks.fieldSafety'))}</span><input name="safetyStock" type="number" min="0" step="1" required value="${esc(current.safetyStock)}"></label>
      <label class="field"><span>${esc(t('stocks.fieldTarget'))}</span><input name="targetStock" type="number" min="1" step="1" required value="${esc(current.targetStock)}"></label>
      <label class="field"><span>${esc(t('stocks.fieldLocation'))}</span><input name="location" value="${esc(current.location)}"></label>
      <label class="field"><span>${esc(t('stocks.fieldVendor'))}</span><input name="vendor" value="${esc(current.vendor)}"></label>
      <button class="btn full" type="submit">${esc(t('stocks.save'))}</button>
    </form>
  </section>`;
}

export function renderStats(ctx) {
  const month = ctx.ui.statsMonth || ctx.today.slice(0, 7);
  const summary = summarizeUsage(ctx.state.usageLogs, month);
  const group = ctx.ui.statsGroup || 'item';
  const rows = group === 'student' ? summary.byStudent : group === 'project' ? summary.byProject : summary.byItem;
  const label = (row) => {
    if (group === 'student') return personName(ctx.state, row.id);
    if (group === 'project') return row.id ? (ctx.state.projects.find((project) => project.id === row.id)?.name || t('projects.title')) : t('stocks.noProject');
    const item = ctx.state.items.find((entry) => entry.id === row.id);
    return item ? `${item.name}（${item.unit}）` : row.id;
  };
  const max = Math.max(1, ...rows.map((row) => row.value));
  return `<section class="stack">
    <h2>${esc(t('stocks.monthTitle'))}</h2>
    <input type="month" data-action="stats-month" value="${esc(month)}">
    <div class="seg">
      <button type="button" class="${group === 'item' ? 'is-on' : ''}" data-action="stats-group" data-group="item">${esc(t('stocks.byItem'))}</button>
      <button type="button" class="${group === 'student' ? 'is-on' : ''}" data-action="stats-group" data-group="student">${esc(t('stocks.byStudent'))}</button>
      <button type="button" class="${group === 'project' ? 'is-on' : ''}" data-action="stats-group" data-group="project">${esc(t('stocks.byProject'))}</button>
    </div>
    <p class="muted small">${esc(group === 'item' ? t('stocks.itemHint') : t('stocks.countHint'))} ${esc(t('stocks.events', { count: summary.totalEvents }))}</p>
    ${rows.length ? `<div class="card bars">${rows.map((row) => `<div class="bar-row"><span class="bar-label">${esc(label(row))}</span><span class="bar-track"><span class="bar-fill" style="width:${(row.value / max) * 100}%"></span></span><span class="bar-value">${row.value}</span></div>`).join('')}</div>` : `<p class="empty">${esc(t('stocks.noUsage'))}</p>`}
  </section>`;
}

export function renderRestock(ctx) {
  const allowed = ctx.isProf || ctx.me.id === ctx.state.duty.userId;
  if (!allowed) return `<section class="stack"><p class="empty">${esc(t('stocks.restockDenied'))}</p></section>`;
  const duty = ctx.state.users.find((user) => user.id === ctx.state.duty.userId);
  const queue = ctx.state.items.filter(isLowStock);
  const history = [...ctx.state.usageLogs].filter((row) => row.kind === 'restock').sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
  return `<section class="stack">
    <div>
      <p class="eyebrow">${esc(t('duty.tag'))}</p>
      <h2>${esc(t('stocks.restockTitle'))}</h2>
      <p class="muted small">${esc(t('stocks.dutyLine', { name: duty?.name || t('thesis.unassigned'), count: queue.length }))}</p>
    </div>
    <div class="list">${queue.length ? queue.map((item) => {
      const amount = suggestedRestock(item);
      const label = restockLabel(item);
      return `<article class="card stack">
        <div class="row"><strong>${esc(item.name)}</strong><span class="tag ${label === '已訂購' ? 'warn' : 'bad'}">${esc(L('restock', label))}</span></div>
        <p class="small">${esc(t('stocks.now', { stock: item.stock, unit: item.unit, safety: item.safetyStock, amount }))}</p>
        <p class="muted small">${esc(item.location)}${item.vendor ? `・${esc(item.vendor)}` : ''}</p>
        <div class="actions">
          ${label === '待補' ? `<button type="button" class="btn ghost" data-action="order-item" data-id="${esc(item.id)}">${esc(t('stocks.orderedBtn'))}</button>` : ''}
          <button type="button" class="btn" data-action="restock" data-id="${esc(item.id)}">${esc(t('stocks.filledBtn'))}</button>
        </div>
      </article>`;
    }).join('') : `<p class="empty">${esc(t('stocks.noneLow'))}</p>`}</div>
    ${history.length ? `<article class="card stack"><h3>${esc(t('stocks.recent'))}</h3>${history.map((row) => `<p class="small">${esc(t('stocks.restockedLine', { when: formatStamp(row.at), name: personName(ctx.state, row.userId), item: ctx.state.items.find((item) => item.id === row.itemId)?.name || '', amount: row.amount }))}</p>`).join('')}</article>` : ''}
  </section>`;
}

export function renderVials(ctx) {
  const part = ctx.route.parts[1];
  if (part === 'new') return vialForm(ctx, null);
  if (part) return vialDetail(ctx, part);
  const kind = ctx.ui.kind || '';
  const rows = filterVials(ctx.state.vials.map((vial) => ({
    ...vial,
    haystack: `${vial.name} ${vial.strain} ${personName(ctx.state, vial.ownerId)} ${vial.kind}`,
  })), { q: ctx.ui.q, kind });
  return `<section class="stack">
    <div class="head"><h2>${esc(t('vials.title'))}</h2>${ctx.isProf ? `<a class="btn ghost" href="#/vials/new">${esc(t('vials.add'))}</a>` : ''}</div>
    <input id="q" data-live="q" value="${esc(ctx.ui.q)}" placeholder="${esc(t('vials.search'))}">
    <div class="chips">
      <button type="button" class="chip ${kind === '' ? 'is-on' : ''}" data-action="vial-kind" data-kind="">${esc(t('vials.all'))}</button>
      <button type="button" class="chip ${kind === '病毒株' ? 'is-on' : ''}" data-action="vial-kind" data-kind="病毒株">${esc(t('vial.virus'))}</button>
      <button type="button" class="chip ${kind === '細胞株' ? 'is-on' : ''}" data-action="vial-kind" data-kind="細胞株">${esc(t('vial.cell'))}</button>
    </div>
    <a class="btn ghost" href="#/box?freezer=fz80&rack=1&box=1">${esc(t('vials.box'))}</a>
    <div class="list">${rows.map((vial) => `<a class="card card-link" href="#/vials/${esc(vial.id)}"><div class="row"><strong>${esc(vial.name)}</strong><span class="tag ${vial.count <= 1 ? 'warn' : ''}">${esc(t('vials.tubes', { count: vial.count }))}</span></div><p class="muted small">${esc(L('vial', vial.kind))}・${esc(freezerName(ctx, vial.freezerId))}／${esc(vial.position)}</p></a>`).join('') || `<p class="empty">${esc(t('vials.empty'))}</p>`}</div>
  </section>`;
}

function vialDetail(ctx, id) {
  const vial = ctx.state.vials.find((row) => row.id === id);
  if (!vial) return `<section class="stack"><p class="empty">${esc(t('vials.missing'))}</p></section>`;
  const logs = ctx.state.vialLogs.filter((row) => row.vialId === vial.id).sort((a, b) => b.at.localeCompare(a.at));
  return `<section class="stack">
    <article class="card stack">
      <p class="eyebrow">${esc(L('vial', vial.kind))}</p>
      <h2>${esc(vial.name)}</h2>
      <div class="kv">
        <span>${esc(t('vials.strain'))}</span><b>${esc(vial.strain || t('dash.none'))}</b>
        <span>${esc(t('vials.passage'))}</span><b>P${vial.passage}</b>
        ${vial.kind === '病毒株' ? `<span>${esc(t('vials.titer'))}</span><b>${esc(vial.titer || t('dash.none'))} ${esc(vial.titerUnit || '')}</b>` : ''}
        <span>${esc(t('vials.frozen'))}</span><b>${esc(vial.freezeDate || t('dash.none'))}</b>
        <span>${esc(t('vials.owner'))}</span><b>${esc(personName(ctx.state, vial.ownerId))}</b>
        <span>${esc(t('vials.place'))}</span><b>${esc(t('vials.placeValue', { freezer: freezerName(ctx, vial.freezerId), rack: vial.rack, box: vial.box, position: vial.position }))}</b>
        <span>${esc(t('vials.count'))}</span><b>${vial.count}</b>
      </div>
      <a href="#/box?freezer=${esc(vial.freezerId)}&rack=${esc(vial.rack)}&box=${esc(vial.box)}">${esc(t('vials.openBox'))}</a>
    </article>
    ${vial.count > 0 ? `<form class="card stack" data-action="checkout-vial"><input type="hidden" name="vialId" value="${esc(vial.id)}"><label class="field"><span>${esc(t('vials.take'))}</span><input name="amount" type="number" min="1" max="${vial.count}" step="1" value="1"></label><label class="field"><span>${esc(t('vials.takeWhy'))}</span><input name="note" placeholder="${esc(t('vials.takePh'))}"></label><button class="btn full" type="submit">${esc(t('vials.takeSubmit'))}</button></form>` : `<p class="note">${esc(t('vials.emptySlot'))}</p>`}
    <article class="card stack"><h3>${esc(t('vials.log'))}</h3>${logs.length ? logs.map((row) => `<p class="small">${esc(t('vials.logLine', { when: formatStamp(row.at), name: personName(ctx.state, row.userId), amount: row.amount, note: row.note }))}</p>`).join('') : `<p class="empty">${esc(t('vials.noLog'))}</p>`}</article>
  </section>`;
}

function vialForm(ctx) {
  if (!ctx.isProf) return `<section class="stack"><p class="empty">${esc(t('vials.professorOnly'))}</p></section>`;
  const people = ctx.state.users;
  return `<section class="stack">
    <h2>${esc(t('vials.new'))}</h2>
    <form class="stack" data-action="save-vial">
      <label class="field"><span>${esc(t('stocks.fieldName'))}</span><input name="name" required placeholder="${esc(t('vials.namePh'))}"></label>
      <label class="field"><span>${esc(t('vials.fieldKind'))}</span><select name="kind"><option value="病毒株">${esc(t('vial.virus'))}</option><option value="細胞株">${esc(t('vial.cell'))}</option></select></label>
      <label class="field"><span>${esc(t('vials.fieldStrain'))}</span><input name="strain"></label>
      <label class="field"><span>${esc(t('vials.fieldPassage'))}</span><input name="passage" type="number" min="0" step="1" value="1"></label>
      <label class="field"><span>${esc(t('vials.fieldTiter'))}</span><input name="titer" placeholder="${esc(t('vials.titerPh'))}"></label>
      <label class="field"><span>${esc(t('vials.fieldUnit'))}</span><input name="titerUnit" placeholder="${esc(t('vials.unitPh'))}"></label>
      <label class="field"><span>${esc(t('vials.fieldDate'))}</span><input name="freezeDate" type="date" value="${esc(ctx.today)}"></label>
      <label class="field"><span>${esc(t('vials.fieldOwner'))}</span><select name="ownerId">${people.map((user) => `<option value="${esc(user.id)}">${esc(user.name)}</option>`).join('')}</select></label>
      <label class="field"><span>${esc(t('vials.fieldFreezer'))}</span><select name="freezerId">${ctx.state.freezers.map((freezer) => `<option value="${esc(freezer.id)}">${esc(freezer.name)}</option>`).join('')}</select></label>
      <label class="field"><span>${esc(t('vials.fieldRack'))}</span><input name="rack" type="number" min="1" value="1"></label>
      <label class="field"><span>${esc(t('vials.fieldBox'))}</span><input name="box" type="number" min="1" value="1"></label>
      <label class="field"><span>${esc(t('vials.fieldPos'))}</span><input name="position" required placeholder="A3" pattern="[A-Ia-i][1-9]"></label>
      <label class="field"><span>${esc(t('vials.fieldCount'))}</span><input name="count" type="number" min="1" step="1" value="1"></label>
      <button class="btn full" type="submit">${esc(t('stocks.save'))}</button>
    </form>
  </section>`;
}

export function renderBox(ctx) {
  const freezerId = ctx.route.query.freezer || ctx.state.freezers[0]?.id || '';
  const rack = ctx.route.query.rack || '1';
  const box = ctx.route.query.box || '1';
  const occupied = new Map(vialsInBox(ctx.state.vials, { freezerId, rack, box }).map((vial) => [vial.position, vial]));
  const cells = [`<b></b>`, ...BOX_COLS.map((col) => `<b>${col}</b>`)];
  for (const row of BOX_ROWS) {
    cells.push(`<b>${row}</b>`);
    for (const col of BOX_COLS) {
      const position = `${row}${col}`;
      const vial = occupied.get(position);
      cells.push(vial
        ? `<a class="cell is-full" href="#/vials/${esc(vial.id)}">${vial.count}</a>`
        : '<span class="cell"></span>');
    }
  }
  return `<section class="stack">
    <h2>${esc(t('box.title'))}</h2>
    <form id="box-form" class="stack">
      <label class="field"><span>${esc(t('box.equipment'))}</span><select name="freezer" data-action="box-nav">${ctx.state.freezers.map((freezer) => `<option value="${esc(freezer.id)}" ${freezer.id === freezerId ? 'selected' : ''}>${esc(freezer.name)}</option>`).join('')}</select></label>
      <div class="actions">
        <label class="field grow"><span>${esc(t('box.rack'))}</span><select name="rack" data-action="box-nav">${[1, 2, 3, 4].map((value) => `<option ${String(value) === String(rack) ? 'selected' : ''}>${value}</option>`).join('')}</select></label>
        <label class="field grow"><span>${esc(t('box.box'))}</span><select name="box" data-action="box-nav">${[1, 2, 3, 4, 5, 6].map((value) => `<option ${String(value) === String(box) ? 'selected' : ''}>${value}</option>`).join('')}</select></label>
      </div>
    </form>
    <div class="card box-grid">${cells.join('')}</div>
    <p class="muted small">${esc(t('box.help'))}</p>
  </section>`;
}

function freezerName(ctx, id) {
  return ctx.state.freezers.find((freezer) => freezer.id === id)?.name || t('vials.fieldFreezer');
}
