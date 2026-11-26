import express from 'express';
import jwt from 'jsonwebtoken';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';

export const ISSUER = 'studydesk-api';
export const AUDIENCE = 'studydesk-client';

// A public demo account, not a registration or production user system.
const salt = randomBytes(16);
const passwordHash = scryptSync('Study123!', salt, 64);
const user = { id: 'student-1', name: 'Alikhan', email: 'student@example.com' };

export function createApp({ secret = randomBytes(32).toString('hex') } = {}) {
  const app = express();
  const tasks = new Map([[user.id, [
    { id: 'task-1', text: 'Understand Redux data flow', completed: true },
    { id: 'task-2', text: 'Try a JWT-protected request', completed: false },
    { id: 'task-3', text: 'Add a task and watch the action log', completed: false },
  ]]]);
  app.use(express.json({ limit: '10kb' }));
  app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

  app.post('/api/login', (req, res) => {
    const { email, password, shortSession } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || password.length > 256) {
      return res.status(400).json({ message: 'Enter an email and password.' });
    }
    const matches = timingSafeEqual(scryptSync(password, salt, 64), passwordHash);
    if (email !== user.email || !matches) {
      return res.status(401).json({ message: 'Incorrect email or password.' });
    }
    const token = jwt.sign({ name: user.name }, secret, {
      algorithm: 'HS256', subject: user.id, issuer: ISSUER,
      audience: AUDIENCE, expiresIn: shortSession === true ? '30s' : '15m',
    });
    res.json({ token, user });
  });

  // Every protected endpoint verifies the signature AND the expected claims.
  app.use('/api', (req, res, next) => {
    const match = /^Bearer (\S+)$/.exec(req.get('Authorization') ?? '');
    if (!match) return res.status(401).json({ message: 'A Bearer token is required.' });
    try {
      const claims = jwt.verify(match[1], secret, {
        algorithms: ['HS256'], issuer: ISSUER, audience: AUDIENCE,
      });
      if (claims.sub !== user.id) return res.status(401).json({ message: 'Unknown user.' });
      req.userId = claims.sub;
      next();
    } catch (error) {
      res.status(401).json({ message: error.name === 'TokenExpiredError'
        ? 'Your token expired. Sign in again.' : 'Invalid token. Access denied.' });
    }
  });

  app.get('/api/me', (_req, res) => res.json({ user, message: 'JWT verified by the server. Protected request accepted.' }));
  app.get('/api/tasks', (req, res) => res.json(tasks.get(req.userId)));
  app.post('/api/tasks', (req, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text || text.length > 120) return res.status(400).json({ message: 'Use 1–120 characters for a task.' });
    const task = { id: randomUUID(), text, completed: false };
    tasks.get(req.userId).push(task);
    res.status(201).json(task);
  });
  app.patch('/api/tasks/:id', (req, res) => {
    const task = tasks.get(req.userId).find(item => item.id === req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    if (typeof req.body?.completed !== 'boolean') return res.status(400).json({ message: 'completed must be true or false.' });
    task.completed = req.body.completed;
    res.json(task);
  });
  app.delete('/api/tasks/:id', (req, res) => {
    const items = tasks.get(req.userId);
    const index = items.findIndex(item => item.id === req.params.id);
    if (index === -1) return res.status(404).json({ message: 'Task not found.' });
    items.splice(index, 1);
    res.status(204).end();
  });
  app.use('/api', (_req, res) => res.status(404).json({ message: 'Endpoint not found.' }));

  const dist = fileURLToPath(new URL('../dist/', import.meta.url));
  if (existsSync(dist)) app.use(express.static(dist));
  app.use((error, _req, res, _next) => {
    const status = error.status === 400 ? 400 : error.status === 413 ? 413 : 500;
    res.status(status).json({ message: status === 500 ? 'Server error.' : 'Invalid or oversized JSON body.' });
  });
  return app;
}
