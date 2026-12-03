import path from 'node:path';
import { NotesDatabase } from './db';
import { createApp } from './app';

const PORT = Number(process.env.PORT || 3000);
const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data/notes.db');
const CLIENT_DIST_DIR = path.resolve(__dirname, '../client');

const db = new NotesDatabase(DB_PATH);
const app = createApp(db, CLIENT_DIST_DIR);

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`ColegaSecreto rodando em http://0.0.0.0:${PORT}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
