// Outgoing email behind one tiny interface. SkillBridge ships NO mail server and no mail dependency:
//   none     (default) email is off; features that need it say so instead of pretending
//   console  development only; prints the message to the server log (never honoured in production)
//   webhook  POSTs { from, to, subject, text } as JSON to MAIL_WEBHOOK_URL (any transactional-email API or automation hook)
//   smtp     sends through any SMTP server (Gmail, Outlook, a provider's SMTP relay, a local MailHog). Built on Node's net/tls, no dependency.
//            Production requires encryption: SMTP_SECURITY=implicit (port 465) or starttls (port 587). 'none' is for local test servers only.
import { sendSmtp, type SmtpSecurity } from './smtp';
export interface MailMessage { to: string; subject: string; text: string }
export interface Mailer { driver: string; configured: boolean; send(m: MailMessage): Promise<void> }
export interface SmtpSettings { host?: string; port?: number; security?: SmtpSecurity; user?: string; pass?: string }
export interface MailConfig { driver: string; webhookUrl?: string; from?: string; production?: boolean; smtp?: SmtpSettings }

export function createMailer(cfg: MailConfig, fetchImpl: typeof fetch = fetch, log: (s: string) => void = console.log): Mailer {
  const from = cfg.from?.trim() || 'SkillBridge <no-reply@localhost>';
  if (cfg.driver === 'console' && !cfg.production) {
    return { driver: 'console', configured: true, async send(m) { log(`[mail:console] to=${m.to} subject=${m.subject}\n${m.text}`); } };
  }
  if (cfg.driver === 'webhook' && cfg.webhookUrl) {
    let url: URL | null = null;
    try { url = new URL(cfg.webhookUrl); } catch { url = null; }
    const okProtocol = !!url && (url.protocol === 'https:' || (!cfg.production && url.protocol === 'http:'));
    if (okProtocol) {
      return {
        driver: 'webhook', configured: true,
        async send(m) {
          const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 10_000);
          try {
            const res = await fetchImpl(cfg.webhookUrl!, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ from, to: m.to, subject: m.subject, text: m.text }), signal: ctl.signal });
            if (!res.ok) throw new Error(`Mail webhook answered HTTP ${res.status}`);
          } finally { clearTimeout(timer); }
        },
      };
    }
  }
  if (cfg.driver === 'smtp' && cfg.smtp?.host?.trim()) {
    const security: SmtpSecurity = cfg.smtp.security ?? 'starttls';
    const port = cfg.smtp.port ?? (security === 'implicit' ? 465 : 587);
    if (security !== 'none' || !cfg.production) {
      const smtp = { host: cfg.smtp.host.trim(), port, security, user: cfg.smtp.user || undefined, pass: cfg.smtp.pass || undefined, from };
      return { driver: 'smtp', configured: true, async send(m) { await sendSmtp(smtp, m); } };
    }
  }
  return { driver: 'none', configured: false, async send() { throw new Error('Email is not configured.'); } };
}
