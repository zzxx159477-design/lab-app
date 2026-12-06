import { CATEGORIES, markRead } from '../domain/announcements.js';
import { planBooking, planCancel, planDecision } from '../domain/booking.js';
import { planRestock, planWithdraw } from '../domain/stock.js';
import { isPosition, planCheckout, positionTaken } from '../domain/vials.js';
import { mondayOf } from '../domain/dates.js';
import { fail, ok } from '../domain/result.js';
import { uid } from './ids.js';

function professor(state, actorId) {
  return state.users.find((user) => user.id === actorId && user.role === 'professor') || null;
}

function requireProfessor(state, actorId) {
  if (!professor(state, actorId)) return fail('forbidden', 'error.professorOnly');
  return null;
}

function upsert(list, item) {
  const index = list.findIndex((row) => row.id === item.id);
  if (index === -1) return [...list, item];
  return list.map((row) => (row.id === item.id ? item : row));
}

function integer(value) {
  const number = Number(value);
  return Number.isInteger(number) ? number : null;
}

export function setSession(state, { role, userId }) {
  const user = state.users.find((row) => row.id === userId);
  if (!user) return fail('not_found', 'error.personMissing');
  if (role === 'professor' && user.role !== 'professor') return fail('forbidden', 'error.useProfessor');
  if (role === 'student' && user.role !== 'student') return fail('forbidden', 'error.pickStudent');
  return ok({ state: { ...state, session: { role, userId } } });
}

export function setDuty(state, { userId, today }, actorId) {
  const denied = requireProfessor(state, actorId);
  if (denied) return denied;
  const user = state.users.find((row) => row.id === userId && row.role === 'student');
  if (!user) return fail('not_found', 'error.pickStudent');
  return ok({ state: { ...state, duty: { userId, weekStart: mondayOf(today) } } });
}

export function saveRoom(state, input, actorId) {
  const denied = requireProfessor(state, actorId);
  if (denied) return denied;
  const name = String(input.name || '').trim();
  if (!name) return fail('invalid', 'error.roomName');
  const training = ['BSL-2', 'BSL-3'].includes(input.requiredTraining) ? input.requiredTraining : '';
  const room = {
    id: input.id || uid('room'),
    name,
    description: String(input.description || '').trim(),
    needsApproval: Boolean(input.needsApproval),
    requiredTraining: training,
  };
  return ok({ state: { ...state, rooms: upsert(state.rooms, room) } });
}

export function book(state, input) {
  const actorId = input.actorId || input.userId;
  if (actorId !== input.userId && !professor(state, actorId)) return fail('forbidden', 'error.bookSelf');
  const room = state.rooms.find((row) => row.id === input.roomId);
  if (!room) return fail('not_found', 'error.roomMissing');
  const user = state.users.find((row) => row.id === input.userId);
  if (!user) return fail('not_found', 'error.personMissing');
  const purpose = String(input.purpose || '').trim();
  if (!purpose) return fail('purpose', 'error.purpose');
  const start = integer(input.start);
  const hours = integer(input.hours);
  if (start == null || hours == null || hours < 1 || hours > 4) return fail('invalid_range', 'error.duration');
  const planned = planBooking({
    today: input.today,
    bookings: state.bookings,
    trainings: state.trainings,
    room,
    userId: user.id,
    date: input.date,
    start,
    end: start + hours,
    purpose,
    id: uid('bk'),
    createdAt: new Date().toISOString(),
  });
  if (!planned.ok) return planned;
  return ok({ state: { ...state, bookings: [...state.bookings, planned.booking] } });
}

export function cancelBooking(state, { bookingId, actorId }) {
  const current = state.bookings.find((row) => row.id === bookingId);
  const planned = planCancel(current, { actorId, isProfessor: Boolean(professor(state, actorId)) });
  if (!planned.ok) return planned;
  return ok({ state: { ...state, bookings: upsert(state.bookings, planned.booking) } });
}

export function decideBooking(state, { bookingId, status, actorId, today }) {
  const denied = requireProfessor(state, actorId);
  if (denied) return denied;
  const current = state.bookings.find((row) => row.id === bookingId);
  const room = state.rooms.find((row) => row.id === current?.roomId);
  const planned = planDecision(current, status, { trainings: state.trainings, room, today });
  if (!planned.ok) return planned;
  return ok({ state: { ...state, bookings: upsert(state.bookings, planned.booking) } });
}

export function saveThesis(state, input, actorId) {
  const denied = requireProfessor(state, actorId);
  if (denied) return denied;
  const user = state.users.find((row) => row.id === input.userId && row.role === 'student');
  if (!user) return fail('not_found', 'error.studentMissing');
  const stages = ['計畫書', '實驗中', '撰寫中', '口試', '已畢業'];
  if (!stages.includes(input.stage)) return fail('invalid', 'error.stage');
  const next = {
    ...user,
    degree: input.degree === '博士' ? '博士' : '碩士',
    thesisTitle: String(input.thesisTitle || '').trim(),
    stage: input.stage,
    expectedGrad: String(input.expectedGrad || '').trim(),
    notes: String(input.notes || '').trim(),
    projectId: input.projectId || '',
    thesisKeywords: (input.thesisKeywords || []).map((word) => String(word).trim()).filter(Boolean),
  };
  if (!next.thesisTitle) return fail('invalid', 'error.thesisTitle');
  return ok({ state: { ...state, users: upsert(state.users, next) } });
}

export function saveProject(state, input, actorId) {
  const denied = requireProfessor(state, actorId);
  if (denied) return denied;
  const name = String(input.name || '').trim();
  if (!name) return fail('invalid', 'error.projectName');
  if (!input.start || !input.end || input.end < input.start) return fail('invalid', 'error.projectDates');
  const progress = integer(input.progress);
  if (progress == null || progress < 0 || progress > 100) return fail('invalid', 'error.progress');
  const statuses = ['執行中', '暫停', '結案'];
  const studentIds = (input.studentIds || []).filter((id) => state.users.some((user) => user.id === id && user.role === 'student'));
  const project = {
    id: input.id || uid('proj'),
    name,
    fundingSource: String(input.fundingSource || '').trim(),
    start: input.start,
    end: input.end,
    status: statuses.includes(input.status) ? input.status : '執行中',
    progress,
    studentIds,
    keywords: (input.keywords || []).map((word) => String(word).trim()).filter(Boolean),
    summary: String(input.summary || '').trim(),
  };
  return ok({ state: { ...state, projects: upsert(state.projects, project) } });
}

export function saveTopic(state, input, actorId) {
  const denied = requireProfessor(state, actorId);
  if (denied) return denied;
  const name = String(input.name || '').trim();
  const keywords = (input.keywords || []).map((word) => String(word).trim()).filter(Boolean);
  if (!name || !keywords.length) return fail('invalid', 'error.topic');
  const topic = { id: input.id || uid('topic'), name, keywords };
  return ok({ state: { ...state, topics: upsert(state.topics, topic) } });
}

export function rememberLiterature(state, { scopeId, papers, checkedAt }) {
  return ok({
    state: {
      ...state,
      literature: {
        ...state.literature,
        lastCheckedAt: { ...state.literature.lastCheckedAt, [scopeId]: checkedAt },
        cache: { ...state.literature.cache, [scopeId]: { papers, fetchedAt: checkedAt } },
      },
    },
  });
}

export function toggleBookmark(state, paper) {
  const key = paper.doi || paper.pmid || paper.id;
  const bookmarks = state.literature.bookmarks || [];
  const exists = bookmarks.some((row) => (row.doi || row.pmid || row.id) === key);
  const next = exists
    ? bookmarks.filter((row) => (row.doi || row.pmid || row.id) !== key)
    : [...bookmarks, { ...paper, bookmarkedAt: new Date().toISOString() }];
  return ok({ state: { ...state, literature: { ...state.literature, bookmarks: next } }, bookmarked: !exists });
}

export function saveItem(state, input, actorId) {
  const denied = requireProfessor(state, actorId);
  if (denied) return denied;
  const name = String(input.name || '').trim();
  const unit = String(input.unit || '').trim();
  const stock = integer(input.stock);
  const safetyStock = integer(input.safetyStock);
  const targetStock = integer(input.targetStock);
  if (!name || !unit) return fail('invalid', 'error.itemName');
  if ([stock, safetyStock, targetStock].some((value) => value == null || value < 0)) return fail('invalid', 'error.itemNumbers');
  if (targetStock <= safetyStock) return fail('invalid', 'error.targetStock');
  const previous = state.items.find((row) => row.id === input.id);
  const item = {
    id: input.id || uid('item'),
    name,
    category: String(input.category || '').trim() || '其他',
    unit,
    stock,
    safetyStock,
    targetStock,
    location: String(input.location || '').trim(),
    vendor: String(input.vendor || '').trim(),
    restockStatus: previous?.restockStatus || '',
  };
  return ok({ state: { ...state, items: upsert(state.items, item) } });
}

function canManageStock(state, actorId) {
  if (professor(state, actorId)) return true;
  return state.duty?.userId === actorId;
}

export function withdrawStock(state, input) {
  if (input.userId !== input.actorId) return fail('forbidden', 'error.withdrawSelf');
  const item = state.items.find((row) => row.id === input.itemId);
  if (!item) return fail('not_found', 'error.itemMissing');
  const amount = integer(input.amount);
  const planned = planWithdraw(item, amount);
  if (!planned.ok) return planned;
  const log = {
    id: uid('use'),
    itemId: item.id,
    userId: input.userId,
    projectId: input.projectId || '',
    amount,
    kind: 'withdraw',
    at: new Date().toISOString(),
    note: String(input.note || '').trim(),
  };
  return ok({ state: { ...state, items: upsert(state.items, planned.item), usageLogs: [...state.usageLogs, log] } });
}

export function markOrdered(state, { itemId, actorId }) {
  if (!canManageStock(state, actorId)) return fail('forbidden', 'error.restockStatus');
  const item = state.items.find((row) => row.id === itemId);
  if (!item) return fail('not_found', 'error.itemMissing');
  return ok({ state: { ...state, items: upsert(state.items, { ...item, restockStatus: 'ordered' }) } });
}

export function completeRestock(state, { itemId, actorId }) {
  if (!canManageStock(state, actorId)) return fail('forbidden', 'error.restockDuty');
  const item = state.items.find((row) => row.id === itemId);
  if (!item) return fail('not_found', 'error.itemMissing');
  const planned = planRestock(item);
  if (!planned.ok) return planned;
  const log = {
    id: uid('use'),
    itemId: item.id,
    userId: actorId,
    projectId: '',
    amount: planned.amount,
    kind: 'restock',
    at: new Date().toISOString(),
    note: '補齊至目標庫存',
  };
  return ok({
    state: { ...state, items: upsert(state.items, planned.item), usageLogs: [...state.usageLogs, log] },
    amount: planned.amount,
  });
}

export function saveVial(state, input, actorId) {
  const denied = requireProfessor(state, actorId);
  if (denied) return denied;
  const name = String(input.name || '').trim();
  if (!name) return fail('invalid', 'error.vialName');
  if (!['病毒株', '細胞株'].includes(input.kind)) return fail('invalid', 'error.vialKind');
  const passage = integer(input.passage);
  const count = integer(input.count);
  if (passage == null || passage < 0 || count == null || count < 1) return fail('invalid', 'error.vialNumbers');
  if (!isPosition(input.position)) return fail('invalid', 'error.position');
  const freezer = state.freezers.find((row) => row.id === input.freezerId);
  if (!freezer) return fail('invalid', 'error.freezer');
  const owner = state.users.find((row) => row.id === input.ownerId);
  if (!owner) return fail('invalid', 'error.owner');
  const vial = {
    id: input.id || uid('vial'),
    name,
    kind: input.kind,
    strain: String(input.strain || '').trim(),
    passage,
    titer: input.kind === '病毒株' ? String(input.titer || '').trim() : '',
    titerUnit: input.kind === '病毒株' ? String(input.titerUnit || '').trim() : '',
    freezeDate: input.freezeDate || '',
    ownerId: owner.id,
    freezerId: freezer.id,
    rack: integer(input.rack) || 1,
    box: integer(input.box) || 1,
    position: String(input.position).toUpperCase(),
    count,
  };
  if (positionTaken(state.vials, vial)) return fail('occupied', 'error.occupied');
  return ok({ state: { ...state, vials: upsert(state.vials, vial) } });
}

export function checkoutVial(state, input) {
  if (input.userId !== input.actorId) return fail('forbidden', 'error.checkoutSelf');
  const vial = state.vials.find((row) => row.id === input.vialId);
  if (!vial) return fail('not_found', 'error.vialMissing');
  const amount = integer(input.amount);
  const planned = planCheckout(vial, amount);
  if (!planned.ok) return planned;
  const log = {
    id: uid('vl'),
    vialId: vial.id,
    userId: input.userId,
    amount,
    at: new Date().toISOString(),
    note: String(input.note || '').trim(),
  };
  return ok({ state: { ...state, vials: upsert(state.vials, planned.vial), vialLogs: [...state.vialLogs, log] } });
}

export function saveTraining(state, input, actorId) {
  const denied = requireProfessor(state, actorId);
  if (denied) return denied;
  const user = state.users.find((row) => row.id === input.userId);
  if (!user) return fail('invalid', 'error.trainingPerson');
  if (!['BSL-2', 'BSL-3'].includes(input.level)) return fail('invalid', 'error.trainingLevel');
  if (!input.completedOn || !input.expiresOn || input.expiresOn < input.completedOn) return fail('invalid', 'error.trainingDates');
  const courseName = input.level === 'BSL-3' ? '高防護實驗室講習（BSL-3）' : '生物安全講習（BSL-2）';
  const record = {
    id: input.id || uid('tr'),
    userId: user.id,
    level: input.level,
    courseName,
    completedOn: input.completedOn,
    expiresOn: input.expiresOn,
  };
  return ok({ state: { ...state, trainings: upsert(state.trainings, record) } });
}

export function addEntry(state, input) {
  if (input.userId !== input.actorId) return fail('forbidden', 'error.entrySelf');
  if (!['in', 'out'].includes(input.direction)) return fail('invalid', 'error.entryDirection');
  const log = {
    id: uid('en'),
    userId: input.userId,
    roomId: 'bsl3',
    direction: input.direction,
    at: new Date().toISOString(),
    note: String(input.note || '').trim(),
  };
  return ok({ state: { ...state, entryLogs: [...state.entryLogs, log] } });
}

export function addAutoclave(state, input) {
  if (input.operatorId !== input.actorId) return fail('forbidden', 'error.autoclaveSelf');
  const load = String(input.load || '').trim();
  if (!load) return fail('invalid', 'error.autoclaveLoad');
  if (!['合格', '不合格', '待確認'].includes(input.result)) return fail('invalid', 'error.autoclaveResult');
  const log = {
    id: uid('ac'),
    at: new Date().toISOString(),
    operatorId: input.operatorId,
    load,
    result: input.result,
    note: String(input.note || '').trim(),
  };
  return ok({ state: { ...state, autoclaveLogs: [...state.autoclaveLogs, log] } });
}

export function saveReport(state, input) {
  const description = String(input.description || '').trim();
  if (!description) return fail('invalid', 'error.reportDescription');
  if (!['低', '中', '高'].includes(input.severity)) return fail('invalid', 'error.severity');
  const instrument = state.instruments.find((row) => row.id === input.instrumentId);
  if (!instrument) return fail('invalid', 'error.instrument');
  const now = new Date().toISOString();
  const report = {
    id: uid('rp'),
    instrumentId: instrument.id,
    description,
    severity: input.severity,
    photo: String(input.photo || ''),
    status: '待處理',
    reporterId: input.reporterId,
    handlerId: '',
    notes: '',
    createdAt: now,
    updatedAt: now,
  };
  return ok({ state: { ...state, reports: [...state.reports, report] } });
}

export function updateReport(state, input, actorId) {
  const denied = requireProfessor(state, actorId);
  if (denied) return denied;
  const current = state.reports.find((row) => row.id === input.id);
  if (!current) return fail('not_found', 'error.reportMissing');
  if (!['待處理', '處理中', '已解決'].includes(input.status)) return fail('invalid', 'error.reportStatus');
  const report = {
    ...current,
    status: input.status,
    handlerId: input.handlerId || '',
    notes: String(input.notes || '').trim(),
    updatedAt: new Date().toISOString(),
  };
  return ok({ state: { ...state, reports: upsert(state.reports, report) } });
}

function member(state, actorId) {
  return state.users.find((user) => user.id === actorId) || null;
}

export function postAnnouncement(state, input, actorId) {
  const user = member(state, actorId);
  if (!user) return fail('forbidden', 'error.needIdentity');
  const title = String(input.title || '').trim();
  const body = String(input.body || '').trim();
  if (!title || !body) return fail('invalid', 'error.announcementFields');
  if (!CATEGORIES.includes(input.category)) return fail('invalid', 'error.category');
  const now = new Date().toISOString();
  const announcement = {
    id: uid('an'),
    title,
    body,
    category: input.category,
    expiresOn: String(input.expiresOn || '').trim(),
    pinned: Boolean(professor(state, actorId) && input.pinned),
    authorId: user.id,
    createdAt: now,
    updatedAt: now,
    readBy: [user.id],
  };
  return ok({ state: { ...state, announcements: [...(state.announcements || []), announcement] } });
}

export function updateAnnouncement(state, input, actorId) {
  const current = (state.announcements || []).find((row) => row.id === input.id);
  if (!current) return fail('not_found', 'error.announcementMissing');
  if (current.authorId !== actorId) return fail('forbidden', 'error.announcementOwn');
  const title = String(input.title || '').trim();
  const body = String(input.body || '').trim();
  if (!title || !body) return fail('invalid', 'error.announcementFields');
  if (!CATEGORIES.includes(input.category)) return fail('invalid', 'error.category');
  const next = {
    ...current,
    title,
    body,
    category: input.category,
    expiresOn: String(input.expiresOn || '').trim(),
    pinned: professor(state, actorId) ? Boolean(input.pinned) : current.pinned,
    updatedAt: new Date().toISOString(),
  };
  return ok({ state: { ...state, announcements: upsert(state.announcements, next) } });
}

export function deleteAnnouncement(state, { id }, actorId) {
  const current = (state.announcements || []).find((row) => row.id === id);
  if (!current) return fail('not_found', 'error.announcementMissing');
  if (current.authorId !== actorId && !professor(state, actorId)) return fail('forbidden', 'error.announcementDelete');
  return ok({ state: { ...state, announcements: state.announcements.filter((row) => row.id !== id) } });
}

export function setPinned(state, { id, pinned }, actorId) {
  const denied = requireProfessor(state, actorId);
  if (denied) return denied;
  const current = (state.announcements || []).find((row) => row.id === id);
  if (!current) return fail('not_found', 'error.announcementMissing');
  return ok({
    state: { ...state, announcements: upsert(state.announcements, { ...current, pinned: Boolean(pinned) }) },
  });
}

export function markAnnouncementRead(state, { id }, actorId) {
  if (!member(state, actorId)) return fail('forbidden', 'error.needIdentity');
  const current = (state.announcements || []).find((row) => row.id === id);
  if (!current) return fail('not_found', 'error.announcementMissing');
  return ok({ state: { ...state, announcements: upsert(state.announcements, markRead(current, actorId)) } });
}
