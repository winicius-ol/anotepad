import { Router, Request, Response } from 'express';
import { NotesDatabase } from '../db';
import {
  hashPassword,
  noteCookieName,
  signNoteToken,
  verifyNoteToken,
  verifyPassword,
} from '../auth';
import { isValidSlug, normalizeSlug } from '../utils';

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.COOKIE_SECURE === 'true',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

export function createNotesRouter(db: NotesDatabase): Router {
  const router = Router();

  router.get('/:slug', (req: Request, res: Response) => {
    const slug = normalizeSlug(req.params.slug);
    if (!isValidSlug(slug)) {
      res.status(400).json({ error: 'Nome de URL inválido ou reservado.' });
      return;
    }

    const note = db.getNoteBySlug(slug);
    if (!note) {
      res.json({ exists: false, slug });
      return;
    }

    const token = req.cookies?.[noteCookieName(slug)] as string | undefined;
    const canEdit = verifyNoteToken(token, slug, note.password_version);

    res.json({
      exists: true,
      slug: note.slug,
      title: note.title,
      content: note.content,
      canEdit,
      createdAt: note.created_at,
      updatedAt: note.updated_at,
    });
  });

  router.post('/:slug/claim', (req: Request, res: Response) => {
    const slug = normalizeSlug(req.params.slug);
    if (!isValidSlug(slug)) {
      res.status(400).json({ error: 'Nome de URL inválido ou reservado.' });
      return;
    }

    const { password, title, content } = req.body ?? {};
    if (typeof password !== 'string' || password.length < 4) {
      res
        .status(400)
        .json({ error: 'A senha mestra deve ter pelo menos 4 caracteres.' });
      return;
    }

    const existing = db.getNoteBySlug(slug);
    if (existing) {
      res
        .status(409)
        .json({ error: 'Este caminho já pertence a alguém. Digite a senha mestra para editar.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const note = db.createNote({
      slug,
      title: typeof title === 'string' ? title : '',
      content: typeof content === 'string' ? content : '',
      passwordHash,
    });

    const token = signNoteToken(slug, note.password_version);
    res.cookie(noteCookieName(slug), token, cookieOptions());

    res.status(201).json({
      exists: true,
      slug: note.slug,
      title: note.title,
      content: note.content,
      canEdit: true,
      createdAt: note.created_at,
      updatedAt: note.updated_at,
    });
  });

  router.post('/:slug/unlock', (req: Request, res: Response) => {
    const slug = normalizeSlug(req.params.slug);
    if (!isValidSlug(slug)) {
      res.status(400).json({ error: 'Nome de URL inválido.' });
      return;
    }

    const note = db.getNoteBySlug(slug);
    if (!note) {
      res.status(404).json({ error: 'Bloco de notas não encontrado.' });
      return;
    }

    const { password } = req.body ?? {};
    if (typeof password !== 'string' || !verifyPassword(password, note.password_hash)) {
      res.status(401).json({ error: 'Senha mestra incorreta.' });
      return;
    }

    const token = signNoteToken(slug, note.password_version);
    res.cookie(noteCookieName(slug), token, cookieOptions());
    res.json({ canEdit: true });
  });

  router.post('/:slug/lock', (req: Request, res: Response) => {
    const slug = normalizeSlug(req.params.slug);
    res.clearCookie(noteCookieName(slug), { path: '/' });
    res.json({ canEdit: false });
  });

  router.put('/:slug', (req: Request, res: Response) => {
    const slug = normalizeSlug(req.params.slug);
    if (!isValidSlug(slug)) {
      res.status(400).json({ error: 'Nome de URL inválido.' });
      return;
    }

    const note = db.getNoteBySlug(slug);
    if (!note) {
      res.status(404).json({ error: 'Bloco de notas não encontrado.' });
      return;
    }

    const token = req.cookies?.[noteCookieName(slug)] as string | undefined;
    if (!verifyNoteToken(token, slug, note.password_version)) {
      res.status(401).json({ error: 'Sessão expirada ou sem permissão de edição.' });
      return;
    }

    const { title, content } = req.body ?? {};
    if (typeof content !== 'string') {
      res.status(400).json({ error: 'Conteúdo inválido.' });
      return;
    }

    const updated = db.updateNoteContent(slug, {
      title: typeof title === 'string' ? title : undefined,
      content,
    });

    res.json({
      slug: updated!.slug,
      title: updated!.title,
      content: updated!.content,
      updatedAt: updated!.updated_at,
    });
  });

  return router;
}
