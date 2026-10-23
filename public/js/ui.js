export const $ = selector => document.querySelector(selector);
export function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
export function link(text, href, className) { const a = element('a', className, text); a.href = href; return a; }
export function badge(status) { return element('span', `badge ${status}`, status); }
export function date(value) { return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(value.length === 10 ? value + 'T00:00:00Z' : value)); }
export function options(select, values, first) {
  select.replaceChildren();
  if (first) select.add(new Option(first, ''));
  for (const value of values) select.add(new Option(value, value));
}
export function toast(message) { const node = $('#toast'); node.textContent = message; node.hidden = false; clearTimeout(toast.timer); toast.timer = setTimeout(() => { node.hidden = true; }, 6500); }
export function errors(form, error) {
  form.querySelectorAll('.field-error').forEach(x => x.remove());
  form.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
  const summary = form.querySelector('.error-message');
  summary.textContent = error.message;
  summary.tabIndex = -1; summary.focus();
  for (const detail of error.details || []) {
    const field = form.elements.namedItem(detail.field);
    if (field instanceof HTMLElement) { field.setAttribute('aria-invalid', 'true'); const note = element('span', 'field-error', detail.message); note.id = `${detail.field}-error`; field.setAttribute('aria-describedby', note.id); field.after(note); }
  }
}
export function submit(form, handler) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const buttons = [...form.querySelectorAll('button[type=submit]')];
    buttons.forEach(b => { b.disabled = true; });
    try { await handler(new FormData(form), event.submitter); }
    catch (error) { errors(form, error); }
    finally { buttons.forEach(b => { b.disabled = false; }); }
  });
}
export async function confirm(message, title = 'Confirm action') {
  const dialog = $('#confirm-dialog'); $('#confirm-title').textContent = title; $('#confirm-message').textContent = message; dialog.returnValue = ''; dialog.showModal();
  return new Promise(resolve => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), { once: true }));
}
export function empty(title, description, href = '/report', action = 'Report an item') {
  const node = element('div', 'empty'); node.append(element('h2', '', title), element('p', '', description));
  if (href) node.append(link(action, href, 'button secondary'));
  return node;
}
const iconPaths = {
  'Electronics': '<rect x="11" y="9" width="42" height="31" rx="4"/><path d="M6 48h52M25 40v8m14-8v8"/>',
  'Books & Stationery': '<path d="M10 12h19l3 5 3-5h19v38H35l-3 4-3-4H10zM32 17v37M17 23h9m-9 8h9m12-8h9m-9 8h9"/>',
  'Bags & Accessories': '<rect x="13" y="21" width="38" height="34" rx="7"/><path d="M23 24V16a9 9 0 0 1 18 0v8M21 37h22v11H21z"/>',
  'Clothing': '<path d="m22 10-14 9 7 13 7-4v26h20V28l7 4 7-13-14-9a10 10 0 0 1-20 0z"/>',
  'Keys & Cards': '<circle cx="23" cy="23" r="13"/><path d="m32 33 21 21m-7-7 6-6m-13-1 6-6"/><circle cx="20" cy="20" r="3"/>',
  'Other': '<rect x="12" y="17" width="40" height="37" rx="5"/><path d="M8 17h48M23 17v-7h18v7M25 30h14"/>'
};
export function visual(item, index = 0) {
  const box = element('div', `item-visual tone-${index % 3}`);
  if (item.hasImage) { const img = document.createElement('img'); img.src = `/api/items/${item._id}/image`; img.alt = item.title; img.loading = 'lazy'; box.append(img); }
  else { box.innerHTML = `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${iconPaths[item.category] || iconPaths.Other}</svg>`; }
  if (item.isSample) box.append(element('span', 'sample-tag', 'Sample item'));
  return box;
}
export function card(item, index = 0) {
  const node = element('article', 'item-card'); node.append(visual(item, index));
  const body = element('div', 'card-body'), badges = element('div', 'badge-row'); badges.append(badge(item.type), badge(item.status));
  const h3 = element('h3'); h3.append(link(item.title, `/item?id=${item._id}`));
  const loc = element('p', 'item-meta', `⌖ ${item.location}`), when = element('p', 'item-meta', `${item.type === 'lost' ? 'Lost' : 'Found'} on ${date(item.relevantDate)}`);
  const bottom = element('div', 'card-bottom'); bottom.append(element('span', '', item.category), link('View details ↗', `/item?id=${item._id}`));
  body.append(badges, h3, loc, when, bottom); node.append(body); return node;
}
export function cards(target, items) { target.replaceChildren(...(items.length ? items.map(card) : [empty('Nothing here yet', 'Be the first to help a belonging find its way back.') ])); }
export function heading(title, description) {
  const header = element('header', 'page-header'); header.append(element('h1', '', title), element('p', '', description)); return header;
}
export function pagination(target, data, url, onPage) {
  target.replaceChildren();
  if (data.pages < 2 && data.page === 1) return;
  if (data.page > 1) { const a = link('← Previous', url(data.page - 1), 'button secondary'); if (onPage) a.onclick = event => { event.preventDefault(); onPage(data.page - 1); }; target.append(a); }
  target.append(element('span', '', `Page ${data.page} of ${Math.max(1, data.pages)}`));
  if (data.page < data.pages) { const a = link('Next →', url(data.page + 1), 'button secondary'); if (onPage) a.onclick = event => { event.preventDefault(); onPage(data.page + 1); }; target.append(a); }
}
