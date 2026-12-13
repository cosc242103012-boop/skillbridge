// Phase 1 seed scaffold. Course/lesson content is loaded from /content in Phase 4.
// Passwords come from environment variables; nothing is hardcoded.
import 'dotenv/config';
import { hashPassword } from '../src/lib/crypto';
import { PrismaClient, UserRole } from '@prisma/client';
import fs from 'node:fs';
import path from 'node:path';
import { courseContentSchema } from '../src/lib/courseSchema';
import { saveCourseContent } from '../src/repos/prismaCourseStore';
import { assessmentContentSchema } from '../src/lib/assessmentSchema';
import { importAssessment } from '../src/repos/assessmentStore';
import { seedOpportunities } from './seedOpportunities';

const prisma = new PrismaClient();

async function upsertUser(email: string, fullName: string, role: UserRole, password: string) {
  const passwordHash = await hashPassword(password);
  return prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, fullName, role, passwordHash, emailVerifiedAt: new Date() },
  });
}

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const demoPassword = process.env.SEED_DEMO_PASSWORD;
  if (!adminEmail || !adminPassword || !demoPassword) {
    throw new Error('Set SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD and SEED_DEMO_PASSWORD in backend/.env');
  }
  await upsertUser(adminEmail, 'Platform Admin', UserRole.ADMIN, adminPassword);
  const student = await upsertUser('student@skillbridge.local', 'Demo Student', UserRole.STUDENT, demoPassword);
  const demoProfile = await prisma.studentProfile.upsert({ where: { userId: student.id }, update: {}, create: { userId: student.id, headline: 'Aspiring frontend developer', location: 'Lahore, Pakistan', education: 'BSc Computer Science (demo)', discoverable: true } });
  void demoProfile; // the demo student opts in to candidate search so a verified employer has someone to find; real students are never discoverable by default
  const employer = await upsertUser('employer@skillbridge.local', 'Demo Employer', UserRole.EMPLOYER, demoPassword);
  await prisma.employerProfile.upsert({
    where: { userId: employer.id }, update: {},
    create: { userId: employer.id, companyName: 'Demo Company', verified: true },
  });
  for (const u of [student, employer]) {
    if ((await prisma.notification.count({ where: { userId: u.id } })) === 0)
      await prisma.notification.create({ data: { userId: u.id, title: 'Welcome to SkillBridge', body: 'This is a seeded demo account.' } });
  }
  // Courses come from /content/courses/*.json (built from /content/authoring). Existing slugs are skipped so re-seeding never overwrites admin edits.
  const dir = path.resolve(__dirname, '../../content/courses');
  let added = 0;
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort() : []) {
    const content = courseContentSchema.parse(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
    if (await prisma.course.findUnique({ where: { slug: content.slug }, select: { id: true } })) continue;
    await saveCourseContent(content); added++;
  }
  // Skill assessments come from /content/assessment-data/*.json; existing slugs are skipped.
  const adir = path.resolve(__dirname, '../../content/assessment-data');
  let addedAssessments = 0;
  for (const f of fs.existsSync(adir) ? fs.readdirSync(adir).filter((x) => x.endsWith('.json')).sort() : []) {
    const content = assessmentContentSchema.parse(JSON.parse(fs.readFileSync(path.join(adir, f), 'utf8')));
    if (await prisma.assessment.findUnique({ where: { slug: content.slug }, select: { id: true } })) continue;
    await importAssessment(content); addedAssessments++;
  }
  const opp = await seedOpportunities(employer.id, student.id);
  console.log(`Seeded users (admin, demo student, demo employer), ${added} new course(s), ${addedAssessments} new skill assessment(s), ${opp.listings} demo listing(s)${opp.portfolio ? ' and the demo portfolio' : ''}.`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
