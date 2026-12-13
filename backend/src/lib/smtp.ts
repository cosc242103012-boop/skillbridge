// Minimal SMTP submission client built only on Node's `net` and `tls` (no dependency).
// Supports: implicit TLS (port 465), STARTTLS (port 587), plain (local dev servers only), AUTH PLAIN and AUTH LOGIN.
// It sends one plain-text UTF-8 message per connection. Passwords are never logged or placed in error messages.
import net from 'node:net';
import tls from 'node:tls';
import crypto from 'node:crypto';

export type SmtpSecurity = 'implicit' | 'starttls' | 'none';
export interface SmtpConfig {
  host: string; port: number; security: SmtpSecurity; user?: string; pass?: string;
  from: string; timeoutMs?: number; heloName?: string;
  tlsOptions?: tls.ConnectionOptions; // tests pass a trusted CA here; production uses the system trust store
}
export interface SmtpMessage { to: string; subject: string; text: string }

interface Reply { code: number; lines: string[] }
const CRLF = '\r\n';

export const hasLineBreak = (s: string) => /[\r\n]/.test(s);
const ADDR = /^[^\s<>@"]+@[^\s<>@"]+\.[^\s<>@"]+$|^[^\s<>@"]+@localhost$/;
export function bareAddress(v: string): string {
  const m = v.match(/<([^<>]+)>\s*$/); const a = (m ? m[1] : v).trim();
  if (!ADDR.test(a)) throw new Error('Invalid email address.');
  return a;
}
const nonAscii = (s: string) => /[^\x20-\x7e]/.test(s);
const encWord = (s: string) => `=?UTF-8?B?${Buffer.from(s, 'utf8').toString('base64')}?=`;
function formatFrom(from: string): string {
  const m = from.match(/^(.*)<([^<>]+)>\s*$/);
  if (!m) return from.trim();
  const name = m[1].trim().replace(/^"|"$/g, '');
  if (!name) return `<${m[2].trim()}>`;
  return `${nonAscii(name) ? encWord(name) : `"${name.replace(/(["\\])/g, '\\$1')}"`} <${m[2].trim()}>`;
}
const wrap76 = (b64: string) => b64.replace(/(.{76})/g, `$1${CRLF}`);

export function buildMessage(cfg: Pick<SmtpConfig, 'from' | 'heloName'>, m: SmtpMessage, now = new Date()): string {
  for (const v of [cfg.from, m.to, m.subject]) if (hasLineBreak(v)) throw new Error('Line breaks are not allowed in email headers.');
  const domain = (bareAddress(cfg.from).split('@')[1] || 'localhost');
  const headers = [
    `From: ${formatFrom(cfg.from)}`, `To: <${bareAddress(m.to)}>`,
    `Subject: ${nonAscii(m.subject) ? encWord(m.subject) : m.subject}`,
    `Date: ${now.toUTCString().replace('GMT', '+0000')}`,
    `Message-ID: <${crypto.randomBytes(12).toString('hex')}@${domain}>`,
    'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64',
  ];
  return headers.join(CRLF) + CRLF + CRLF + wrap76(Buffer.from(m.text, 'utf8').toString('base64')) + CRLF;
}

class Session {
  private buf = ''; private cur: string[] = []; private queue: Reply[] = []; private waiter: { ok: (r: Reply) => void; bad: (e: Error) => void } | null = null; private failure: Error | null = null;
  private onData = (d: Buffer) => { this.buf += d.toString('utf8'); this.pump(); };
  private onFail = (e?: Error) => { this.failure = e ?? new Error('SMTP connection closed unexpectedly.'); if (this.waiter) { const w = this.waiter; this.waiter = null; w.bad(this.failure); } };
  private onErr = (e: Error) => this.onFail(e); private onClose = () => this.onFail();
  constructor(public sock: net.Socket, private timeoutMs: number) { sock.on('data', this.onData); sock.on('error', this.onErr); sock.on('close', this.onClose); }
  detach() { this.sock.off('data', this.onData); this.sock.off('error', this.onErr); this.sock.off('close', this.onClose); }
  private pump() {
    let i: number;
    while ((i = this.buf.indexOf('\n')) >= 0) {
      const line = this.buf.slice(0, i).replace(/\r$/, ''); this.buf = this.buf.slice(i + 1);
      this.cur.push(line);
      if (/^\d{3}( |$)/.test(line)) { this.queue.push({ code: Number(line.slice(0, 3)), lines: this.cur }); this.cur = []; }
    }
    if (this.waiter && this.queue.length) { const w = this.waiter; this.waiter = null; w.ok(this.queue.shift()!); }
  }
  read(): Promise<Reply> {
    if (this.queue.length) return Promise.resolve(this.queue.shift()!);
    if (this.failure) return Promise.reject(this.failure);
    return new Promise((ok, bad) => {
      const t = setTimeout(() => { this.waiter = null; bad(new Error('SMTP server did not answer in time.')); }, this.timeoutMs);
      this.waiter = { ok: (r) => { clearTimeout(t); ok(r); }, bad: (e) => { clearTimeout(t); bad(e); } };
    });
  }
  write(s: string) { this.sock.write(s); }
}

const fail = (what: string, r: Reply) => new Error(`SMTP ${what} failed: ${r.code} ${r.lines[r.lines.length - 1]?.slice(4) ?? ''}`.trim());

export async function sendSmtp(cfg: SmtpConfig, m: SmtpMessage): Promise<void> {
  const timeoutMs = cfg.timeoutMs ?? 15_000; const helo = cfg.heloName || 'skillbridge.local';
  const from = bareAddress(cfg.from); const to = bareAddress(m.to); const body = buildMessage(cfg, m);
  const opts = { host: cfg.host, port: cfg.port, servername: net.isIP(cfg.host) ? undefined : cfg.host, ...cfg.tlsOptions };
  const sock: net.Socket = await new Promise((ok, bad) => {
    const s = cfg.security === 'implicit' ? tls.connect(opts, () => ok(s)) : net.connect({ host: cfg.host, port: cfg.port }, () => ok(s));
    s.setTimeout(timeoutMs, () => { s.destroy(new Error('SMTP connection timed out.')); }); s.once('error', bad);
  });
  let sess = new Session(sock, timeoutMs);
  const cmd = async (line: string, expect: number[], what: string) => { sess.write(line + CRLF); const r = await sess.read(); if (!expect.includes(r.code)) throw fail(what, r); return r; };
  try {
    const greet = await sess.read(); if (greet.code !== 220) throw fail('greeting', greet);
    let ehlo = await cmd(`EHLO ${helo}`, [250], 'EHLO');
    if (cfg.security === 'starttls') {
      if (!ehlo.lines.some((l) => /STARTTLS/i.test(l))) throw new Error('The SMTP server does not offer STARTTLS, so the connection would not be encrypted.');
      await cmd('STARTTLS', [220], 'STARTTLS');
      sess.detach();
      const secure: tls.TLSSocket = await new Promise((ok, bad) => { const t = tls.connect({ socket: sock, ...opts }, () => ok(t)); t.once('error', bad); });
      sess = new Session(secure, timeoutMs);
      ehlo = await cmd(`EHLO ${helo}`, [250], 'EHLO');
    }
    if (cfg.user && cfg.pass) {
      const caps = ehlo.lines.join(' ').toUpperCase();
      if (/\bAUTH\b[^\n]*\bPLAIN\b/.test(caps) || !/\bAUTH\b[^\n]*\bLOGIN\b/.test(caps)) {
        await cmd(`AUTH PLAIN ${Buffer.from(`\0${cfg.user}\0${cfg.pass}`, 'utf8').toString('base64')}`, [235], 'login');
      } else {
        await cmd('AUTH LOGIN', [334], 'login');
        await cmd(Buffer.from(cfg.user, 'utf8').toString('base64'), [334], 'login');
        await cmd(Buffer.from(cfg.pass, 'utf8').toString('base64'), [235], 'login');
      }
    }
    await cmd(`MAIL FROM:<${from}>`, [250], 'MAIL FROM');
    await cmd(`RCPT TO:<${to}>`, [250, 251], 'recipient');
    await cmd('DATA', [354], 'DATA');
    const stuffed = body.replace(/(^|\r\n)\./g, '$1..');
    sess.write(stuffed + '.' + CRLF);
    const done = await sess.read(); if (done.code !== 250) throw fail('message', done);
    try { sess.write('QUIT' + CRLF); } catch { /* already finished */ }
  } finally { sess.detach(); sess.sock.destroy(); }
}
