import crypto from 'node:crypto';

const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto.createHash('sha256').update('anotepad-dev-secret').digest('hex');

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function verifyAdminPassword(password: string): boolean {
  const a = crypto.createHash('sha256').update(password).digest();
  const b = crypto.createHash('sha256').update(ADMIN_PASSWORD).digest();
  return crypto.timingSafeEqual(a, b);
}

interface TokenPayload {
  type: 'note' | 'admin' | 'site';
  slug?: string;
  v?: number;
  exp: number;
}

function signPayload(payload: TokenPayload): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string | undefined): TokenPayload | null {
  if (!token) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const data = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(data, 'base64url').toString('utf8')
    ) as TokenPayload;
    if (typeof payload.exp !== 'number' || Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function signNoteToken(slug: string, passwordVersion: number): string {
  return signPayload({
    type: 'note',
    slug,
    v: passwordVersion,
    exp: Date.now() + SEVEN_DAYS_MS,
  });
}

export function verifyNoteToken(
  token: string | undefined,
  slug: string,
  passwordVersion: number
): boolean {
  const payload = verifyToken(token);
  return (
    payload !== null &&
    payload.type === 'note' &&
    payload.slug === slug &&
    payload.v === passwordVersion
  );
}

export function signAdminToken(): string {
  return signPayload({
    type: 'admin',
    exp: Date.now() + ONE_DAY_MS,
  });
}

export function verifyAdminToken(token: string | undefined): boolean {
  const payload = verifyToken(token);
  return payload !== null && payload.type === 'admin';
}

export function noteCookieName(slug: string): string {
  return `note_auth_${slug}`;
}

export const ADMIN_COOKIE_NAME = 'admin_session';
export const SITE_COOKIE_NAME = 'site_access';

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

export function signSiteToken(version: number): string {
  return signPayload({
    type: 'site',
    v: version,
    exp: Date.now() + ONE_YEAR_MS,
  });
}

export function verifySiteToken(
  token: string | undefined,
  version: number
): boolean {
  const payload = verifyToken(token);
  return payload !== null && payload.type === 'site' && payload.v === version;
}
