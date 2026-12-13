# Phase 6 Summary: Portfolios, Project Showcase, Jobs and Internships

## Starting point (what was and was not recoverable)
The latest supplied ZIP was Phase 5. It contained **no Phase 6 code**: only the Phase 1 draft tables (`Opportunity`, `Application`, `SavedOpportunity`, `Portfolio`, `PortfolioProject`) and the Phase 2 static sample pages. Anything the earlier chat produced for Phase 6 was not in the files supplied, so Phase 6 was built from its first task on top of Phase 5. All 141 earlier backend tests and 8 frontend tests were re-run first and still pass.

## What was built
**Jobs and internships (public + student)**
- `/jobs` and `/internships` read live data: server-side search (title, description, category, company, skill), category, work mode, location and skill filters, sort (newest, closing soonest, best skill match for students), pagination, filters kept in the URL.
- Listing detail pages (`/jobs/:id`, `/internships/:id`) with requirements, skills (the student's matching skills highlighted), company info, verified/unverified label.
- Apply with an optional note and an optional "let this employer open my private portfolio" choice. One application per listing (database unique index plus a service check); withdraw and re-apply; closed, draft and past-deadline listings refuse applications.
- Save/unsave listings; `/student/applications` shows a status tracker and the saved list.
- Skill match: share of the listing's required skills that the student lists (levels are self-rated and are not compared).

**Employer workflows**
- `/employer/listings`: create (publish or draft), edit, publish, close, reopen, delete (only without applications), 25 open listings per employer.
- `/employer/listings/:id/applicants`: filter by status, search, skill match, contact details, note from the applicant, link to the portfolio when permitted, move candidates through the hiring flow with a private note. Students are notified of every change.
- Another employer's listings and applications answer 404, so ids cannot be probed.

**Portfolio builder and showcase (student + public)**
- `/student/portfolio`: title, about, address (`/portfolio/<slug>`), publish switch (private by default), show/hide skills and certificates, projects (add, edit, delete, reorder, feature up to 3, up to 12), import a finished course project, skills editor, and a strength checklist.
- `/portfolio/:slug`: public page with profile, skills (assessment-confirmed ones marked), projects and verifiable certificates. Email is never shown. Private, suspended and missing portfolios all return the same 404.
- `/projects`: gallery of published projects with search, technology filter and pagination. The home page "Selected student work" now shows the same real projects (or an invitation if there are none).

**Dashboards:** the student dashboard shows live portfolio strength and recent applications; the employer dashboard links to live listings management. Candidate search and the AI assistant remain clearly labelled later-phase cards.

## Security and privacy decisions
- **Fixed an existing weakness:** the Phase 3 `optUrl` validator accepted `javascript:` and `data:` links. Because profile links are now shown on public pages, only http(s) links are accepted (new `lib/urls.ts`, regression-tested), and the frontend also refuses to render any other scheme as a link.
- Private portfolios: owner, admin, or an employer the student applied to **and** chose to share with (revoked if the application is withdrawn).
- The employer's note on an applicant is internal and never sent to the student.
- Employers see an applicant's email only for applicants who applied to them.
- Public responses are sent with `Cache-Control: private, no-store` because they vary per viewer.

## Database changes (new migration needed)
`Application.sharePortfolio`, `Application.statusUpdatedAt`; `Portfolio.showSkills`, `showCertificates` (and `isPublic` now defaults to **false**); `PortfolioProject.role`, `sortOrder`, `hiddenByAdmin`, `sourceSubmissionId`, `updatedAt`; indexes on `Opportunity(employerId)` and `(status, createdAt)`. See DATABASE_SETUP.md.

## API added
Public: `GET /api/opportunities`, `GET /api/opportunities/:id`, `GET /api/portfolio/public/:slug`, `GET /api/showcase`.
Student: `POST /api/opportunities/:id/apply`, `POST|DELETE /api/opportunities/:id/save`, `GET /api/me/applications`, `POST /api/me/applications/:id/withdraw`, `GET /api/me/saved`, `GET|PATCH /api/portfolio/me`, `POST /api/portfolio/me/projects`, `PATCH|DELETE /api/portfolio/me/projects/:id`, `POST /api/portfolio/me/projects/reorder`, `GET /api/portfolio/me/importable`, `POST /api/portfolio/me/import/:submissionId`, `GET|PUT /api/portfolio/me/skills`.
Employer: `GET|POST /api/employer/listings`, `GET|PATCH|DELETE /api/employer/listings/:id`, `POST /api/employer/listings/:id/status`, `GET /api/employer/listings/:id/applicants`, `PATCH /api/employer/applications/:id`.

## Demo data
`npm run db:seed` adds 8 demo listings (5 jobs, 3 internships) for the seeded "Demo Company" and a published demo portfolio for the demo student. They are sample data and are only added when the employer has no listings and the student's portfolio is untouched.

## Not in this phase (still in scope for later phases)
Employer candidate search (16), admin job/internship moderation and employer verification (23, 24 admin side), fuller reports (26), AI assistant and recommendations (18, 19). See PROJECT_STATUS.md.
