import { t } from '../i18n.js';
import { esc } from './html.js';
import { renderHome } from './screens/home.js';
import {
  renderApprovals,
  renderBookings,
  renderRoom,
  renderRoomAdmin,
  renderRooms,
  renderUsage,
} from './screens/booking.js';
import { renderLiterature, renderProjects, renderThesis } from './screens/academic.js';
import { renderBoard } from './screens/board.js';
import { renderBox, renderRestock, renderStocks, renderVials } from './screens/inventory.js';
import { renderBiosafety, renderReports } from './screens/safety.js';

export function parseHash(hash) {
  const raw = (hash || '').replace(/^#/, '') || '/';
  const [pathPart, queryPart] = raw.split('?');
  const parts = pathPart.split('/').filter(Boolean);
  return {
    path: `/${parts.join('/')}`,
    parts,
    query: Object.fromEntries(new URLSearchParams(queryPart || '')),
  };
}

export function renderScreen(ctx) {
  const [top, second] = ctx.route.parts;
  if (!top) return { name: 'home', html: renderHome(ctx) };
  if (top === 'rooms') return second ? { name: 'room', html: renderRoom(ctx) } : { name: 'rooms', html: renderRooms(ctx) };
  if (top === 'bookings') return { name: 'bookings', html: renderBookings(ctx) };
  if (top === 'approvals') return { name: 'approvals', html: renderApprovals(ctx) };
  if (top === 'usage') return { name: 'usage', html: renderUsage(ctx) };
  if (top === 'room-admin') return { name: 'room-admin', html: renderRoomAdmin(ctx) };
  if (top === 'thesis') return { name: second ? 'thesis-detail' : 'thesis', html: renderThesis(ctx) };
  if (top === 'board') return { name: second ? 'announcement' : 'board', html: renderBoard(ctx) };
  if (top === 'projects') return { name: second ? 'project' : 'projects', html: renderProjects(ctx) };
  if (top === 'literature') return { name: second ? 'literature-detail' : 'literature', html: renderLiterature(ctx) };
  if (top === 'stocks') return { name: second || 'stocks', html: renderStocks(ctx) };
  if (top === 'restock') return { name: 'restock', html: renderRestock(ctx) };
  if (top === 'vials') return { name: second ? 'vial' : 'vials', html: renderVials(ctx) };
  if (top === 'box') return { name: 'box', html: renderBox(ctx) };
  if (top === 'biosafety') return { name: second || 'biosafety', html: renderBiosafety(ctx) };
  if (top === 'reports') return { name: second ? 'report' : 'reports', html: renderReports(ctx) };
  return { name: 'missing', html: `<section class="stack"><p class="empty">${esc(t('page.missing'))}</p><a href="#/">${esc(t('page.home'))}</a></section>` };
}
