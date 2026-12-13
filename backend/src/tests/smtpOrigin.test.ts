import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import tls from 'node:tls';
import { sendSmtp, buildMessage, bareAddress, type SmtpConfig } from '../lib/smtp';
import { createMailer } from '../lib/mailer';
import { allowedOrigins, originGuard } from '../middleware/authCore';

// Throwaway self-signed certificate for localhost, used only by these tests (never by the app).
const KEY = `-----BEGIN PRIVATE KEY-----
MIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQCyW5tHI3EeA1eu
hYlm8jhhcU3/rmMLLTlefsls0hIflNUve1m4bMW7HAPnL0+YlkSJTfy+FLYYTf64
xO1ZyXp476zuFyohiv7XaJy2peoFMR+BDU5rnWMPFGIIdz8lCCH+bcnoCN0wAkdG
ttnI3QqZsG2bDvvIwZp8d64dpFkjjIeDB1anbFV0Rvkkq8oG49MXdjbwRXh9AcKi
FUXZD31jX7ZYnebqv6gtFW/jy7jRaNFjXfGxuH0c5UmKLx511VEE12XgALXiBtwN
u4qkc6BzOkKgErZqBzRvv/Elvx3XeMM/f0sxbAxmsAmRWHX/r4AipOQK31r2d9Q4
jL9U/ztZAgMBAAECggEAGWSOamXi3G2IZbnwUn5IxaK+gpje1AAHy2rMnZgY6XMk
mOJ8ZxPhYN6/tYHYWLaIIm4+fgdv12z/R2oOCrrzG1WwLqOQpX7nAl8L9LsRYtTY
EeUFla+uIz75KBBmJo0OXe1ekhD1ALlKUYiF4CGMOU5ThIBxG2do6bCWUvULldJW
uhXeSCRWHmSiXqe3Srig5XiYQmQgn7TAPo+L93wiFDfnoPQPwnI3VDs8HAfdKCyv
dOcn4p/qfnTjRHdsc3Rn4sFIBkwdQE6/ZspCf/L5jMhAcyCHWVfBHk4Gu+mjfVXB
s7DSsEPdf/m7vOp0X5pYDRwPZD5igEmtjwwSrJkJ2wKBgQDa1nwy6Z91rAoDvnLz
S+AZOoPEDi0fIwEaC/0owGe9OkL42FnJxab5oGimhb4jozaWE1H5yZUQj1b8ouGd
4sXu0c2sW/1m3k1Rh9Uvz6hT1Jt0Fn0ewtTvrVdTPbqC/th9QBf6qln7hmuchzhI
blGEibYvSZyBENeGt1ncfUWFewKBgQDQpVa2GnAPyluHoUqUBPkQRdowLzktR1zV
i/1LF+lnxtVvmQzSmUBOkB3Uu5KM70Kipr6IlmxLDlWOA+oIMsm2Qvln4AFKa8d8
rhqrRT62b8p+YkSSZwhHCPjvEPwaI/KDt+qB5d0T95GLkp52TS4yfHau7hJdCmaC
2Xyy8mboOwKBgEaF2ICPyVOinZeXSHQff5ihwtTrvJ7MKQ67zlnTp5rTq8GF92mO
yMCpcRA5CY1yi6TRlRlqXR95Eg9YblzzN9Y+xolFG+SKv2AG5i0CPrzFR1Oh67B+
GSEkO4AX5INSnXG/tfqR622jZAqNiRXOd3a+6ndSwZzWUJ6Zd9wWgtEBAoGBAIr2
Y+87YoGR1C5cRXCac0vcSjqnaRx4GCN+bkASd/kPW95NAFZPjZ4FrGigWTYWsLnl
9qbAEPZYYLEKeFfng6MprjT548IuUJoA13BU2TTm9eYBCwy7JK8zEaEgHdhHMuF5
n+3OK9V9oOllyLagJvGnJeDSXVasc6QYuE3y1ok7AoGBAM5+cd1ONCNBM1xOWg+H
7bg70r+p1tpDm4PwMdIiZouM+Jv6Xhvz+fzeakmeJsQva9uXoznKdMjWemAT+coW
O4cAE52sOrjtNYvhU11htbbvsMCa4oFig1sB89kym1BKzGWZEwr6k8wuLLpnDzt4
e8vSdRPHvl5HsXp1wtphoEaa
-----END PRIVATE KEY-----`;
const CERT = `-----BEGIN CERTIFICATE-----
MIIDJzCCAg+gAwIBAgIUDOcpNrXUlpnT27kGAcuirQ3hdG0wDQYJKoZIhvcNAQEL
BQAwFDESMBAGA1UEAwwJbG9jYWxob3N0MCAXDTI2MTIwNTA5MTA1M1oYDzIxMjYx
MTExMDkxMDUzWjAUMRIwEAYDVQQDDAlsb2NhbGhvc3QwggEiMA0GCSqGSIb3DQEB
AQUAA4IBDwAwggEKAoIBAQCyW5tHI3EeA1euhYlm8jhhcU3/rmMLLTlefsls0hIf
lNUve1m4bMW7HAPnL0+YlkSJTfy+FLYYTf64xO1ZyXp476zuFyohiv7XaJy2peoF
MR+BDU5rnWMPFGIIdz8lCCH+bcnoCN0wAkdGttnI3QqZsG2bDvvIwZp8d64dpFkj
jIeDB1anbFV0Rvkkq8oG49MXdjbwRXh9AcKiFUXZD31jX7ZYnebqv6gtFW/jy7jR
aNFjXfGxuH0c5UmKLx511VEE12XgALXiBtwNu4qkc6BzOkKgErZqBzRvv/Elvx3X
eMM/f0sxbAxmsAmRWHX/r4AipOQK31r2d9Q4jL9U/ztZAgMBAAGjbzBtMB0GA1Ud
DgQWBBQq5RqlE4ALnHAE0ivKhpa/xV4lWTAfBgNVHSMEGDAWgBQq5RqlE4ALnHAE
0ivKhpa/xV4lWTAPBgNVHRMBAf8EBTADAQH/MBoGA1UdEQQTMBGCCWxvY2FsaG9z
dIcEfwAAATANBgkqhkiG9w0BAQsFAAOCAQEAYDbHMVeQXfjez9iRrJsAx4e0XSfj
7tyRaQmRiPZVOg0bJntvN8W3+0YbL/4DZLeBqF/CSz8MvV9fZg0a4rQjCBgI3Apl
aQ5aReLUyVdN3WE4tAtq0NB5e0x/aKxCuGmm2RVEPVLiFpo6mj/DKPz62EH3eswb
JkY34qB32cmhQVOpwQ5aVjV3JnMzKmVpxX9pL2Zk8KlxKFGDn1FubC06KanQbXrI
wddcdQXt5MLDBTygrE/VdiJquNN0Y+ftc6/ax26X2BXh5KoRyNhJCVWOyV/5k4Hq
qs87EpiiwqNKMGfUzb1gZAYb75uRXNyIyx7jhDvgUt8Acka5tcnoKVWxRg==
-----END CERTIFICATE-----`;

// Every server and socket opened by these tests is torn down at the end, even if an assertion fails, so a failure never hangs the run.
const openServers: Array<net.Server | tls.Server> = []; const openSockets = new Set<net.Socket>();
after(() => { for (const s of openSockets) s.destroy(); for (const s of openServers) s.close(); });
interface Seen { lines: string[]; data: string; auth: string[]; tlsUsed: boolean }
type Mode = 'plain' | 'implicit' | 'starttls';
// A tiny fake SMTP server that records what the client says.
function fakeServer(mode: Mode, opts: { authFail?: boolean; authCaps?: string; noStartTls?: boolean; rejectRcpt?: boolean } = {}) {
  const seen: Seen = { lines: [], data: '', auth: [], tlsUsed: mode === 'implicit' };
  const handle = (sock: net.Socket) => {
    let inData = false; let buf = ''; let loginStep = 0;
    const send = (s: string) => sock.write(s + '\r\n');
    const onData = (d: Buffer) => {
      buf += d.toString('utf8');
      let i: number;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 2);
        if (inData) { if (line === '.') { inData = false; send('250 queued'); } else seen.data += line + '\n'; continue; }
        seen.lines.push(line);
        if (loginStep > 0) { seen.auth.push(line); loginStep++; send(loginStep === 2 ? '334 UGFzc3dvcmQ6' : (opts.authFail ? '535 bad credentials' : '235 ok')); if (loginStep >= 3) loginStep = 0; continue; }
        const u = line.toUpperCase();
        if (u.startsWith('EHLO')) { const caps = ['250-localhost', ...(mode === 'starttls' && !seen.tlsUsed && !opts.noStartTls ? ['250-STARTTLS'] : []), `250 AUTH ${opts.authCaps ?? 'PLAIN LOGIN'}`]; send(caps.join('\r\n')); }
        else if (u === 'STARTTLS') {
          send('220 go ahead'); sock.removeListener('data', onData);
          const secure = new tls.TLSSocket(sock, { isServer: true, key: KEY, cert: CERT }); seen.tlsUsed = true; handle(secure as unknown as net.Socket);
        }
        else if (u.startsWith('AUTH PLAIN')) { seen.auth.push(line); send(opts.authFail ? '535 bad credentials' : '235 ok'); }
        else if (u === 'AUTH LOGIN') { loginStep = 1; send('334 VXNlcm5hbWU6'); }
        else if (u.startsWith('MAIL FROM')) send('250 ok');
        else if (u.startsWith('RCPT TO')) send(opts.rejectRcpt ? '550 no such user' : '250 ok');
        else if (u === 'DATA') { inData = true; send('354 end with dot'); }
        else if (u === 'QUIT') { send('221 bye'); sock.end(); }
        else send('500 unknown');
      }
    };
    openSockets.add(sock); sock.on('data', onData); sock.on('error', () => {});
  };
  const server = mode === 'implicit' ? tls.createServer({ key: KEY, cert: CERT }, (s) => { handle(s); s.write('220 hello\r\n'); }) : net.createServer((s) => { handle(s); s.write('220 hello\r\n'); });
  openServers.push(server);
  return new Promise<{ port: number; seen: Seen; close: () => void }>((ok) => server.listen(0, '127.0.0.1', () => ok({ port: (server.address() as net.AddressInfo).port, seen, close: () => server.close() })));
}
const base = (port: number, security: SmtpConfig['security'], extra: Partial<SmtpConfig> = {}): SmtpConfig => ({ host: '127.0.0.1', port, security, from: 'SkillBridge <no-reply@example.com>', timeoutMs: 3000, tlsOptions: { ca: CERT, servername: 'localhost' }, ...extra });
const decodeBody = (data: string) => Buffer.from(data.split('\n\n')[1] ?? data.split('\n').slice(8).join(''), 'base64').toString('utf8');

test('smtp: plain connection delivers one message with correct envelope and headers', async () => {
  const s = await fakeServer('plain');
  await sendSmtp(base(s.port, 'none'), { to: 'student@example.com', subject: 'Hello', text: 'Line one\n.starts with a dot\nLine three' });
  s.close();
  assert.ok(s.seen.lines.some((l) => l === 'MAIL FROM:<no-reply@example.com>'));
  assert.ok(s.seen.lines.some((l) => l === 'RCPT TO:<student@example.com>'));
  assert.match(s.seen.data, /^From: "SkillBridge" <no-reply@example.com>/m);
  assert.match(s.seen.data, /^Subject: Hello$/m);
  assert.match(s.seen.data, /Content-Type: text\/plain; charset=utf-8/);
  const body = s.seen.data.slice(s.seen.data.indexOf('base64') + 6).replace(/\s+/g, '');
  assert.equal(Buffer.from(body, 'base64').toString('utf8'), 'Line one\n.starts with a dot\nLine three');
});

test('smtp: implicit TLS (port 465 style) verifies the certificate and authenticates with AUTH PLAIN', async () => {
  const s = await fakeServer('implicit');
  await sendSmtp(base(s.port, 'implicit', { user: 'me@example.com', pass: 'p@ss word' }), { to: 'a@example.com', subject: 'x', text: 'y' });
  s.close();
  assert.equal(s.seen.tlsUsed, true);
  const cred = s.seen.auth.find((a) => a.startsWith('AUTH PLAIN'))!;
  assert.equal(Buffer.from(cred.split(' ')[2], 'base64').toString('utf8'), '\0me@example.com\0p@ss word');
});

test('smtp: STARTTLS upgrades BEFORE sending credentials', async () => {
  const s = await fakeServer('starttls');
  await sendSmtp(base(s.port, 'starttls', { user: 'u', pass: 'p' }), { to: 'a@example.com', subject: 'x', text: 'y' });
  s.close();
  const iTls = s.seen.lines.indexOf('STARTTLS'); const iAuth = s.seen.lines.findIndex((l) => l.startsWith('AUTH'));
  assert.ok(iTls >= 0 && iAuth > iTls, 'credentials must come after STARTTLS');
  assert.equal(s.seen.tlsUsed, true);
});

test('smtp: STARTTLS is required, not optional: a server without it is refused (no plaintext fallback)', async () => {
  const s = await fakeServer('starttls', { noStartTls: true });
  await assert.rejects(sendSmtp(base(s.port, 'starttls', { user: 'u', pass: 'p' }), { to: 'a@example.com', subject: 'x', text: 'y' }), /does not offer STARTTLS/);
  s.close();
  assert.equal(s.seen.auth.length, 0, 'no credentials were sent');
});

test('smtp: an untrusted certificate is rejected', async () => {
  const s = await fakeServer('implicit');
  await assert.rejects(sendSmtp({ host: '127.0.0.1', port: s.port, security: 'implicit', from: 'a@example.com', timeoutMs: 3000 }, { to: 'a@example.com', subject: 'x', text: 'y' }));
  s.close();
});

test('smtp: AUTH LOGIN fallback when the server does not offer PLAIN', async () => {
  const s = await fakeServer('plain', { authCaps: 'LOGIN' });
  await sendSmtp(base(s.port, 'none', { user: 'bob', pass: 'secret' }), { to: 'a@example.com', subject: 'x', text: 'y' });
  s.close();
  assert.equal(Buffer.from(s.seen.auth[0], 'base64').toString(), 'bob');
  assert.equal(Buffer.from(s.seen.auth[1], 'base64').toString(), 'secret');
});

test('smtp: bad credentials and rejected recipients produce clear errors that never contain the password', async () => {
  const a = await fakeServer('plain', { authFail: true });
  const err = await sendSmtp(base(a.port, 'none', { user: 'u', pass: 'TOPSECRET' }), { to: 'a@example.com', subject: 'x', text: 'y' }).then(() => null, (e: Error) => e);
  a.close();
  assert.match(err!.message, /login failed: 535/); assert.ok(!err!.message.includes('TOPSECRET'));
  const r = await fakeServer('plain', { rejectRcpt: true });
  await assert.rejects(sendSmtp(base(r.port, 'none'), { to: 'a@example.com', subject: 'x', text: 'y' }), /recipient failed: 550/);
  r.close();
});

test('smtp: a server that never answers times out instead of hanging', async () => {
  const silent = net.createServer((c) => { openSockets.add(c); }); openServers.push(silent); await new Promise<void>((ok) => silent.listen(0, '127.0.0.1', () => ok()));
  const port = (silent.address() as net.AddressInfo).port;
  await assert.rejects(sendSmtp(base(port, 'none', { timeoutMs: 300 }), { to: 'a@example.com', subject: 'x', text: 'y' }), /did not answer in time|timed out/);
  silent.close();
});

test('smtp: header injection is refused and non-ASCII names/subjects are encoded', () => {
  assert.throws(() => buildMessage({ from: 'a@example.com' }, { to: 'x@example.com\r\nBcc: evil@example.com', subject: 's', text: 't' }), /Line breaks/);
  assert.throws(() => buildMessage({ from: 'a@example.com' }, { to: 'x@example.com', subject: 'Hi\nBcc: evil@example.com', text: 't' }), /Line breaks/);
  const m = buildMessage({ from: 'مهارة <no-reply@example.com>' }, { to: 'x@example.com', subject: 'مرحبا', text: 't' });
  assert.match(m, /^Subject: =\?UTF-8\?B\?/m); assert.match(m, /^From: =\?UTF-8\?B\?[^ ]+ <no-reply@example.com>/m);
  assert.throws(() => bareAddress('not-an-email'), /Invalid email/);
});

test('mailer: smtp driver configuration rules (plaintext SMTP is never honoured in production)', async () => {
  assert.equal(createMailer({ driver: 'smtp', smtp: { host: 'smtp.example.com' } }).configured, true);
  assert.equal(createMailer({ driver: 'smtp', smtp: {} }).configured, false, 'no host: not configured');
  assert.equal(createMailer({ driver: 'smtp', production: true, smtp: { host: 'h', security: 'none' } }).configured, false);
  assert.equal(createMailer({ driver: 'smtp', production: true, smtp: { host: 'h', security: 'starttls' } }).configured, true);
  const m = createMailer({ driver: 'smtp', smtp: { host: 'h' } }); assert.equal(m.driver, 'smtp');
  const s = await fakeServer('plain');
  const live = createMailer({ driver: 'smtp', from: 'SkillBridge <no-reply@example.com>', smtp: { host: '127.0.0.1', port: s.port, security: 'none' } });
  await live.send({ to: 'student@example.com', subject: 'Reset your password', text: 'Use this link' });
  s.close(); assert.match(s.seen.data, /^Subject: Reset your password$/m);
});

test('origin guard: localhost, 127.0.0.1 and [::1] all work in development; only the exact origin in production', () => {
  const dev = allowedOrigins('http://localhost:5173', false);
  assert.deepEqual(new Set(dev), new Set(['http://localhost:5173', 'http://127.0.0.1:5173', 'http://[::1]:5173']));
  assert.deepEqual(allowedOrigins('https://app.example.com', false), ['https://app.example.com']);
  assert.deepEqual(allowedOrigins('http://localhost:5173/', true), ['http://localhost:5173'], 'production: exact origin only, trailing slash trimmed');
  const run = (list: string[], origin?: string, method = 'POST') => { let code = 0; const res = { status(c: number) { code = c; return res; }, json() { return res; } }; let passed = false; originGuard(list)({ method, headers: origin === undefined ? {} : { origin } }, res, () => { passed = true; }); return { code, passed }; };
  assert.equal(run(dev, 'http://127.0.0.1:5173').passed, true);
  assert.equal(run(dev, 'http://evil.example').code, 403);
  assert.equal(run(dev).code, 403, 'a missing Origin on a state-changing request is refused');
  assert.equal(run(dev, undefined, 'GET').passed, true, 'reads are not origin-checked');
  assert.equal(run(['http://localhost:5173'], 'http://127.0.0.1:5173').code, 403, 'not allowed when the list is exact');
  assert.equal(run(dev, 'http://localhost:9999').code, 403, 'a different port is a different origin');
});
