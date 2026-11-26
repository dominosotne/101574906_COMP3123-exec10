import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { createApp, ISSUER, AUDIENCE } from '../server/app.js';

const secret = 'test-only-secret-with-at-least-32-characters';
let server, base, token;
before(async () => {
  server = createApp({ secret }).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => new Promise(resolve => server.close(resolve)));
const call = (path, method = 'GET', body, bearer = token) => fetch(base + path, {
  method, headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
});

test('protected endpoints reject requests without a token', async () => {
  for (const [path, method, body] of [['/me', 'GET'], ['/tasks', 'GET'], ['/tasks', 'POST', { text: 'x' }], ['/tasks/task-1', 'PATCH', { completed: false }], ['/tasks/task-1', 'DELETE']]) {
    assert.equal((await call(path, method, body, '')).status, 401);
  }
});
test('wrong credentials are rejected; a valid login issues expected JWT claims', async () => {
  assert.equal((await call('/login', 'POST', { email: 'student@example.com', password: 'wrong' })).status, 401);
  const response = await call('/login', 'POST', { email: 'student@example.com', password: 'Study123!' });
  assert.equal(response.status, 200);
  const data = await response.json();
  token = data.token;
  assert.equal(data.user.name, 'Alikhan');
  const claims = jwt.verify(token, secret, { algorithms: ['HS256'], issuer: ISSUER, audience: AUDIENCE });
  assert.equal(claims.sub, 'student-1');
  assert.equal(claims.exp - claims.iat, 900);
});
test('valid token gives access to profile and complete task CRUD', async () => {
  assert.equal((await call('/me')).status, 200);
  const initial = await (await call('/tasks')).json();
  const response = await call('/tasks', 'POST', { text: '  Integration test task  ' });
  assert.equal(response.status, 201);
  const task = await response.json();
  assert.equal(task.text, 'Integration test task');
  const updated = await (await call(`/tasks/${task.id}`, 'PATCH', { completed: true })).json();
  assert.equal(updated.completed, true);
  assert.equal((await call(`/tasks/${task.id}`, 'DELETE')).status, 204);
  assert.equal((await (await call('/tasks')).json()).length, initial.length);
  assert.equal((await call(`/tasks/${task.id}`, 'DELETE')).status, 404);
});
test('task input validation rejects blank, oversized and invalid updates', async () => {
  assert.equal((await call('/tasks', 'POST', { text: ' ' })).status, 400);
  assert.equal((await call('/tasks', 'POST', { text: 'x'.repeat(121) })).status, 400);
  assert.equal((await call('/tasks/task-1', 'PATCH', { completed: 'yes' })).status, 400);
});
test('short session uses a 30-second expiry', async () => {
  const data = await (await call('/login', 'POST', { email: 'student@example.com', password: 'Study123!', shortSession: true })).json();
  const claims = jwt.verify(data.token, secret);
  assert.equal(claims.exp - claims.iat, 30);
});
test('server rejects expired, altered, wrong-issuer, wrong-audience and wrong-algorithm JWTs', async () => {
  const options = { subject: 'student-1', issuer: ISSUER, audience: AUDIENCE, expiresIn: '15m', algorithm: 'HS256' };
  const variants = [
    jwt.sign({}, secret, { ...options, expiresIn: -1 }),
    jwt.sign({ name: 'Imposter' }, 'different-secret', options),
    jwt.sign({}, secret, { ...options, issuer: 'imposter-api' }),
    jwt.sign({}, secret, { ...options, audience: 'another-app' }),
    jwt.sign({}, secret, { ...options, algorithm: 'HS384' }),
  ];
  for (const invalid of variants) assert.equal((await call('/me', 'GET', undefined, invalid)).status, 401);
  const expired = await (await call('/me', 'GET', undefined, variants[0])).json();
  assert.match(expired.message, /expired/);
});
