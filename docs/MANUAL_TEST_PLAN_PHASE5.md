# Manual test plan: Phase 5

Run these on your machine after `npm install`, the migration, and `npm run db:seed`. Each step says what you should see. Tell me anything that differs.

## A. Skill assessments (log in as student@skillbridge.local)
1. Open `/assessments`. You should see 8 cards and an empty history.
2. Start "JavaScript Fundamentals" and submit with nothing answered: a confirmation appears; confirm. Score 0%, "Not passed yet", level Novice, a recommended course button.
3. Retake and answer everything correctly (the review page of the first attempt shows the answers). Score 100%, Expert, "New best". Your skill level and history update; a notification "You passed ..." appears once.
4. Retake and answer badly: your level stays Expert (best score is kept).
5. Type the practical answer `[1,10,3]` (no spaces) for the sort question: it should be accepted.

## B. Course completion and certificate (use a fresh student account)
1. Enroll in any course. Mark all lessons complete: no certificate yet; the dashboard shows what is still to do.
2. Pass every stage quiz, then the final exam. Still no certificate (final project missing).
3. Fail the final exam once on purpose in another account: no answers are shown, and an immediate retry says to wait.
4. Submit the final project. Within a moment the course shows complete, a notification arrives, and `/certificates` shows the certificate.
5. Download the PDF and the print version; open the verification link in a private window (not logged in): it shows "Valid certificate".
6. Try `POST /api/certificates/claim/<slug>` for a course you have not finished (use the browser's network tab or curl with your cookie): you get a 403 listing what is missing.

## C. Verification and admin
1. At `/verify`, paste the ID in lower case without hyphens: it still works. Change one character: "not a valid certificate ID".
2. Log in as the admin (`/login/admin`), open Certificates, search by the student's name, revoke with a reason. The public page now says revoked; the student can no longer download it; the student received a notification.
3. Reinstate: valid again.

## D. Layout
Check `/assessments`, an assessment in progress, the results page, `/certificates`, `/verify/<id>` and the admin certificates table at phone width (375px), tablet and desktop. Check with "reduce motion" enabled in your system settings.
