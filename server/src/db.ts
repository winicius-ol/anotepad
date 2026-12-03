import fs from 'node:fs';
import path from 'node:path';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore node:sqlite is built-in in Node 22.5+
import { DatabaseSync } from 'node:sqlite';

export interface NoteRecord {
  slug: string;
  title: string;
  content: string;
  password_hash: string;
  password_version: number;
  created_at: string;
  updated_at: string;
}

export interface NoteSummary {
  slug: string;
  title: string;
  content_preview: string;
  char_count: number;
  created_at: string;
  updated_at: string;
}

export interface NotesStats {
  totalNotes: number;
  totalChars: number;
  updatedLast24h: number;
}

export class NotesDatabase {
  private db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS notes (
        slug TEXT PRIMARY KEY,
        title TEXT NOT NULL DEFAULT '',
        content TEXT NOT NULL DEFAULT '',
        password_hash TEXT NOT NULL,
        password_version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);
  }

  getSetting(key: string): string | undefined {
    const row = this.db
      .prepare('SELECT value FROM settings WHERE key = ?')
      .get(key) as { value: string } | undefined;
    return row?.value;
  }

  setSetting(key: string, value: string): void {
    this.db
      .prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      )
      .run(key, value);
  }

  deleteSetting(key: string): void {
    this.db.prepare('DELETE FROM settings WHERE key = ?').run(key);
  }

  getSitePasswordConfig(): { hash: string | null; version: number } {
    const hash = this.getSetting('site_password_hash') ?? null;
    const version = Number(this.getSetting('site_password_version') ?? '1');
    return { hash, version: Number.isFinite(version) ? version : 1 };
  }

  setSitePassword(passwordHash: string | null): number {
    const current = this.getSitePasswordConfig();
    const nextVersion = current.version + 1;
    this.setSetting('site_password_version', String(nextVersion));
    if (passwordHash) {
      this.setSetting('site_password_hash', passwordHash);
    } else {
      this.deleteSetting('site_password_hash');
    }
    return nextVersion;
  }

  getNoteBySlug(slug: string): NoteRecord | undefined {
    const stmt = this.db.prepare('SELECT * FROM notes WHERE slug = ?');
    return stmt.get(slug) as NoteRecord | undefined;
  }

  createNote(input: {
    slug: string;
    title?: string;
    content?: string;
    passwordHash: string;
  }): NoteRecord {
    const stmt = this.db.prepare(`
      INSERT INTO notes (slug, title, content, password_hash)
      VALUES (?, ?, ?, ?)
    `);
    stmt.run(
      input.slug,
      input.title ?? '',
      input.content ?? '',
      input.passwordHash
    );
    return this.getNoteBySlug(input.slug)!;
  }

  updateNoteContent(
    slug: string,
    input: { title?: string; content: string }
  ): NoteRecord | undefined {
    const stmt = this.db.prepare(`
      UPDATE notes
      SET title = COALESCE(?, title),
          content = ?,
          updated_at = datetime('now')
      WHERE slug = ?
    `);
    stmt.run(input.title ?? null, input.content, slug);
    return this.getNoteBySlug(slug);
  }

  listNotes(search?: string): NoteSummary[] {
    const q = search?.trim();
    if (q) {
      const pattern = `%${q}%`;
      const stmt = this.db.prepare(`
        SELECT
          slug,
          title,
          substr(content, 1, 160) AS content_preview,
          length(content) AS char_count,
          created_at,
          updated_at
        FROM notes
        WHERE slug LIKE ? OR title LIKE ? OR content LIKE ?
        ORDER BY updated_at DESC
      `);
      return stmt.all(pattern, pattern, pattern) as unknown as NoteSummary[];
    }
    const stmt = this.db.prepare(`
      SELECT
        slug,
        title,
        substr(content, 1, 160) AS content_preview,
        length(content) AS char_count,
        created_at,
        updated_at
      FROM notes
      ORDER BY updated_at DESC
    `);
    return stmt.all() as unknown as NoteSummary[];
  }

  getStats(): NotesStats {
    const row = this.db
      .prepare(`
        SELECT
          COUNT(*) AS totalNotes,
          COALESCE(SUM(length(content)), 0) AS totalChars,
          COALESCE(SUM(CASE WHEN updated_at >= datetime('now', '-1 day') THEN 1 ELSE 0 END), 0) AS updatedLast24h
        FROM notes
      `)
      .get() as { totalNotes: number; totalChars: number; updatedLast24h: number };
    return {
      totalNotes: Number(row.totalNotes),
      totalChars: Number(row.totalChars),
      updatedLast24h: Number(row.updatedLast24h),
    };
  }

  adminUpdateNote(
    slug: string,
    updates: {
      newSlug?: string;
      title?: string;
      content?: string;
      passwordHash?: string;
    }
  ): NoteRecord | undefined {
    const existing = this.getNoteBySlug(slug);
    if (!existing) return undefined;

    const targetSlug = updates.newSlug ?? existing.slug;
    const title = updates.title ?? existing.title;
    const content = updates.content ?? existing.content;
    const passwordHash = updates.passwordHash ?? existing.password_hash;
    const passwordVersion = updates.passwordHash
      ? existing.password_version + 1
      : existing.password_version;

    const stmt = this.db.prepare(`
      UPDATE notes
      SET slug = ?,
          title = ?,
          content = ?,
          password_hash = ?,
          password_version = ?,
          updated_at = datetime('now')
      WHERE slug = ?
    `);
    stmt.run(targetSlug, title, content, passwordHash, passwordVersion, slug);
    return this.getNoteBySlug(targetSlug);
  }

  deleteNote(slug: string): boolean {
    const stmt = this.db.prepare('DELETE FROM notes WHERE slug = ?');
    const result = stmt.run(slug);
    return Number(result.changes) > 0;
  }

  close(): void {
    this.db.close();
  }
}
