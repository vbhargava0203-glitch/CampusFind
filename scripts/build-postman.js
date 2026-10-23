import fs from 'node:fs/promises';
const requests = [];
function add(name, method, path, expected, body, tests = []) {
  const item = { name, request: { method, header: [{ key: 'X-CSRF-Token', value: '{{csrfToken}}' }, { key: 'Content-Type', value: 'application/json' }], url: '{{baseUrl}}/api' + path }, event: [{ listen: 'test', script: { type: 'text/javascript', exec: [
    `pm.test('HTTP ${expected}', () => pm.response.to.have.status(${expected}));`,
    `pm.test('Consistent JSON envelope', () => pm.expect(pm.response.json().ok).to.eql(${expected < 400}));`, ...tests
  ] } }] };
  if (body) item.request.body = { mode: 'raw', raw: JSON.stringify(body, null, 2), options: { raw: { language: 'json' } } };
  requests.push(item);
}
const registration = (who, name) => ({ name, email: '{{' + who + 'Email}}', password: '{{testPassword}}', passwordConfirm: '{{testPassword}}' });
const login = who => ({ email: '{{' + who + 'Email}}', password: '{{testPassword}}' });
const report = { title: 'Postman notebook {{runId}}', category: 'Books & Stationery', description: 'Fictional notebook created by the repeatable API test collection.', location: '{{testLocation}}', relevantDate: '2026-01-02', type: 'found' };
add('00 Initialise session and test run', 'GET', '/auth/me', 200);
requests[0].event.push({ listen: 'prerequest', script: { type: 'text/javascript', exec: [
  "const id = Date.now() + '-' + pm.variables.replaceIn('{{$guid}}').slice(0, 8);",
  "pm.collectionVariables.set('runId', id);",
  "pm.collectionVariables.set('ownerEmail', 'owner-' + id + '@example.invalid');",
  "pm.collectionVariables.set('claimantEmail', 'claimant-' + id + '@example.invalid');",
  "pm.collectionVariables.set('testPassword', 'Testing-' + pm.variables.replaceIn('{{$guid}}'));",
  "['itemId', 'claimId', 'csrfToken'].forEach(k => pm.collectionVariables.unset(k));"
] } });
add('01 Load configured locations', 'GET', '/config', 200, null, ["pm.collectionVariables.set('testLocation', pm.response.json().data.locations[0]);"]);
add('02 Invalid registration input', 'POST', '/auth/register', 400, { name: 'X', email: 'invalid', password: 'short', passwordConfirm: 'mismatch' }, ["pm.test('Validation details supplied', () => pm.expect(pm.response.json().details.length).to.be.above(0));"]);
add('03 Successful owner registration', 'POST', '/auth/register', 201, registration('owner', 'Postman Owner'), ["pm.test('Public role is user', () => pm.expect(pm.response.json().data.user.role).to.eql('user'));", "pm.collectionVariables.set('ownerId', pm.response.json().data.user.id);"]);
add('04 Create authenticated item', 'POST', '/items', 201, report, ["pm.collectionVariables.set('itemId', pm.response.json().data.id);"]);
add('05 Retrieve created item', 'GET', '/items/{{itemId}}', 200, null, ["pm.test('Item belongs to owner', () => pm.expect(pm.response.json().data.item.creator).to.eql(pm.collectionVariables.get('ownerId')));", "pm.test('No public email or evidence', () => {const i=pm.response.json().data.item; pm.expect(i).not.to.have.property('email'); pm.expect(i).not.to.have.property('evidence');});"]);
add('06 Combined search filter and date sorting', 'GET', '/items?q={{runId}}&category=Books%20%26%20Stationery&type=found&location={{testLocation}}&sort=recent-date&page=1&limit=1', 200, null, ["pm.test('Exactly the test item matches', () => { const d=pm.response.json().data; pm.expect(d.total).to.eql(1); pm.expect(d.items[0]._id).to.eql(pm.collectionVariables.get('itemId')); });"]);
add('07 Authorized item update', 'PATCH', '/items/{{itemId}}', 200, { title: 'Updated Postman notebook {{runId}}' });
add('08 Verify updated item', 'GET', '/items/{{itemId}}', 200, null, ["pm.test('Title persisted', () => pm.expect(pm.response.json().data.item.title).to.eql('Updated Postman notebook ' + pm.collectionVariables.get('runId')));"]);
add('09 Self claim rejection', 'POST', '/items/{{itemId}}/claims', 409, { evidence: 'The owner cannot respond to their own item.' });
add('10 Normal user forbidden from admin', 'GET', '/admin/stats', 403);
add('11 Logout owner', 'POST', '/auth/logout', 200);
add('12 Unauthorized dashboard request', 'GET', '/dashboard', 401);
add('13 Refresh anonymous CSRF', 'GET', '/auth/me', 200);
add('14 Incorrect login credentials', 'POST', '/auth/login', 401, { email: '{{ownerEmail}}', password: 'Incorrect password' });
add('15 Register second user', 'POST', '/auth/register', 201, registration('claimant', 'Postman Claimant'));
add('16 Forbidden update by different user', 'PATCH', '/items/{{itemId}}', 403, { title: 'Unauthorized title' });
add('17 Successful private claim submission', 'POST', '/items/{{itemId}}/claims', 201, { evidence: 'The fictional notebook has a green triangle inside the back cover.' }, ["pm.collectionVariables.set('claimId', pm.response.json().data.claim._id);"]);
add('18 Duplicate active claim rejection', 'POST', '/items/{{itemId}}/claims', 409, { evidence: 'This duplicates the existing active response.' });
add('19 Claimant cannot list competing private evidence', 'GET', '/items/{{itemId}}/claims', 403);
add('20 Claimant can see own response', 'GET', '/claims/mine', 200, null, ["pm.test('Own claim is returned', () => pm.expect(pm.response.json().data.claims.some(c=>c._id===pm.collectionVariables.get('claimId'))).to.eql(true));"]);
add('21 Claimant cannot approve', 'PATCH', '/claims/{{claimId}}/status', 403, { status: 'approved' });
add('22 Logout claimant', 'POST', '/auth/logout', 200);
add('23 Refresh anonymous CSRF', 'GET', '/auth/me', 200);
add('24 Successful owner login', 'POST', '/auth/login', 200, login('owner'));
add('25 Owner reviews received claim', 'GET', '/items/{{itemId}}/claims', 200);
add('26 Authorized claim approval', 'PATCH', '/claims/{{claimId}}/status', 200, { status: 'approved', reviewNote: 'Identifying details match. Await physical handover.' });
add('27 Approval reserves without claiming recovery', 'GET', '/items/{{itemId}}', 200, null, ["pm.test('Reserved before handover', () => pm.expect(pm.response.json().data.item.status).to.eql('reserved'));"]);
add('28 Confirm physical recovery', 'POST', '/items/{{itemId}}/confirm-recovery', 200);
add('29 Verify recovered status', 'GET', '/items/{{itemId}}', 200, null, ["pm.test('Recovered after handover', () => pm.expect(pm.response.json().data.item.status).to.eql('recovered'));"]);
add('30 Owner logout', 'POST', '/auth/logout', 200);
add('31 Refresh anonymous CSRF', 'GET', '/auth/me', 200);
add('32 Claimant login', 'POST', '/auth/login', 200, login('claimant'));
add('33 Prevent claim after recovery', 'POST', '/items/{{itemId}}/claims', 409, { evidence: 'A recovered item must not accept more claims.' });
add('34 Final logout', 'POST', '/auth/logout', 200);
add('35 Protected access removed', 'GET', '/claims/mine', 401);
const collection = { info: { name: 'CampusFind complete API workflow', schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json', description: 'Run the entire collection in order against a dedicated test or demonstration database. It creates unique fictional users and one recovery record per run. Cookies are managed by Postman/Newman. CSRF tokens are refreshed after every authentication change. Never run against a real campus production database.' },
  variable: [{ key: 'baseUrl', value: 'http://localhost:3000' }],
  event: [{ listen: 'test', script: { type: 'text/javascript', exec: ["const body = pm.response.json();", "if (body.data && body.data.csrfToken) pm.collectionVariables.set('csrfToken', body.data.csrfToken);"] } }], item: requests };
await fs.mkdir('postman', { recursive: true });
await fs.writeFile('postman/CampusFind.postman_collection.json', JSON.stringify(collection, null, 2));
for (const [name, url] of [['Local', 'http://localhost:3000'], ['Deployed', 'https://YOUR-APP-HOSTNAME']]) await fs.writeFile(`postman/CampusFind.${name}.postman_environment.json`, JSON.stringify({ name: 'CampusFind ' + name, values: [{ key: 'baseUrl', value: url, enabled: true }], _postman_variable_scope: 'environment' }, null, 2));
console.log(`${requests.length} Postman requests generated.`);
