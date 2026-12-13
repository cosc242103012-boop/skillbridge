# Phase 5 Summary: Skill Assessments, Progress Tracking and Certificates

## Built on existing work
No earlier Phase 5 work existed. This phase extends the Phase 4 learning service; all 87 earlier backend tests still pass.

## Skill assessments
- 8 assessments, 80 questions: HTML & CSS, JavaScript, Python, SQL & Databases, Backend & APIs, Java, UI/UX Design, Digital Marketing.
- Question kinds: single choice; select all that apply (partial credit, wrong picks cancel right ones); practical typed answers (marked ignoring case and spaces).
- Result: score, pass or fail, per-topic breakdown, weak topics, a 5-level skill evaluation (Novice 0-39, Beginner 40-54, Intermediate 55-69, Advanced 70-84, Expert 85+) saved from the student's best score, review of every answer with explanations, and a recommended course when the level is below Advanced.
- History covers skill assessments, stage quizzes and final exams, with filters.

## Progress and completion
Lesson, stage and course progress, requirement tracking and resume come from the Phase 4 rules and now also drive the dashboard ("still to do" text, stage chips). A course is COMPLETED when every lesson is done, every stage quiz and the final exam are passed, and the final project is submitted.

## Certificates
- **Issuing:** automatic the first time a course reaches COMPLETED; students can also claim. Eligibility is recomputed from stored progress on every attempt, so a student cannot obtain one by calling the API early. One certificate per student and course.
- **ID:** `SB-2026-7K3M-9QX4-R` (year, 8 random characters, check character). The check character catches every single mistyped character before any lookup.
- **PDF:** landscape A4, dark SkillBridge theme or print-friendly light theme, student name (auto-fitting), course, completion date, hours, final assessment score, seal, ID and verification address. Owner or admin only.
- **Verification (public):** `/verify` and `/verify/:id` show valid, revoked, not found or bad format, and only what is printed on the certificate. Rate limited.
- **Admin:** search, filter, revoke with a reason, reinstate. Students are notified. Revoked certificates are never re-issued automatically.

## Integrity measures
Answers are hidden after a failed final exam and a 5-minute cooldown applies, so the exam cannot be brute-forced; skill assessments cannot be submitted through the course quiz path.

## API added
`GET /api/assessments`, `GET /api/assessments/history`, `GET /api/assessments/:slug`, `POST /api/assessments/:slug/submit`; `GET /api/certificates/mine`, `POST /api/certificates/claim/:slug`, `GET /api/certificates/verify/:no` (public), `GET /api/certificates/:no/pdf` (`?theme=light`, `?inline=1`); `GET /api/admin/certificates`, `POST /api/admin/certificates/:id/revoke` and `/reinstate`.

## Honest limits
See TESTING_REPORT.md. In short: grading, certificate rules, IDs and PDFs were executed here; the database layer, HTTP routes and all pages were not run.
