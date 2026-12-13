// Links entered by users are shown to other people (public portfolios, employer views), so only http(s) is accepted.
// zod's own .url() also accepts javascript:, data: and similar schemes, which would be an XSS risk in an <a href>.
export function isHttpUrl(v: string): boolean {
  let u: URL;
  try { u = new URL(v); } catch { return false; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
  return u.hostname.includes('.') || u.hostname === 'localhost';
}
