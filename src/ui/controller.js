import { commit, loadState, resetDemo } from '../data/api.js';
import * as actions from '../data/actions.js';
import { addDays, taipeiToday } from '../domain/dates.js';
import { isLowStock } from '../domain/stock.js';
import { splitKeywords } from '../domain/literature.js';
import { queryLiterature } from '../services/literature.js';
import { getLang, greetingKey, setLang, t } from '../i18n.js';
import { bookingSheet } from './screens/booking.js';
import { esc, icon, ICONS } from './html.js';
import { downscaleImage } from './image.js';
import { parseHash, renderScreen } from './route.js';

function createUi() {
  return {
    more: false,
    toast: '',
    booking: null,
    bookingError: '',
    q: '',
    kind: '',
    litTab: 'projects',
    statsGroup: 'item',
    statsMonth: '',
    cal: {},
    litCutoff: {},
    litTried: {},
    litNote: '',
    busy: '',
    installEvent: null,
  };
}

export async function startApp(root) {
  const ui = createUi();
  let state = null;
  let toastTimer = 0;

  const actorId = () => state.session.userId;
  const context = () => {
    const me = state.users.find((user) => user.id === state.session.userId) || state.users[0];
    return {
      state,
      ui,
      route: parseHash(location.hash),
      me,
      isProf: state.session.role === 'professor' && me.role === 'professor',
      today: taipeiToday(),
    };
  };

  function armToast() {
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      ui.toast = '';
      const node = root.querySelector('.toast');
      if (node) node.hidden = true;
    }, 2600);
  }

  function speak(message, vars) {
    if (!message) return '';
    if (message.startsWith('toast.') || message.startsWith('error.')) return t(message, vars);
    return message;
  }

  function toast(message, vars) {
    const text = speak(message, vars);
    ui.toast = text;
    armToast();
    const node = root.querySelector('.toast');
    if (node) {
      node.hidden = false;
      node.textContent = text;
    }
  }

  async function apply(result, message, vars) {
    const saved = await commit(result);
    if (!saved.ok) {
      toast(saved.error, saved);
      return saved;
    }
    state = saved.state;
    if (message) {
      ui.toast = speak(message, vars);
      armToast();
    }
    draw({ keepScroll: true });
    return saved;
  }

  function scopeRecord(kind, id) {
    const list = kind === 'project' ? state.projects : state.topics;
    return list.find((row) => row.id === id);
  }

  async function refreshLiterature(kind, id, { silent } = {}) {
    const scopeId = `${kind}:${id}`;
    const record = scopeRecord(kind, id);
    if (!record?.keywords?.length) {
      ui.litNote = t('error.needKeywords');
      draw({ keepScroll: true });
      return;
    }
    if (ui.busy === scopeId) return;
    ui.litCutoff[scopeId] = state.literature.lastCheckedAt[scopeId] || '';
    ui.litNote = '';
    ui.busy = scopeId;
    draw({ keepScroll: true });
    try {
      const result = await queryLiterature(record.keywords, { toDate: taipeiToday() });
      ui.busy = '';
      ui.litNote = result.failedSources.length
        ? t('error.literaturePartial', { sources: result.failedSources.join(', ') })
        : '';
      await apply(actions.rememberLiterature(state, {
        scopeId,
        papers: result.papers,
        checkedAt: new Date().toISOString(),
      }), silent ? '' : 'toast.literatureUpdated');
    } catch (error) {
      ui.busy = '';
      ui.litNote = t(error.message, error.vars || {});
      draw({ keepScroll: true });
      if (!silent) toast(ui.litNote);
    }
  }

  function maybeFetchLiterature() {
    const route = parseHash(location.hash);
    if (route.parts[0] !== 'literature' || route.parts.length < 3) return;
    const [kind, id] = [route.parts[1], route.parts[2]];
    const scopeId = `${kind}:${id}`;
    if (state.literature.cache[scopeId] || ui.litTried[scopeId]) return;
    const record = scopeRecord(kind, id);
    if (!record?.keywords?.length) return;
    ui.litTried[scopeId] = true;
    refreshLiterature(kind, id, { silent: true });
  }

  function draw({ scrollTop, keepScroll = false } = {}) {
    const main = root.querySelector('.main');
    const previous = scrollTop ?? (keepScroll ? main?.scrollTop ?? 0 : 0);
    const active = document.activeElement;
    const focusId = active?.dataset?.live ? active.id : '';
    const selection = active?.selectionStart;
    const ctx = context();
    const screen = renderScreen(ctx);
    root.innerHTML = shell(ctx, screen);
    const next = root.querySelector('.main');
    if (next) next.scrollTop = previous;
    if (focusId) {
      const field = root.querySelector(`#${CSS.escape(focusId)}`);
      if (field) {
        field.focus();
        if (typeof selection === 'number' && field.setSelectionRange) {
          try { field.setSelectionRange(selection, selection); } catch { /* ignore */ }
        }
      }
    }
    maybeFetchLiterature();
  }

  function shell(ctx, screen) {
    const students = state.users.filter((user) => user.role === 'student');
    const pending = state.bookings.filter((row) => row.status === 'pending').length;
    const low = state.items.filter(isLowStock).length;
    const duty = ctx.me.id === state.duty.userId;
    const path = ctx.route.path;
    const nav = ctx.isProf
      ? [
        tab('#/', t('nav.home'), 'home', path === '/'),
        tab('#/rooms', t('nav.rooms'), 'cal', path.startsWith('/rooms') || path.startsWith('/booking') || path.startsWith('/approval') || path.startsWith('/usage') || path.startsWith('/room-admin')),
        tab('#/thesis', t('nav.thesis'), 'people', path.startsWith('/thesis')),
        tab('#/projects', t('nav.projects'), 'flask', path.startsWith('/projects')),
        moreButton(pending),
      ]
      : [
        tab('#/', t('nav.home'), 'home', path === '/'),
        tab('#/rooms', t('nav.rooms'), 'cal', path.startsWith('/rooms') || path.startsWith('/booking')),
        tab('#/thesis', t('nav.thesis'), 'people', path.startsWith('/thesis')),
        tab('#/stocks', t('nav.stocks'), 'box', path.startsWith('/stocks') || path.startsWith('/restock'), duty ? low : 0),
        moreButton(0),
      ];
    const lang = getLang();
    return `<div class="app">
      <header class="top">
        <div class="top-row">
          <div class="brand"><span class="mark" aria-hidden="true"></span><div><strong>${esc(t('app.title'))}</strong><small>${esc(t('app.subtitle'))}</small></div></div>
          <div class="lang" role="group" aria-label="${esc(t('lang.switch'))}">
            <button type="button" data-action="set-lang" data-lang="zh-Hant" class="${lang === 'zh-Hant' ? 'is-on' : ''}">${esc(t('lang.zh'))}</button>
            <button type="button" data-action="set-lang" data-lang="en" class="${lang === 'en' ? 'is-on' : ''}">${esc(t('lang.en'))}</button>
          </div>
        </div>
        <div class="switch">
          <div class="role" role="group" aria-label="${esc(t('role.group'))}">
            <button type="button" data-action="role-professor" class="${ctx.isProf ? 'is-on' : ''}">${esc(t('role.professor'))}</button>
            <button type="button" data-action="role-student" class="${ctx.isProf ? '' : 'is-on'}">${esc(t('role.student'))}</button>
          </div>
          ${ctx.isProf ? '' : `<select class="who" data-action="set-user" aria-label="${esc(t('student.pick'))}">${students.map((user) => `<option value="${esc(user.id)}" ${user.id === ctx.me.id ? 'selected' : ''}>${esc(user.name)}${user.id === state.duty.userId ? `・${esc(t('duty.tag'))}` : ''}</option>`).join('')}</select>`}
        </div>
      </header>
      <div class="banner"><strong>${esc(t('banner.kicker'))}</strong><span>${esc(t('banner.body'))}</span><button type="button" data-action="reset" data-confirm="${esc(t('banner.resetConfirm'))}">${esc(t('banner.reset'))}</button></div>
      ${navigator.onLine ? '' : `<p class="offline">${esc(t('offline'))}</p>`}
      <main class="main" data-screen="${esc(screen.name)}">${screen.html}</main>
      <nav class="tabbar">${nav.join('')}</nav>
      <div class="toast" role="status" ${ui.toast ? '' : 'hidden'}>${esc(ui.toast)}</div>
      ${ui.more ? moreSheet(ctx) : ''}
      ${bookingSheet(ctx)}
    </div>`;
  }

  function tab(href, label, name, active, badge = 0) {
    return `<a class="tab ${active ? 'is-on' : ''}" href="${href}">${icon(ICONS[name])}<span>${label}</span>${badge ? `<i class="badge">${badge}</i>` : ''}</a>`;
  }

  function moreButton(badge) {
    return `<button type="button" class="tab ${ui.more ? 'is-on' : ''}" data-action="open-more">${icon(ICONS.more)}<span>${esc(t('nav.more'))}</span>${badge ? `<i class="badge">${badge}</i>` : ''}</button>`;
  }

  function moreSheet(ctx) {
    const links = [
      ['#/board', t('more.board')],
      ['#/bookings', t('more.bookings')],
      ['#/literature', t('more.literature')],
      ['#/stocks', t('more.stocks')],
      ['#/restock', t('more.restock')],
      ['#/vials', t('more.vials')],
      ['#/biosafety', t('more.biosafety')],
      ['#/reports', t('more.reports')],
    ];
    if (ctx.isProf) links.push(['#/approvals', t('more.approvals')], ['#/usage', t('more.usage')], ['#/room-admin', t('more.rooms')]);
    return `<div class="sheet"><div class="sheet-card menu">
      <div class="handle"></div>
      <h2>${esc(t('more.title'))}</h2>
      ${links.map(([href, label]) => `<a href="${href}">${esc(label)}</a>`).join('')}
      ${ui.installEvent ? `<button type="button" data-action="install">${esc(t('more.install'))}</button>` : ''}
      <button type="button" data-action="reset" data-confirm="${esc(t('banner.resetConfirm'))}">${esc(t('more.reset'))}</button>
      <p class="muted small">${esc(t('more.note'))}</p>
      <button type="button" data-action="close-more">${esc(t('more.close'))}</button>
    </div></div>`;
  }

  async function readPhoto(form) {
    const file = form.photo?.files?.[0];
    if (!file) return '';
    let photo = await downscaleImage(file);
    if (photo.length > 450000) photo = await downscaleImage(file, 720, 0.55);
    return photo;
  }

  async function handle(action, el) {
    if (el.dataset?.confirm && !window.confirm(el.dataset.confirm)) return;
    const today = taipeiToday();
    const actor = actorId();
    switch (action) {
      case 'set-lang':
        setLang(el.dataset.lang);
        draw({ keepScroll: true });
        return;
      case 'open-more':
        ui.more = true;
        draw({ keepScroll: true });
        return;
      case 'close-more':
        ui.more = false;
        draw({ keepScroll: true });
        return;
      case 'install':
        await ui.installEvent?.prompt();
        ui.installEvent = null;
        ui.more = false;
        draw({ keepScroll: true });
        return;
      case 'role-professor':
        await apply(actions.setSession(state, { role: 'professor', userId: 'prof' }));
        return;
      case 'role-student': {
        const userId = state.session.role === 'student' ? state.session.userId : state.duty.userId;
        await apply(actions.setSession(state, { role: 'student', userId }));
        return;
      }
      case 'set-user':
        await apply(actions.setSession(state, { role: 'student', userId: el.value }));
        return;
      case 'reset':
        state = await resetDemo();
        ui.more = false;
        ui.booking = null;
        ui.q = '';
        ui.cal = {};
        ui.litCutoff = {};
        ui.litTried = {};
        ui.litNote = '';
        ui.toast = t('toast.reset');
        armToast();
        draw({ scrollTop: 0 });
        return;
      case 'shift-week': {
        const cal = ui.cal[el.dataset.room];
        if (!cal) return;
        cal.monday = addDays(cal.monday, Number(el.dataset.dir) * 7);
        if (cal.selected < cal.monday || cal.selected > addDays(cal.monday, 6)) cal.selected = cal.monday;
        draw({ keepScroll: true });
        return;
      }
      case 'pick-day':
        ui.cal[el.dataset.room].selected = el.dataset.date;
        draw({ keepScroll: true });
        return;
      case 'start-book':
        ui.booking = { roomId: el.dataset.room, date: el.dataset.date, start: Number(el.dataset.start) };
        ui.bookingError = '';
        draw({ keepScroll: true });
        return;
      case 'close-book':
        ui.booking = null;
        ui.bookingError = '';
        draw({ keepScroll: true });
        return;
      case 'confirm-book': {
        const data = new FormData(el);
        const saved = await commit(actions.book(state, {
          actorId: actor,
          userId: actor,
          roomId: ui.booking.roomId,
          date: ui.booking.date,
          start: ui.booking.start,
          hours: data.get('hours'),
          purpose: data.get('purpose'),
          today,
        }));
        if (!saved.ok) {
          ui.bookingError = t(saved.error, saved);
          draw({ keepScroll: true });
          return;
        }
        state = saved.state;
        ui.booking = null;
        ui.bookingError = '';
        const created = state.bookings.at(-1);
        ui.toast = created?.status === 'pending' ? t('toast.pendingBooked') : t('toast.booked');
        armToast();
        draw({ keepScroll: true });
        return;
      }
      case 'cancel-booking':
        await apply(actions.cancelBooking(state, { bookingId: el.dataset.id, actorId: actor }), 'toast.cancelled');
        return;
      case 'decide':
        await apply(actions.decideBooking(state, {
          bookingId: el.dataset.id,
          status: el.dataset.status,
          actorId: actor,
          today,
        }), el.dataset.status === 'approved' ? 'toast.approved' : 'toast.rejected');
        return;
      case 'save-room': {
        const data = new FormData(el);
        const saved = await apply(actions.saveRoom(state, {
          id: data.get('id'),
          name: data.get('name'),
          description: data.get('description'),
          needsApproval: el.elements.needsApproval.checked,
          requiredTraining: data.get('requiredTraining'),
        }, actor), 'toast.roomSaved');
        if (saved.ok) location.hash = '#/room-admin';
        return;
      }
      case 'save-thesis': {
        const data = new FormData(el);
        await apply(actions.saveThesis(state, {
          userId: data.get('userId'),
          degree: data.get('degree'),
          thesisTitle: data.get('thesisTitle'),
          stage: data.get('stage'),
          expectedGrad: data.get('expectedGrad'),
          notes: data.get('notes'),
          projectId: data.get('projectId'),
          thesisKeywords: splitKeywords(data.get('thesisKeywords')),
        }, actor), 'toast.thesisSaved');
        return;
      }
      case 'save-project': {
        const data = new FormData(el);
        const saved = await apply(actions.saveProject(state, {
          id: data.get('id'),
          name: data.get('name'),
          fundingSource: data.get('fundingSource'),
          start: data.get('start'),
          end: data.get('end'),
          status: data.get('status'),
          progress: data.get('progress'),
          summary: data.get('summary'),
          keywords: splitKeywords(data.get('keywords')),
          studentIds: data.getAll('studentIds'),
        }, actor), 'toast.projectSaved');
        if (saved.ok) location.hash = '#/projects';
        return;
      }
      case 'save-topic': {
        const data = new FormData(el);
        await apply(actions.saveTopic(state, {
          name: data.get('name'),
          keywords: splitKeywords(data.get('keywords')),
        }, actor), 'toast.topicAdded');
        return;
      }
      case 'save-keywords': {
        const data = new FormData(el);
        const keywords = splitKeywords(data.get('keywords'));
        const id = data.get('id');
        if (data.get('kind') === 'project') {
          const project = state.projects.find((row) => row.id === id);
          await apply(actions.saveProject(state, { ...project, keywords }, actor), 'toast.keywordsSaved');
        } else {
          const topic = state.topics.find((row) => row.id === id);
          await apply(actions.saveTopic(state, { ...topic, keywords }, actor), 'toast.keywordsSaved');
        }
        return;
      }
      case 'refresh-lit':
        await refreshLiterature(el.dataset.kind, el.dataset.id);
        return;
      case 'toggle-bookmark': {
        const paper = findPaper(el.dataset.scope, el.dataset.paper);
        if (!paper) return;
        const result = actions.toggleBookmark(state, paper);
        await apply(result, result.bookmarked ? 'toast.bookmarked' : 'toast.unbookmarked');
        return;
      }
      case 'lit-tab':
        ui.litTab = el.dataset.tab;
        draw({ keepScroll: true });
        return;
      case 'set-duty': {
        const data = new FormData(el);
        await apply(actions.setDuty(state, { userId: data.get('userId'), today }, actor), 'toast.dutySet');
        return;
      }
      case 'save-item': {
        const data = new FormData(el);
        const saved = await apply(actions.saveItem(state, Object.fromEntries(data.entries()), actor), 'toast.itemSaved');
        if (saved.ok) location.hash = '#/stocks';
        return;
      }
      case 'withdraw': {
        const data = new FormData(el);
        const saved = await apply(actions.withdrawStock(state, {
          actorId: actor,
          userId: actor,
          itemId: data.get('itemId'),
          amount: data.get('amount'),
          projectId: data.get('projectId'),
          note: data.get('note'),
        }), 'toast.withdrawn');
        if (saved.ok) location.hash = '#/stocks';
        return;
      }
      case 'order-item':
        await apply(actions.markOrdered(state, { itemId: el.dataset.id, actorId: actor }), 'toast.ordered');
        return;
      case 'restock': {
        const result = actions.completeRestock(state, { itemId: el.dataset.id, actorId: actor });
        const saved = await commit(result);
        if (!saved.ok) {
          toast(saved.error);
          return;
        }
        state = saved.state;
        ui.toast = t('toast.restocked', { amount: saved.amount });
        armToast();
        draw({ keepScroll: true });
        return;
      }
      case 'stats-month':
        ui.statsMonth = el.value;
        draw({ keepScroll: true });
        return;
      case 'stats-group':
        ui.statsGroup = el.dataset.group;
        draw({ keepScroll: true });
        return;
      case 'vial-kind':
        ui.kind = el.dataset.kind;
        draw({ keepScroll: true });
        return;
      case 'save-vial': {
        const data = new FormData(el);
        const saved = await apply(actions.saveVial(state, Object.fromEntries(data.entries()), actor), 'toast.vialSaved');
        if (saved.ok) location.hash = '#/vials';
        return;
      }
      case 'checkout-vial': {
        const data = new FormData(el);
        await apply(actions.checkoutVial(state, {
          actorId: actor,
          userId: actor,
          vialId: data.get('vialId'),
          amount: data.get('amount'),
          note: data.get('note'),
        }), 'toast.checkedOut');
        return;
      }
      case 'box-nav': {
        const form = el.form;
        location.hash = `#/box?freezer=${encodeURIComponent(form.freezer.value)}&rack=${encodeURIComponent(form.rack.value)}&box=${encodeURIComponent(form.box.value)}`;
        return;
      }
      case 'save-training': {
        const data = new FormData(el);
        await apply(actions.saveTraining(state, Object.fromEntries(data.entries()), actor), 'toast.trainingSaved');
        return;
      }
      case 'add-entry': {
        const data = new FormData(el);
        await apply(actions.addEntry(state, {
          actorId: actor,
          userId: actor,
          direction: data.get('direction'),
          note: data.get('note'),
        }), data.get('direction') === 'in' ? 'toast.entered' : 'toast.left');
        return;
      }
      case 'add-autoclave': {
        const data = new FormData(el);
        await apply(actions.addAutoclave(state, {
          actorId: actor,
          operatorId: actor,
          load: data.get('load'),
          result: data.get('result'),
          note: data.get('note'),
        }), 'toast.autoclaved');
        return;
      }
      case 'save-report': {
        const data = new FormData(el);
        const photo = await readPhoto(el);
        const saved = await apply(actions.saveReport(state, {
          instrumentId: data.get('instrumentId'),
          severity: data.get('severity'),
          description: data.get('description'),
          photo,
          reporterId: actor,
        }), 'toast.reported');
        if (saved.ok) location.hash = '#/reports';
        return;
      }
      case 'save-announcement': {
        const data = new FormData(el);
        const payload = {
          id: data.get('id'),
          title: data.get('title'),
          body: data.get('body'),
          category: data.get('category'),
          expiresOn: data.get('expiresOn'),
          pinned: Boolean(el.elements.pinned?.checked),
        };
        const saved = payload.id
          ? await apply(actions.updateAnnouncement(state, payload, actor), 'toast.announcementUpdated')
          : await apply(actions.postAnnouncement(state, payload, actor), 'toast.announcementPosted');
        if (saved.ok) location.hash = '#/board';
        return;
      }
      case 'delete-announcement': {
        const saved = await apply(actions.deleteAnnouncement(state, { id: el.dataset.id }, actor), 'toast.announcementDeleted');
        if (saved.ok) location.hash = '#/board';
        return;
      }
      case 'pin-announcement':
        await apply(actions.setPinned(state, { id: el.dataset.id, pinned: el.dataset.pinned === '1' }, actor), el.dataset.pinned === '1' ? 'toast.pinned' : 'toast.unpinned');
        return;
      case 'mark-read':
        await apply(actions.markAnnouncementRead(state, { id: el.dataset.id }, actor), 'toast.read');
        return;
      case 'update-report': {
        const data = new FormData(el);
        await apply(actions.updateReport(state, {
          id: data.get('id'),
          status: data.get('status'),
          handlerId: data.get('handlerId'),
          notes: data.get('notes'),
        }, actor), 'toast.statusUpdated');
        return;
      }
      default:
    }
  }

  function findPaper(scopeId, paperId) {
    const cached = state.literature.cache[scopeId]?.papers || [];
    return cached.find((paper) => paper.id === paperId)
      || (state.literature.bookmarks || []).find((paper) => paper.id === paperId);
  }

  root.addEventListener('click', (event) => {
    if (event.target.classList?.contains('sheet')) {
      ui.more = false;
      ui.booking = null;
      draw({ keepScroll: true });
      return;
    }
    const el = event.target.closest('[data-action]');
    if (!el || !root.contains(el) || el.tagName === 'FORM') return;
    if (el.type === 'submit') return;
    event.preventDefault();
    handle(el.dataset.action, el).catch((error) => toast(t(error.message, error.vars) || t('error.generic')));
  });
  root.addEventListener('submit', (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.dataset.action) return;
    event.preventDefault();
    handle(form.dataset.action, form).catch((error) => toast(t(error.message, error.vars) || t('error.generic')));
  });
  root.addEventListener('change', (event) => {
    const el = event.target;
    if (!el?.dataset?.action || !root.contains(el)) return;
    handle(el.dataset.action, el).catch((error) => toast(t(error.message, error.vars) || t('error.generic')));
  });
  root.addEventListener('input', (event) => {
    const el = event.target;
    if (el.dataset?.live !== 'q') return;
    ui.q = el.value;
    draw({ keepScroll: true });
  });
  window.addEventListener('hashchange', () => {
    ui.more = false;
    ui.booking = null;
    ui.bookingError = '';
    ui.q = '';
    draw({ scrollTop: 0 });
  });
  window.addEventListener('online', () => draw({ keepScroll: true }));
  window.addEventListener('offline', () => draw({ keepScroll: true }));
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    ui.installEvent = event;
  });

  try {
    state = await loadState();
  } catch {
    root.innerHTML = `<div class="app"><main class="main"><p class="empty">${esc(t('error.load'))}</p></main></div>`;
    return;
  }
  draw({ scrollTop: 0 });
}
