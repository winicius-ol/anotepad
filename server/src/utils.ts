export const RESERVED_SLUGS = new Set([
  'admin',
  'api',
  'assets',
  'health',
  'favicon.ico',
  'robots.txt',
]);

export function normalizeSlug(raw: string | string[]): string {
  const value = Array.isArray(raw) ? raw[0] ?? '' : raw;
  return value
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '')
    .replace(/\s+/g, '-');
}

export function isValidSlug(slug: string): boolean {
  if (!slug || RESERVED_SLUGS.has(slug)) {
    return false;
  }
  return /^[a-z0-9][a-z0-9_-]{0,63}$/.test(slug);
}
