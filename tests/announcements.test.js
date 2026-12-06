import assert from 'node:assert/strict';
import test from 'node:test';
import { deleteAnnouncement, postAnnouncement, setPinned } from '../src/data/actions.js';
import { isUnread, markRead, visibleAnnouncements } from '../src/domain/announcements.js';

const today = '2026-12-06';

function note(overrides) {
  return {
    id: 'a',
    title: '公告',
    body: '內文',
    category: '一般',
    expiresOn: '',
    pinned: false,
    authorId: 'lin',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    readBy: ['lin'],
    ...overrides,
  };
}

test('pinned announcements stay above newer ones, and expired ones drop off', () => {
  const rows = visibleAnnouncements([
    note({ id: 'new', pinned: false, createdAt: '2026-12-06T00:00:00.000Z' }),
    note({ id: 'old-pin', pinned: true, createdAt: '2026-11-01T00:00:00.000Z' }),
    note({ id: 'expired-pin', pinned: true, expiresOn: '2026-12-05', createdAt: '2026-12-06T08:00:00.000Z' }),
    note({ id: 'today', pinned: false, expiresOn: today, createdAt: '2026-12-02T00:00:00.000Z' }),
  ], today);
  assert.deepEqual(rows.map((row) => row.id), ['old-pin', 'new', 'today']);
});

test('marking an announcement read is recorded once per member', () => {
  const original = note({ readBy: ['lin'] });
  assert.equal(isUnread(original, 'wang'), true);
  const once = markRead(original, 'wang');
  assert.deepEqual(once.readBy, ['lin', 'wang']);
  assert.equal(isUnread(once, 'wang'), false);
  assert.equal(markRead(once, 'wang'), once);
});

test('authors can remove their own post, and only the professor can pin or remove someone else', () => {
  const state = {
    users: [
      { id: 'prof', role: 'professor' },
      { id: 'lin', role: 'student' },
      { id: 'wang', role: 'student' },
    ],
    announcements: [note({ id: 'post', authorId: 'lin', pinned: false })],
  };
  assert.equal(setPinned(state, { id: 'post', pinned: true }, 'lin').code, 'forbidden');
  const pinned = setPinned(state, { id: 'post', pinned: true }, 'prof');
  assert.equal(pinned.ok, true);
  assert.equal(pinned.state.announcements[0].pinned, true);
  assert.equal(deleteAnnouncement(state, { id: 'post' }, 'wang').code, 'forbidden');
  assert.equal(deleteAnnouncement(state, { id: 'post' }, 'lin').ok, true);
  assert.equal(deleteAnnouncement(state, { id: 'post' }, 'prof').state.announcements.length, 0);
  const posted = postAnnouncement(state, {
    title: '學生公告',
    body: '範例',
    category: '一般',
    expiresOn: '',
    pinned: true,
  }, 'wang');
  assert.equal(posted.ok, true);
  assert.equal(posted.state.announcements.at(-1).pinned, false);
  assert.deepEqual(posted.state.announcements.at(-1).readBy, ['wang']);
});
