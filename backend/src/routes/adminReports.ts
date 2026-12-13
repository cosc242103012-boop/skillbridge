import { Router } from 'express';
import { auth, reportsRepo } from '../container';
import { wrap } from '../lib/http';
import { toCsv } from '../lib/csv';
import { REPORT_IDS, buildReport } from '../services/reportService';

export const adminReportsRouter = Router();
adminReportsRouter.use(auth.requireAuth, auth.requireRole('ADMIN'));

adminReportsRouter.get('/', (_req, res) => { res.json({ reports: REPORT_IDS }); });
adminReportsRouter.get('/:id', wrap(async (req, res) => { res.json(await buildReport(reportsRepo, String(req.params.id))); }));
adminReportsRouter.get('/:id/csv', wrap(async (req, res) => {
  const r = await buildReport(reportsRepo, String(req.params.id));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="skillbridge-${r.id}-${r.generatedAt.slice(0, 10)}.csv"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(toCsv(r.columns, r.rows));
}));
