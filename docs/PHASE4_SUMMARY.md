# Phase 4 Summary: Learning Management System

## Built on existing work
This phase found an earlier partial Phase 4 in the project (schema additions, course schema, Markdown parser, progress rules, learning service and tests, all passing). It was kept and extended, not replaced.

## What was added
**Content (12 learning paths):** 12 courses, 52 stages, 104 lessons, 205 quiz questions, 24 projects (one mini and one final per course), 3+ resources each. Web Development has the 8 stages from the brief (Introduction, HTML, CSS, JavaScript, React, Backend, Database, Projects and Portfolio); the other 11 have 4 stages of 2 lessons. These are concise starter courses, not full textbooks; admins can extend them in the editor.

**Backend**
- `GET /api/courses` (search, category, level, sort), `GET /api/courses/:slug`, `POST /api/courses/:slug/enroll`
- `GET /api/courses/:slug/guide.pdf` and `/roadmap.pdf` (signed-in users; `?inline=1` to view and print)
- `GET /api/learn/:slug` (outline and progress), `GET /api/learn/lessons/:id`, `POST` and `DELETE /api/learn/lessons/:id/complete`
- `GET /api/learn/quizzes/:id` (no answers sent), `POST /api/learn/quizzes/:id/submit`, `POST` and `DELETE /api/learn/projects/:id/submit`
- Admin: `GET/POST /api/admin/courses`, `GET/PUT/DELETE /api/admin/courses/:id`, `PATCH /api/admin/courses/:id/status`
- Saving a course runs one transaction that matches rows by id, so edits keep student progress; deleting is refused once students are enrolled (archive instead).
- PDF engine on pdf-lib: cover, contents with page numbers, headings, wrapped text, code blocks, callouts, practice questions with answer key, projects, resources, completion checklist, headers, "Page n of N".

**Frontend:** API-driven catalogue and course page (enroll, progress, roadmap with stage status, downloads); learning player (outline sidebar and mobile drawer, lesson view with copyable code, exercises with hints, mark complete or undo, quiz with explanations and retry, projects submission, resume page); admin course list and full course editor. Same motion tokens as earlier phases; the page curtain does not replay between lessons.

## How completion works
A course is COMPLETED when every lesson is done, every stage quiz and the final exam are passed, and the final project is submitted. Undoing any of these reverts it to ACTIVE. Certificates (Phase 5) will use this status.

## Honest limits
See TESTING_REPORT.md. In short: pure logic, content and PDFs were executed here; the database layer, HTTP routes and all pages were not run.
