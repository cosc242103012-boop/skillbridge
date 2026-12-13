# Manual test plan, Phase 9 (run on your machine)

Prerequisite: `npm run db:setup` done, backend and frontend running, signed in as admin at http://localhost:5173/admin/login.

## Database and scripts
- [ ] `npm run db:verify` prints "OK: the migrations match schema.prisma exactly."
- [ ] `npm run check:all` passes (type check, tests, wiring check, build). Send me any errors.

## Admin: users
- [ ] Admin, Users, **Add user**: create a student. A one-time link appears once. Open it in a private window, choose a password, then log in.
- [ ] Reuse the same link: it must say it is invalid or expired.
- [ ] Create an employer without a company name: an error appears. With a company: success.
- [ ] **Reset link** on a student: a link appears; use it; the old password stops working and the student's open sessions end.
- [ ] **Change role**: student to administrator works; the user is signed out. Administrator back to student works.
- [ ] Try to change your own role: there are no controls on your own row.
- [ ] Suspend an account: that user cannot log in.

## Admin: settings and roles
- [ ] Turn **Student registration** off and Save. `/register` shows the paused notice and a real sign-up attempt is refused. Turn it back on.
- [ ] Type an **announcement**, Save, reload the public site: a banner appears above the navbar and can be dismissed.
- [ ] The audit table lists your changes.

## Contact form
- [ ] `/contact`: empty submit shows four errors; a valid message shows "Message sent".
- [ ] Admin: the bell shows a notification; **Contact messages** lists it; Mark read, Mark handled, Reopen work.
- [ ] Switch **Contact form** off in Settings: the page says it is switched off and the API refuses messages.
- [ ] Send 9 messages quickly from one browser: the 9th is refused (rate limit).

## Reports
- [ ] Admin, **Reports & analytics**: each of the 5 tabs loads; **Download CSV** opens in Excel with correct Urdu/Arabic names and no formula execution.
- [ ] Numbers match what you see in the dashboard (enrolments, certificates, applications).

## Password reset by email (only if you set `MAIL_DRIVER`)
- [ ] `/forgot-password` sends an email (or logs it with `MAIL_DRIVER=console`); the link works for one hour.
- [ ] Without email configured, the page tells the visitor to contact an administrator.

## Home page and navbar
- [ ] Home page numbers equal the database (registered learners, learning paths, assessments, open opportunities); no "500K" or star ratings anywhere.
- [ ] Hover or press the chevron next to Courses, Jobs, Internships and Projects; Escape closes; Tab reaches every item.
- [ ] Signed in: the bell shows the unread count; clicking a notification opens its page; the avatar menu has Dashboard and Log out.
- [ ] Hero: scrolling is shorter than before; "Skip intro" jumps to the numbers; with "reduce motion" enabled in your OS the static hero shows.
- [ ] Resize to 360, 768, 1024, 1100 and 1280 px: no sideways scrolling, nothing overlaps.

## Learning content and certificates
- [ ] Open any lesson: it has "In depth", "Common mistakes" and "Check yourself" sections.
- [ ] In the admin lesson editor, set a lesson's video URL to a YouTube link: the player appears on the learner page. A non-allowed link is refused when saving.
- [ ] Register a student named `راجے احمد خان`, finish a course (or use the demo data), download the certificate: the name prints joined and right-to-left.
