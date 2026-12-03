import { NextFunction, Request, Response, Router } from 'express';
import { NotesDatabase } from '../db';
import {
  SITE_COOKIE_NAME,
  signSiteToken,
  verifyPassword,
  verifySiteToken,
} from '../auth';

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

function siteCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.COOKIE_SECURE === 'true',
    maxAge: ONE_YEAR_MS,
    path: '/',
  };
}

export function checkSiteAccess(
  req: Request,
  db: NotesDatabase
): { required: boolean; unlocked: boolean } {
  const { hash, version } = db.getSitePasswordConfig();
  if (!hash) {
    return { required: false, unlocked: true };
  }
  const cookieToken = req.cookies?.[SITE_COOKIE_NAME] as string | undefined;
  const headerToken = req.header('x-site-token');
  const unlocked =
    verifySiteToken(cookieToken, version) || verifySiteToken(headerToken, version);
  return { required: true, unlocked };
}

export function requireSiteAccess(db: NotesDatabase) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { required, unlocked } = checkSiteAccess(req, db);
    if (required && !unlocked) {
      res.status(403).json({
        error: 'Senha geral necessária para acessar o conteúdo.',
        siteAuthRequired: true,
      });
      return;
    }
    next();
  };
}

export function createSiteAuthRouter(db: NotesDatabase): Router {
  const router = Router();

  router.get('/status', (req: Request, res: Response) => {
    res.json(checkSiteAccess(req, db));
  });

  router.post('/verify', (req: Request, res: Response) => {
    const { hash, version } = db.getSitePasswordConfig();
    if (!hash) {
      res.json({ unlocked: true, token: '' });
      return;
    }

    const { password } = req.body ?? {};
    if (typeof password !== 'string' || !verifyPassword(password, hash)) {
      res.status(401).json({ error: 'Senha geral incorreta.' });
      return;
    }

    const token = signSiteToken(version);
    res.cookie(SITE_COOKIE_NAME, token, siteCookieOptions());
    res.json({ unlocked: true, token });
  });

  return router;
}
