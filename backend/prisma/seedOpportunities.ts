// Demo jobs, internships and a demo portfolio. Runs through the same services the API uses, and is safe to run repeatedly.
import fs from 'node:fs';
import path from 'node:path';
import { opportunityCreateSchema } from '../src/lib/opportunitySchema';
import { projectCreateSchema } from '../src/lib/portfolioSchema';
import { createListing, employerListings } from '../src/services/opportunityService';
import { addProject, getMyPortfolio, saveSkills, updatePortfolio } from '../src/services/portfolioService';
import { prismaOpportunityRepo } from '../src/repos/prismaOpportunityRepo';
import { prismaPortfolioRepo } from '../src/repos/prismaPortfolioRepo';

export async function seedOpportunities(employerUserId: string, studentUserId: string) {
  const file = path.resolve(__dirname, '../../content/opportunities/demo.json');
  if (!fs.existsSync(file)) return { listings: 0, portfolio: false };
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  let listings = 0;
  if ((await employerListings(prismaOpportunityRepo, employerUserId)).listings.length === 0) { // only seed an employer that has no listings yet
    for (const l of data.listings) {
      const { deadlineInDays, ...rest } = l;
      const deadline = new Date(Date.now() + deadlineInDays * 86_400_000).toISOString().slice(0, 10);
      await createListing(prismaOpportunityRepo, employerUserId, opportunityCreateSchema.parse({ ...rest, deadline, status: 'OPEN' })); listings++;
    }
  }
  let portfolio = false;
  const mine = await getMyPortfolio(prismaPortfolioRepo, studentUserId);
  if (mine.projects.length === 0 && mine.portfolio.about === null) { // never overwrite a portfolio the student already edited
    const d = data.demoPortfolio;
    await updatePortfolio(prismaPortfolioRepo, studentUserId, { title: d.title, about: d.about, isPublic: true });
    await saveSkills(prismaPortfolioRepo, studentUserId, d.skills);
    for (const p of d.projects) await addProject(prismaPortfolioRepo, studentUserId, projectCreateSchema.parse(p));
    portfolio = true;
  }
  return { listings, portfolio };
}
