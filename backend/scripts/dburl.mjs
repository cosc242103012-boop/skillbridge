// Identify the database a connection URL points at, so two URLs can be compared by WHAT THEY POINT AT, not by how they are spelled.
// (localhost vs 127.0.0.1 vs ::1, an explicit default port, a different ?schema= or ?sslmode= suffix all still mean the same database.)
// Used to stop test and verification tools from ever touching the real database.
const LOCAL = new Set(['localhost', '127.0.0.1', '::1', '[::1]', '0.0.0.0']);
export function dbIdentity(url) {
  if (typeof url !== 'string' || !url.trim()) return null;
  let u; try { u = new URL(url.trim()); } catch { return null; }
  if (!/^postgres(ql)?:$/.test(u.protocol)) return null;
  const host = LOCAL.has(u.hostname.toLowerCase()) ? 'localhost' : u.hostname.toLowerCase();
  const name = decodeURIComponent(u.pathname.replace(/^\//, ''));
  return { host, port: u.port || '5432', name, schema: u.searchParams.get('schema') || 'public' };
}
export function sameDatabase(a, b) {
  const x = dbIdentity(a), y = dbIdentity(b);
  return !!x && !!y && x.host === y.host && x.port === y.port && x.name === y.name && x.schema === y.schema;
}
/** A one-line, secret-free description such as "skillbridge on localhost:5432". */
export const describeDb = (url) => { const i = dbIdentity(url); return i ? `"${i.name}" on ${i.host}:${i.port}` : '(not a valid PostgreSQL URL)'; };
