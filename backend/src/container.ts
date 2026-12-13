import { env } from './config/env';
import { prisma } from './lib/prisma';
import { prismaAuthRepo } from './repos/prismaAuthRepo';
import { defaultConfig } from './services/authService';
import { createAuth } from './middleware/authCore';
import { createMailer } from './lib/mailer';
import { createPublicStats } from './services/publicStatsService';
import { prismaEmailVerifyRepo } from './repos/prismaEmailVerifyRepo';
import { prismaAdminUserRepo, prismaContactRepo, prismaPublicStatsRepo, prismaReportsRepo, prismaSettingsRepo } from './repos/prismaPhase9Repos';

export const authRepo = prismaAuthRepo(prisma);
export const authConfig = defaultConfig(env.SESSION_TTL_DAYS);
export const auth = createAuth(authRepo, authConfig);

// Phase 9
export const adminUserRepo = prismaAdminUserRepo(prisma, authRepo);
export const settingsRepo = prismaSettingsRepo(prisma);
export const contactRepo = prismaContactRepo(prisma);
export const reportsRepo = prismaReportsRepo(prisma);
export const publicStats = createPublicStats(prismaPublicStatsRepo(prisma));
export const mailer = createMailer({ driver: env.MAIL_DRIVER, webhookUrl: env.MAIL_WEBHOOK_URL, from: env.MAIL_FROM, production: env.NODE_ENV === 'production',
  smtp: { host: env.SMTP_HOST, port: env.SMTP_PORT, security: env.SMTP_SECURITY, user: env.SMTP_USER, pass: env.SMTP_PASS } });
export const emailVerifyRepo = prismaEmailVerifyRepo(prisma);
