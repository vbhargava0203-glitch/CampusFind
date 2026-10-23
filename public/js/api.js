export const session = { user: null, csrfToken: '' };
export async function api(path, options = {}) {
  const headers = new Headers(options.headers);
  if (options.method && options.method !== 'GET') headers.set('X-CSRF-Token', session.csrfToken);
  let body = options.body;
  if (body && !(body instanceof FormData)) { headers.set('Content-Type', 'application/json'); body = JSON.stringify(body); }
  let response;
  try { response = await fetch('/api' + path, { ...options, body, headers, credentials: 'same-origin' }); }
  catch { throw new Error('Cannot reach CampusFind. Check your connection and try again.'); }
  const result = await response.json();
  if (!response.ok) { const error = new Error(result.message || 'Request failed.'); error.details = result.details; error.status = response.status; throw error; }
  if (result.data?.csrfToken) session.csrfToken = result.data.csrfToken;
  return result.data;
}
export async function getSession() { const data = await api('/auth/me'); session.user = data.user; return session.user; }
