// npm run mail:probe -- you@example.com   Sends ONE real test email through the MAIL_DRIVER configured in backend/.env.
import { env } from '../src/config/env';
import { createMailer } from '../src/lib/mailer';
async function main() {
  const to = process.argv.slice(2).find((a) => a.includes('@'));
  const m = createMailer({ driver: env.MAIL_DRIVER, webhookUrl: env.MAIL_WEBHOOK_URL, from: env.MAIL_FROM, production: env.NODE_ENV === 'production',
    smtp: { host: env.SMTP_HOST, port: env.SMTP_PORT, security: env.SMTP_SECURITY, user: env.SMTP_USER, pass: env.SMTP_PASS } });
  console.log(`MAIL_DRIVER=${env.MAIL_DRIVER} configured=${m.configured}`);
  if (!m.configured) { console.log('Email is not configured (MAIL_DRIVER=none, a webhook URL that is missing or not https, or SMTP_HOST missing / SMTP_SECURITY=none in production). See .env.example.'); process.exit(2); }
  if (!to) { console.log('Usage: npm run mail:probe -- you@example.com'); process.exit(2); }
  try { await m.send({ to, subject: 'SkillBridge test email', text: 'If you can read this, SkillBridge can send email.' }); console.log(`Sent to ${to}. Check the inbox (and spam).`); }
  catch (e) { console.log(`FAILED: ${(e as Error).message}`); process.exit(1); }
}
main();
