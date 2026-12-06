export const CATEGORIES = ['會議', '儀器保養', '生物安全', '一般'];

export function isExpired(announcement, today) {
  return Boolean(announcement.expiresOn && announcement.expiresOn < today);
}

export function isUnread(announcement, userId) {
  return !(announcement.readBy || []).includes(userId);
}

export function visibleAnnouncements(announcements, today) {
  return (announcements || [])
    .filter((row) => !isExpired(row, today))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || String(b.createdAt).localeCompare(String(a.createdAt)));
}

export function markRead(announcement, userId) {
  if (!isUnread(announcement, userId)) return announcement;
  return { ...announcement, readBy: [...(announcement.readBy || []), userId] };
}

export function readership(announcement, users) {
  const seen = new Set(announcement.readBy || []);
  return {
    read: (users || []).filter((user) => seen.has(user.id)),
    unread: (users || []).filter((user) => !seen.has(user.id)),
  };
}
