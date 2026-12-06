export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char]));
}

export function safeHref(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return esc(parsed.href);
  } catch {
    return '';
  }
  return '';
}

export function safeImage(src) {
  if (typeof src === 'string' && /^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(src)) return esc(src);
  return '';
}

export function person(state, id) {
  return state.users.find((user) => user.id === id);
}

export function personName(state, id) {
  return person(state, id)?.name || '—';
}

export function icon(path) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
}

export const ICONS = {
  home: 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z',
  cal: 'M7 3v2M17 3v2M4 9h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
  people: 'M8 13a3 3 0 1 0-3-3 3 3 0 0 0 3 3zm0 2c-2.8 0-5 1.4-5 3v1h10v-1c0-1.6-2.2-3-5-3zm8.5-2a2.5 2.5 0 1 0-2.5-2.5 2.5 2.5 0 0 0 2.5 2.5zM16 15c-.4 0-.8 0-1.2.1 1.3.8 2.2 1.9 2.2 3.1V19H22v-.5c0-1.8-2.4-3.5-6-3.5z',
  flask: 'M9 3h6M10 3v5.2L6.2 18A2 2 0 0 0 8 21h8a2 2 0 0 0 1.8-3L14 8.2V3',
  box: 'M3 7l9-4 9 4-9 4-9-4zm0 0v10l9 4 9-4V7M12 11v10',
  more: 'M5 7h14M5 12h14M5 17h14',
};
