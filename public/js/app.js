import { api, session, getSession } from './api.js';
import { $, element, link, empty } from './ui.js';
import { home, browse, authPage, report, itemDetail, dashboard, admin } from './pages.js';

$('#menu-toggle').onclick = () => { const open = $('#navigation').classList.toggle('open'); $('#menu-toggle').setAttribute('aria-expanded', String(open)); };
try {
  const [user, config] = await Promise.all([getSession(), api('/config')]);
  const nav = $('#account-nav');
  if (user) {
    nav.append(link('My dashboard', '/dashboard'));
    if (user.role === 'admin') nav.append(link('Admin', '/admin'));
    const logout = element('button', 'text-button', 'Sign out'); logout.onclick = async () => { logout.disabled = true; try { await api('/auth/logout', { method: 'POST' }); location.href = '/'; } catch (error) { logout.disabled = false; logout.textContent = error.message; } }; nav.append(logout);
  } else nav.append(link('Sign in', '/login'), link('Join CampusFind', '/register', 'button'));
  for (const a of document.querySelectorAll('nav a')) if (new URL(a.href).pathname === location.pathname) a.setAttribute('aria-current', 'page');
  const routes = { '/': home, '/browse': () => browse(config), '/login': () => authPage(false), '/register': () => authPage(true), '/report': () => report(config), '/edit': () => report(config, true), '/item': itemDetail, '/dashboard': dashboard, '/admin': admin };
  document.title = `${({ '/browse': 'Browse items', '/login': 'Sign in', '/register': 'Create an account', '/report': 'Report an item', '/edit': 'Edit report', '/item': 'Item details', '/dashboard': 'My dashboard', '/admin': 'Admin' })[location.pathname] || 'Lost & Found'} · CampusFind`;
  await (routes[location.pathname] || home)();
} catch (error) {
  const container = element('div', 'container section'); container.append(empty('We couldn’t load this page', error.message, location.href, 'Try again')); $('#main').replaceChildren(container);
}
