import { createApp } from './app.js';

const port = Number(process.env.PORT) || 3001;
createApp({ secret: process.env.JWT_SECRET || undefined }).listen(port, '127.0.0.1', () => {
  console.log(`StudyDesk API: http://127.0.0.1:${port}`);
});
