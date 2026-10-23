import { api, session } from './api.js';
import { $, element, link, badge, date, options, toast, errors, submit, confirm, empty, visual, card, cards, heading, pagination } from './ui.js';

export async function home() {
  $('#main').innerHTML = `<div class="container"><section class="hero" aria-labelledby="hero-title"><div><span class="eyebrow">A campus that looks out for each other</span><h1 id="hero-title">Lost something?<br>Let's bring it <em>home.</em></h1><p>A place for misplaced essentials and thoughtful finds. Connect the dots, find your belongings, and help someone find theirs.</p><div class="actions"><a class="button" href="/report?type=lost">Report lost item <span aria-hidden="true">↗</span></a><a class="button secondary" href="/report?type=found">Report found item</a></div><p class="micro">One small report can make someone's day.</p></div><div class="hero-art" aria-hidden="true"><div class="art-card"><div class="art-object"><span class="bottle-icon"></span></div><strong>A familiar favourite.</strong><small>Found. And ready to go home.</small></div><div class="art-card second"><div class="art-object"><span class="key-icon"></span></div><strong>The little essentials.</strong><small>Someone is looking for these.</small></div><span class="art-note">✓ Good things find their way back.</span></div></section><div id="home-stats" class="stats-bar" aria-label="Portal statistics"></div><section class="section"><div class="section-heading"><div><h2>A little closer to found</h2><p>The latest lost and found reports from our community.</p></div><a href="/browse">Browse all items →</a></div><form class="search-bar" action="/browse"><label class="sr-only" for="home-search" hidden>Search items</label><input id="home-search" name="q" type="search" maxlength="100" placeholder="Search for a bottle, notebook, keys…" aria-label="Search lost and found items"><button type="submit">Search <span aria-hidden="true">→</span></button></form><div id="recent-items" class="item-grid"><p role="status">Loading recent reports…</p></div></section><section class="how"><div class="section-heading"><div><span class="section-label">Small steps. Happy reunions.</span><h2>From missing to back with you.</h2></div></div><div class="steps"><div><span class="step-number">01</span><h3>Look around</h3><p>Browse reports or search by item, category, and location.</p></div><div><span class="step-number">02</span><h3>Make a connection</h3><p>Report a find or send a private response with identifying details.</p></div><div><span class="step-number">03</span><h3>Bring it home</h3><p>The reporter reviews the response and confirms recovery after handover.</p></div></div></section></div>`;
  const [listing, stats] = await Promise.all([api('/items?limit=6'), api('/stats')]);
  cards($('#recent-items'), listing.items);
  for (const [value, label] of [[stats.total, 'items reported'], [stats.open, 'open reports'], [stats.recovered, 'marked recovered']]) {
    const stat = element('div', 'stat'); stat.append(element('strong', '', String(value)), element('span', '', label)); $('#home-stats').append(stat);
  }
  $('#home-stats').append(element('p', 'stats-note', 'Live database totals include clearly labelled sample records.'));
}

export async function browse(config) {
  $('#main').innerHTML = `<div class="container"><header class="page-header"><span class="eyebrow">Every report is a possible reunion</span><h1>Find what you're looking for.</h1><p>Search the campus collection of lost belongings and thoughtful finds.</p></header><form class="search-bar" id="keyword-form"><input name="q" id="keyword" type="search" maxlength="100" placeholder="What are you looking for?" aria-label="Search items"><button type="submit">Search →</button></form><div class="browse-layout"><form class="filter-panel" id="filters"><h2>Refine your search</h2><div class="field"><label for="type">Listing type</label><select id="type" name="type"><option value="">Lost & found</option><option value="lost">Lost</option><option value="found">Found</option></select></div><div class="field"><label for="category">Category</label><select id="category" name="category"></select></div><div class="field"><label for="location">Location</label><select id="location" name="location"></select></div><div class="field"><label for="status">Item status</label><select id="status" name="status"><option value="">All statuses</option><option value="open">Open</option><option value="reserved">Reserved</option><option value="recovered">Recovered</option><option value="closed">Closed</option></select></div><div class="actions"><button type="submit">Apply filters</button><a class="text-button" href="/browse">Reset all filters</a></div></form><section class="browse-results" aria-label="Search results"><div class="results-toolbar"><p id="result-count" role="status">Loading results…</p><div class="sort-control"><label for="sort">Sort by</label><select id="sort"><option value="newest">Newest reported</option><option value="oldest">Oldest reported</option><option value="recent-date">Recent date lost/found</option></select></div></div><div class="item-grid" id="results"></div><nav class="pagination" id="pages" aria-label="Results pages"></nav></section></div></div>`;
  options($('#category'), config.categories, 'All categories'); options($('#location'), config.locations, 'All locations');
  const params = new URLSearchParams(location.search);
  for (const name of ['q', 'type', 'category', 'location', 'status', 'sort']) { const field = name === 'q' ? $('#keyword') : $('#' + name); if (params.has(name)) field.value = params.get(name); }
  const navigate = () => {
    const next = new URLSearchParams();
    for (const [key, value] of new FormData($('#filters'))) if (value) next.set(key, value);
    if ($('#keyword').value.trim()) next.set('q', $('#keyword').value.trim());
    next.set('sort', $('#sort').value); location.href = '/browse?' + next;
  };
  $('#filters').onsubmit = event => { event.preventDefault(); navigate(); };
  $('#keyword-form').onsubmit = event => { event.preventDefault(); navigate(); };
  $('#sort').onchange = navigate;
  const data = await api('/items?' + params);
  $('#result-count').textContent = `${data.total} ${data.total === 1 ? 'report' : 'reports'} found`;
  if (data.items.length) cards($('#results'), data.items);
  else $('#results').append(empty('No matching items', 'Try a different keyword or clear a filter. Your item may not have been reported yet.', '/browse', 'Reset search'));
  pagination($('#pages'), data, page => { const next = new URLSearchParams(params); next.set('page', page); return '/browse?' + next; });
}

export async function authPage(register = false) {
  $('#main').innerHTML = `<div class="container"><div class="form-shell narrow"><a class="back-link" href="/browse">← Back to browsing</a><div class="panel"><span class="eyebrow">${register ? 'A little care starts here' : 'Good to see you again'}</span><h1>${register ? 'Join CampusFind.' : 'Welcome back.'}</h1><p>${register ? 'Create an account to report items and follow recovery requests.' : 'Sign in to manage your reports and private responses.'}</p><form id="auth-form"><div class="error-message" role="alert"></div>${register ? '<div class="field"><label for="name">Full name</label><input id="name" name="name" autocomplete="name" minlength="2" maxlength="80" required></div>' : ''}<div class="field"><label for="email">Email address</label><input type="email" id="email" name="email" autocomplete="email" maxlength="254" required></div><div class="field"><label for="password">Password</label><input type="password" id="password" name="password" autocomplete="${register ? 'new-password' : 'current-password'}" minlength="${register ? '12' : '1'}" maxlength="72" required>${register ? '<small class="help">At least 12 characters; maximum 72 UTF-8 bytes.</small>' : ''}</div>${register ? '<div class="field"><label for="passwordConfirm">Confirm password</label><input type="password" id="passwordConfirm" name="passwordConfirm" autocomplete="new-password" minlength="12" maxlength="72" required></div>' : ''}<button type="submit" class="full">${register ? 'Create account' : 'Sign in'} →</button></form><p class="form-footer">${register ? 'Already have an account?' : 'New to CampusFind?'} <a id="switch-auth" href="${register ? '/login' : '/register'}">${register ? 'Sign in' : 'Create an account'}</a></p></div></div></div>`;
  const next = new URLSearchParams(location.search).get('next');
  const safeNext = next && /^\/(report|dashboard|item|edit|admin)(\?|$)/.test(next) ? next : '/dashboard';
  $('#switch-auth').href += '?next=' + encodeURIComponent(safeNext);
  submit($('#auth-form'), async form => {
    if (register && form.get('password') !== form.get('passwordConfirm')) throw new Error('Passwords must match.');
    await api('/auth/' + (register ? 'register' : 'login'), { method: 'POST', body: Object.fromEntries(form) });
    location.href = safeNext;
  });
}

export async function report(config, edit = false) {
  const params = new URLSearchParams(location.search), id = params.get('id');
  const current = edit ? (await api('/items/' + id)).item : null;
  $('#main').innerHTML = `<div class="container"><div class="form-shell"><a class="back-link" href="${edit ? '/item?id=' + encodeURIComponent(id) : '/dashboard'}">← ${edit ? 'Back to item' : 'My dashboard'}</a><header><span class="eyebrow">Help a belonging find its way</span><h1>${edit ? 'Edit your report.' : 'Tell us about the item.'}</h1><p>A few useful details make it easier to recognise the right item.</p></header><div class="notice">Keep sensitive identifiers out of public descriptions and images. Save identifying details for a private response. Locations beginning with “Sample” are demonstration data.</div><form id="report-form" class="panel"><div class="error-message" role="alert"></div><div class="form-grid"><div class="field"><label for="type">I am reporting an item I…</label><select id="type" name="type" required><option value="lost">Lost</option><option value="found">Found</option></select></div><div class="field"><label for="category">Category</label><select id="category" name="category" required></select></div><div class="field span-two"><label for="title">Item name</label><input id="title" name="title" placeholder="e.g. Navy water bottle" minlength="3" maxlength="100" required></div><div class="field span-two"><label for="description">Description</label><textarea id="description" name="description" placeholder="Colour, general appearance, and where you last saw it…" minlength="10" maxlength="2000" required></textarea><small class="help">10–2,000 characters. This description is public.</small></div><div class="field"><label for="location">Location</label><select id="location" name="location" required></select></div><div class="field"><label for="relevantDate">Date lost or found</label><input type="date" id="relevantDate" name="relevantDate" min="2000-01-01" required></div><div class="field span-two"><label for="image">Item photo <span class="help">Optional · JPEG, PNG, or WebP · up to 2 MB</span></label><input id="image" name="image" type="file" accept="image/jpeg,image/png,image/webp"><img id="preview" class="image-preview" alt="Selected item photo preview" hidden>${current?.hasImage ? '<label><input type="checkbox" id="remove-image"> Remove existing photo</label>' : ''}</div></div><div class="actions"><button type="submit">${edit ? 'Save changes' : 'Publish report'} →</button><a class="button secondary" href="/dashboard">Cancel</a></div></form></div></div>`;
  options($('#category'), config.categories, 'Choose a category'); options($('#location'), config.locations, 'Choose a location');
  $('#relevantDate').max = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  $('#type').value = params.get('type') === 'found' ? 'found' : 'lost';
  if (current) for (const key of ['title', 'description', 'type', 'category', 'location', 'relevantDate']) $('#' + key).value = current[key];
  let previewUrl;
  $('#image').onchange = () => { if (previewUrl) URL.revokeObjectURL(previewUrl); const file = $('#image').files[0]; if (file) { previewUrl = URL.createObjectURL(file); $('#preview').src = previewUrl; $('#preview').hidden = false; } else $('#preview').hidden = true; };
  submit($('#report-form'), async form => {
    const file = form.get('image');
    if (file?.size > 2 * 1024 * 1024) throw new Error('The image must be 2 MB or smaller.');
    if (!file?.size) form.delete('image');
    if ($('#remove-image')?.checked) form.set('removeImage', 'true');
    const data = await api(edit ? '/items/' + id : '/items', { method: edit ? 'PATCH' : 'POST', body: form });
    location.href = '/item?id=' + data.id + '&saved=1';
  });
}

export async function manageAction(item, action, reload) {
  try {
    if (action === 'delete') {
      if (!await confirm('Delete this report? Reports with responses are retained and must be closed instead.', 'Delete report')) return;
      await api('/items/' + item._id, { method: 'DELETE' });
    } else if (action === 'recover') {
      if (!await confirm('Only confirm after the item has been physically handed over. This closes all other pending responses.', 'Confirm physical recovery')) return;
      await api('/items/' + item._id + '/confirm-recovery', { method: 'POST' });
    } else {
      if (!await confirm(action === 'closed' ? 'Close this listing and reject any pending responses?' : 'Reopen this listing to accept new responses?', action === 'closed' ? 'Close listing' : 'Reopen listing')) return;
      await api('/items/' + item._id + '/status', { method: 'PATCH', body: { status: action } });
    }
    toast('Report updated.'); await reload(action);
  } catch (error) { toast(error.message); }
}
export function management(item, reload) {
  const actions = element('div', 'manage-actions');
  if (item.status === 'open') actions.append(link('Edit', '/edit?id=' + item._id, 'button secondary'));
  for (const [text, action] of (item.status === 'reserved' ? [['Confirm recovery', 'recover']] : item.status === 'recovered' ? [] : [[item.status === 'closed' ? 'Reopen' : 'Close', item.status === 'closed' ? 'open' : 'closed'], ['Delete', 'delete']])) {
    const button = element('button', action === 'delete' ? 'secondary danger' : 'secondary', text);
    button.onclick = () => manageAction(item, action, reload); actions.append(button);
  }
  return actions;
}

export async function itemDetail() {
  const params = new URLSearchParams(location.search), id = params.get('id');
  const { item, canManage } = await api('/items/' + id);
  const container = element('div', 'container'); const intro = element('header', 'page-header'); intro.append(element('p', 'eyebrow', 'One step closer'), element('p', '', 'Recognise this item? Check the details and send a private response.')); container.append(intro);
  container.append(link('← Back to all items', '/browse', 'back-link'));
  const layout = element('div', 'detail-layout'), left = element('div', 'detail-visual'); left.append(visual(item));
  if (item.isSample) left.append(element('p', 'details-note', 'Sample record for demonstration. This is not an actual campus loss.'));
  const content = element('section', 'detail-content'), badges = element('div', 'actions'); badges.append(badge(item.type), badge(item.status));
  content.append(badges, element('h1', '', item.title), element('p', 'preserve', item.description));
  const dl = element('dl');
  for (const [label, value] of [['Category', item.category], ['Location', item.location], [item.type === 'lost' ? 'Date lost' : 'Date found', date(item.relevantDate)], ['Report submitted', date(item.createdAt)]]) { const block = element('div'); block.append(element('dt', '', label), element('dd', '', value)); dl.append(block); }
  content.append(dl);
  const actions = element('div', 'detail-actions');
  if (canManage) { actions.append(element('h3', '', 'Manage this report'), management(item, async action => { if (action === 'delete') location.href = '/dashboard'; else await itemDetail(); }), link('Review responses in dashboard →', session.user.role === 'admin' && String(item.creator) !== session.user.id ? '/admin' : '/dashboard?tab=received')); }
  else if (item.status !== 'open') actions.append(element('div', 'notice', item.status === 'reserved' ? 'A response has been approved. The handover is awaiting confirmation.' : 'This listing is no longer accepting responses.'));
  else if (!session.user) actions.append(link('Sign in to respond →', '/login?next=' + encodeURIComponent('/item?id=' + id), 'button'));
  else {
    const form = element('form'); form.innerHTML = `<h2>${item.type === 'found' ? 'Is this yours?' : 'Have you found it?'}</h2><p class="help">Your evidence is private to you, the reporter, and administrators. Include how the reporter can recognise you for the handover if you are comfortable sharing it with them.</p><div class="error-message" role="alert"></div><div class="field"><label for="evidence">${item.type === 'found' ? 'Identifying details' : 'Where and how you found it'}</label><textarea id="evidence" name="evidence" minlength="10" maxlength="2000" required placeholder="Describe a detail that helps verify the match…"></textarea></div><button type="submit">Send private response →</button>`;
    submit(form, async data => { await api('/items/' + id + '/claims', { method: 'POST', body: Object.fromEntries(data) }); form.replaceWith(element('div', 'notice', 'Response sent. Follow its progress in your dashboard.')); toast('Your response has been submitted.'); }); actions.append(form);
  }
  content.append(actions); layout.append(left, content); container.append(layout); $('#main').replaceChildren(container);
  if (params.has('saved')) { toast('Report saved.'); history.replaceState(null, '', '/item?id=' + id); }
}

export function claimCard(claim, canReview, reload) {
  const node = element('article', 'claim-card'), top = element('div', 'claim-header'), text = element('div');
  const title = element('h3'); title.append(link(claim.item?.title || 'Item unavailable', '/item?id=' + (claim.item?._id || '')));
  text.append(title, element('p', '', `${claim.responseType === 'ownership' ? 'Ownership claim' : 'Recovery response'}${claim.claimant?.name ? ' · ' + claim.claimant.name : ''} · ${date(claim.createdAt)}`));
  top.append(text, badge(claim.status)); node.append(top, element('div', 'claim-evidence preserve', claim.evidence));
  if (claim.reviewNote) node.append(element('p', 'help preserve', 'Review note: ' + claim.reviewNote));
  if (claim.status === 'approved') node.append(element('p', 'notice', claim.item?.status === 'recovered' ? 'Handover complete. This item has been marked recovered.' : 'Approved for handover. Physical recovery has not yet been confirmed.'));
  if (canReview && claim.status === 'pending') {
    const form = element('form'); form.innerHTML = `<div class="error-message" role="alert"></div><div class="claim-review"><div class="field"><label>Review note (optional)<input name="reviewNote" maxlength="500" placeholder="A short explanation or handover detail"></label></div><button type="submit" value="approved">Approve</button><button type="submit" value="rejected" class="secondary">Reject</button></div>`;
    if (claim.item?.status === 'reserved') { form.querySelector('[value=approved]').disabled = true; form.querySelector('[value=approved]').title = 'Another response is already approved.'; }
    submit(form, async (data, button) => {
      await api('/claims/' + claim._id + '/status', { method: 'PATCH', body: { status: button.value, reviewNote: data.get('reviewNote') } });
      await reload(); toast(button.value === 'approved' ? 'Approved. Confirm recovery after handover.' : 'Response rejected.');
    }); node.append(form);
  }
  if (canReview && claim.status === 'approved' && claim.item?.status === 'reserved') node.append(management(claim.item, reload));
  return node;
}

export async function dashboard() {
  const data = await api('/dashboard');
  const container = element('div', 'container view-body'); container.append(heading(`Hello, ${session.user.name.split(' ')[0]}.`, 'Your reports, private responses, and the next steps toward a reunion.'));
  const stats = element('div', 'dashboard-stats');
  for (const [n, label] of [[data.items.length, 'My reports'], [data.submitted.length, 'Responses sent'], [data.received.filter(x => x.status === 'pending').length, 'Awaiting my review'], [data.items.filter(x => x.status === 'recovered').length, 'Items recovered']]) { const box = element('div', 'dashboard-stat'); box.append(element('strong', '', n), element('span', '', label)); stats.append(box); }
  container.append(stats, link('+ Report an item', '/report', 'button'));
  const tabs = element('div', 'tabs'); tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Dashboard sections');
  const body = element('section'); body.id = 'dashboard-panel'; body.setAttribute('role', 'tabpanel'); body.tabIndex = 0;
  function show(key, focus = false) {
    for (const button of tabs.children) { button.setAttribute('aria-selected', String(button.dataset.key === key)); button.tabIndex = button.dataset.key === key ? 0 : -1; }
    body.setAttribute('aria-labelledby', 'tab-' + key); body.className = key === 'items' ? 'item-grid' : 'claim-list';
    const list = data[key];
    body.replaceChildren(...(list.length ? list.map((x, i) => { if (key !== 'items') return claimCard(x, key === 'received', dashboard); const node = card(x, i); node.append(management(x, dashboard)); return node; }) : [empty(key === 'items' ? 'Your reports will appear here' : 'No responses yet', key === 'items' ? 'Lost something or found a belonging? Start with a report.' : 'You can follow private responses and decisions here.', key === 'items' ? '/report' : '/browse', key === 'items' ? 'Report an item' : 'Browse items')]));
    history.replaceState(null, '', '/dashboard?tab=' + key);
    if (focus) body.focus();
  }
  for (const [key, label] of [['items', 'My reports'], ['submitted', 'Responses sent'], ['received', 'Responses received']]) { const button = element('button', '', label); button.dataset.key = key; button.id = 'tab-' + key; button.setAttribute('role', 'tab'); button.setAttribute('aria-controls', body.id); button.onclick = () => show(key); tabs.append(button); }
  tabs.onkeydown = event => { if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return; event.preventDefault(); const buttons = [...tabs.children]; let i = buttons.indexOf(document.activeElement); i = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (i + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length; buttons[i].focus(); show(buttons[i].dataset.key); };
  container.append(tabs, body); $('#main').replaceChildren(container);
  const tab = new URLSearchParams(location.search).get('tab'); show(['items', 'submitted', 'received'].includes(tab) ? tab : 'items');
}

export async function admin() {
  const params = new URLSearchParams(location.search), page = params.get('page') || 1, view = params.get('view') === 'claims' ? 'claims' : 'items';
  const [stats, data] = await Promise.all([api('/admin/stats'), api(`/admin/${view}?page=${page}`)]);
  const container = element('div', 'container view-body'); container.append(heading('Campus overview.', 'Review reports, manage responses, and follow recoveries. Administrator access.'));
  const boxes = element('div', 'dashboard-stats');
  for (const [key, label] of [['total', 'Total reports'], ['lost', 'Lost items'], ['found', 'Found items'], ['open', 'Open reports'], ['reserved', 'Awaiting handover'], ['recovered', 'Recovered items'], ['closed', 'Closed reports'], ['pendingClaims', 'Pending responses']]) { const box = element('div', 'dashboard-stat'); box.append(element('strong', '', stats[key]), element('span', '', label)); boxes.append(box); }
  container.append(boxes, resetPanel()); const tabs = element('div', 'tabs'); tabs.append(link('Manage listings', '/admin?view=items', 'button ' + (view === 'items' ? '' : 'secondary')), link('Manage responses', '/admin?view=claims', 'button ' + (view === 'claims' ? '' : 'secondary'))); container.append(tabs);
  const body = element('section', view === 'items' ? 'item-grid' : 'claim-list');
  const list = data[view];
  if (!list.length) body.append(empty('Nothing to review', 'New activity will appear here.', null));
  else for (const [i, value] of list.entries()) { if (view === 'claims') body.append(claimCard(value, true, admin)); else { const node = card(value, i); node.append(management(value, admin)); body.append(node); } }
  container.append(body); const pager = element('nav', 'pagination'); pager.setAttribute('aria-label', 'Administration pages'); pagination(pager, data, next => `/admin?view=${view}&page=${next}`); container.append(pager); $('#main').replaceChildren(container);
}

function resetPanel() {
  const panel = element('details', 'reset-panel');
  panel.innerHTML = `<summary>Reset all user data</summary><div class="reset-content"><h2>Start with an empty portal</h2><p id="reset-warning">This permanently deletes all reports (including samples and recovered items), uploaded images, private claims, and every other account, including other administrators. Everyone else is signed out. Your current administrator account is kept. Sample records will not return on restart. This cannot be undone in the application.</p><form id="reset-form"><label for="reset-password">Your administrator password</label><input id="reset-password" name="password" type="password" required maxlength="72" autocomplete="current-password"><label for="reset-confirmation">Type RESET ALL DATA to confirm</label><input id="reset-confirmation" name="confirmation" type="text" required autocomplete="off" spellcheck="false" aria-describedby="reset-warning"><p class="error-message" role="alert"></p><div class="actions"><button class="danger" type="submit">Permanently reset all user data</button><button class="secondary" type="button" id="reset-cancel">Cancel</button></div></form></div>`;
  const form = panel.querySelector('form');
  panel.querySelector('#reset-cancel').addEventListener('click', () => { form.reset(); form.querySelector('.error-message').textContent = ''; panel.open = false; panel.querySelector('summary').focus(); });
  submit(form, async data => {
    form.querySelector('.error-message').textContent = '';
    if (data.get('confirmation') !== 'RESET ALL DATA') throw new Error('Type RESET ALL DATA exactly to confirm.');
    const result = await api('/admin/reset', { method: 'POST', body: { password: data.get('password'), confirmation: data.get('confirmation') } });
    form.reset();
    await admin();
    toast(`Reset complete: ${result.deleted.items} reports, ${result.deleted.claims} responses and ${result.deleted.users} other accounts deleted. Your administrator account is ready to use.`);
    $('#main h1').tabIndex = -1; $('#main h1').focus();
  });
  return panel;
}
