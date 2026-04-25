import Database from 'better-sqlite3';
import path from 'path';

declare global {
  // eslint-disable-next-line no-var
  var __db: Database.Database | undefined;
}

const db = global.__db ?? new Database(path.join(process.cwd(), 'urls.db'));

if (!global.__db) {
  global.__db = db;
  db.exec(`
    CREATE TABLE IF NOT EXISTS urls (
      id          TEXT    PRIMARY KEY,
      name        TEXT    NOT NULL,
      url         TEXT    NOT NULL,
      category    TEXT    NOT NULL DEFAULT 'general',
      tag         TEXT    NOT NULL DEFAULT '',
      description TEXT    NOT NULL DEFAULT '',
      pinned      INTEGER NOT NULL DEFAULT 0,
      created_at  INTEGER NOT NULL,
      updated_at  INTEGER NOT NULL
    )
  `);
}

export default db;
