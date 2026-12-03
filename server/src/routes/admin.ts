import { NextFunction, Request, Response, Router } from 'express';
import { NotesDatabase } from '../db';
import {
  ADMIN_COOKIE_NAME,
  hashPassword,
  signAdminToken,
  verifyAdminPassword,
  verifyAdminToken,
} from '../auth';
import { isValidSlug, normalizeSlug } from '../utils';

function adminCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.COOKIE_SECURE === 'true',
    maxAge: 24 * 60 * 60 * 1000,
    path: '/',
  };
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = req.cookies?.[ADMIN_COOKIE_NAME] as string | undefined;
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Acesso restrito ao administrador.' });
    return;
  }
  next();
}

export function createAdminRouter(db: NotesDatabase): Router {
  const router = Router();

  router.get('/me', (req: Request, res: Response) => {
    const token = req.cookies?.[ADMIN_COOKIE_NAME] as string | undefined;
    res.json({ authenticated: verifyAdminToken(token) });
  });

  router.post('/login', (req: Request, res: Response) => {
    const { password } = req.body ?? {};
    if (typeof password !== 'string' || !verifyAdminPassword(password)) {
      res.status(401).json({ error: 'Senha de administrador incorreta.' });
      return;
    }

    const token = signAdminToken();
    res.cookie(ADMIN_COOKIE_NAME, token, adminCookieOptions());
    res.json({ authenticated: true });
  });

  router.post('/logout', (_req: Request, res: Response) => {
    res.clearCookie(ADMIN_COOKIE_NAME, { path: '/' });
    res.json({ authenticated: false });
  });

  router.use(requireAdmin);

  router.get('/site-password', (_req: Request, res: Response) => {
    const { hash } = db.getSitePasswordConfig();
    res.json({ enabled: Boolean(hash) });
  });

  router.put('/site-password', (req: Request, res: Response) => {
    const password = req.body?.password;
    if (typeof password !== 'string' || password.trim() === '') {
      db.setSitePassword(null);
      res.json({ enabled: false });
      return;
    }
    if (password.length < 4) {
      res
        .status(400)
        .json({ error: 'A senha geral deve ter pelo menos 4 caracteres.' });
      return;
    }
    db.setSitePassword(hashPassword(password));
    res.json({ enabled: true });
  });

  router.get('/notes', (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const stats = db.getStats();
    const notes = db.listNotes(q);
    res.json({ stats, notes });
  });

  router.get('/notes/:slug', (req: Request, res: Response) => {
    const slug = normalizeSlug(req.params.slug);
    const note = db.getNoteBySlug(slug);
    if (!note) {
      res.status(404).json({ error: 'Bloco não encontrado.' });
      return;
    }
    res.json({
      slug: note.slug,
      title: note.title,
      content: note.content,
      createdAt: note.created_at,
      updatedAt: note.updated_at,
    });
  });

  router.post('/notes', (req: Request, res: Response) => {
    const rawSlug = typeof req.body?.slug === 'string' ? req.body.slug : '';
    const slug = normalizeSlug(rawSlug);
    if (!isValidSlug(slug)) {
      res.status(400).json({ error: 'Slug inválido ou reservado.' });
      return;
    }

    const password = req.body?.password;
    if (typeof password !== 'string' || password.length < 4) {
      res
        .status(400)
        .json({ error: 'A senha mestra deve ter pelo menos 4 caracteres.' });
      return;
    }

    if (db.getNoteBySlug(slug)) {
      res.status(409).json({ error: 'Já existe um bloco com essa URL.' });
      return;
    }

    const note = db.createNote({
      slug,
      title: typeof req.body?.title === 'string' ? req.body.title : '',
      content: typeof req.body?.content === 'string' ? req.body.content : '',
      passwordHash: hashPassword(password),
    });

    res.status(201).json({
      slug: note.slug,
      title: note.title,
      content: note.content,
      createdAt: note.created_at,
      updatedAt: note.updated_at,
    });
  });

  router.patch('/notes/:slug', (req: Request, res: Response) => {
    const slug = normalizeSlug(req.params.slug);
    const existing = db.getNoteBySlug(slug);
    if (!existing) {
      res.status(404).json({ error: 'Bloco não encontrado.' });
      return;
    }

    let newSlug: string | undefined;
    if (typeof req.body?.newSlug === 'string' && req.body.newSlug.trim() !== '') {
      const normalized = normalizeSlug(req.body.newSlug);
      if (!isValidSlug(normalized)) {
        res.status(400).json({ error: 'Novo slug inválido ou reservado.' });
        return;
      }
      if (normalized !== slug && db.getNoteBySlug(normalized)) {
        res.status(409).json({ error: 'Já existe outro bloco com esse slug.' });
        return;
      }
      newSlug = normalized;
    }

    let passwordHash: string | undefined;
    if (typeof req.body?.newPassword === 'string' && req.body.newPassword !== '') {
      if (req.body.newPassword.length < 4) {
        res
          .status(400)
          .json({ error: 'A nova senha deve ter pelo menos 4 caracteres.' });
        return;
      }
      passwordHash = hashPassword(req.body.newPassword);
    }

    const updated = db.adminUpdateNote(slug, {
      newSlug,
      title: typeof req.body?.title === 'string' ? req.body.title : undefined,
      content: typeof req.body?.content === 'string' ? req.body.content : undefined,
      passwordHash,
    });

    res.json({
      slug: updated!.slug,
      title: updated!.title,
      content: updated!.content,
      createdAt: updated!.created_at,
      updatedAt: updated!.updated_at,
    });
  });

  router.delete('/notes/:slug', (req: Request, res: Response) => {
    const slug = normalizeSlug(req.params.slug);
    const deleted = db.deleteNote(slug);
    if (!deleted) {
      res.status(404).json({ error: 'Bloco não encontrado.' });
      return;
    }
    res.json({ deleted: true, slug });
  });

  return router;
}
