import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { NotesDatabase } from './db';
import { createApp } from './app';

let db: NotesDatabase;
let server: Server;
let baseUrl: string;

beforeAll(async () => {
  db = new NotesDatabase(':memory:');
  const app = createApp(db);
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
  db.close();
});

function extractCookie(res: Response, name: string): string | null {
  const setCookies = res.headers.getSetCookie?.() ?? [];
  for (const c of setCookies) {
    if (c.startsWith(`${name}=`)) {
      return c.split(';')[0];
    }
  }
  return null;
}

describe('ColegaSecreto API', () => {
  it('rejects reserved slugs like admin and api', async () => {
    const res = await fetch(`${baseUrl}/api/notes/admin`);
    expect(res.status).toBe(400);
  });

  it('supports first-come claim, read-only view, unlock, and edit', async () => {
    // 1. Unclaimed
    const check1 = await fetch(`${baseUrl}/api/notes/minha-nota`);
    expect(check1.status).toBe(200);
    expect(await check1.json()).toEqual({ exists: false, slug: 'minha-nota' });

    // 2. Claim
    const claimRes = await fetch(`${baseUrl}/api/notes/minha-nota/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'segredo123', title: 'Lista', content: '# Olá' }),
    });
    expect(claimRes.status).toBe(201);
    const ownerCookie = extractCookie(claimRes, 'note_auth_minha-nota');
    expect(ownerCookie).toBeTruthy();

    // 3. Second claim fails with 409
    const claimAgain = await fetch(`${baseUrl}/api/notes/minha-nota/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'outra' }),
    });
    expect(claimAgain.status).toBe(409);

    // 4. Visitor without cookie can read, cannot edit
    const visitorGet = await fetch(`${baseUrl}/api/notes/minha-nota`);
    const visitorData = await visitorGet.json();
    expect(visitorData.exists).toBe(true);
    expect(visitorData.canEdit).toBe(false);
    expect(visitorData.content).toBe('# Olá');

    const visitorPut = await fetch(`${baseUrl}/api/notes/minha-nota`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'hacked' }),
    });
    expect(visitorPut.status).toBe(401);

    // 5. Wrong password fails unlock
    const badUnlock = await fetch(`${baseUrl}/api/notes/minha-nota/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'errada' }),
    });
    expect(badUnlock.status).toBe(401);

    // 6. Owner can edit with cookie
    const ownerPut = await fetch(`${baseUrl}/api/notes/minha-nota`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: ownerCookie!,
      },
      body: JSON.stringify({ title: 'Lista Atualizada', content: '# Olá Mundo' }),
    });
    expect(ownerPut.status).toBe(200);
    const updated = await ownerPut.json();
    expect(updated.content).toBe('# Olá Mundo');
  });

  it('supports admin dashboard management and invalidates old sessions on password reset', async () => {
    // Unauthorized admin request
    const unauth = await fetch(`${baseUrl}/api/admin/notes`);
    expect(unauth.status).toBe(401);

    // Admin login (default dev password: admin123)
    const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'admin123' }),
    });
    expect(loginRes.status).toBe(200);
    const adminCookie = extractCookie(loginRes, 'admin_session');
    expect(adminCookie).toBeTruthy();

    // List notes
    const listRes = await fetch(`${baseUrl}/api/admin/notes`, {
      headers: { Cookie: adminCookie! },
    });
    expect(listRes.status).toBe(200);
    const listData = await listRes.json();
    expect(listData.stats.totalNotes).toBe(1);
    expect(listData.notes[0].slug).toBe('minha-nota');

    // Unlock note before reset
    const unlockRes = await fetch(`${baseUrl}/api/notes/minha-nota/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'segredo123' }),
    });
    const oldNoteCookie = extractCookie(unlockRes, 'note_auth_minha-nota');
    expect(oldNoteCookie).toBeTruthy();

    // Admin resets password and renames slug
    const patchRes = await fetch(`${baseUrl}/api/admin/notes/minha-nota`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminCookie!,
      },
      body: JSON.stringify({ newSlug: 'nota-renomeada', newPassword: 'nova-senha' }),
    });
    expect(patchRes.status).toBe(200);

    // Old cookie no longer works on renamed note
    const stalePut = await fetch(`${baseUrl}/api/notes/nota-renomeada`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: oldNoteCookie!,
      },
      body: JSON.stringify({ content: 'stale' }),
    });
    expect(stalePut.status).toBe(401);

    // Admin deletes note
    const delRes = await fetch(`${baseUrl}/api/admin/notes/nota-renomeada`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie! },
    });
    expect(delRes.status).toBe(200);
  });
});
