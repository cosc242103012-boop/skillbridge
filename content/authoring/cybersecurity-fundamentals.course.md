:::course
slug: cybersecurity-fundamentals
title: Cybersecurity Fundamentals
category: Security
summary: Learn how attacks work and how to protect people, accounts, networks and web applications.
difficulty: beginner
hours: 10
badge: New
cover: https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=900&q=70
roadmap: Four stages: security principles and threats, protecting accounts and devices, network and web application security, then incident response and a practical security review.
:::overview
Cybersecurity protects information and systems from misuse, theft and damage. This path teaches the core ideas (confidentiality, integrity and availability), the most common attacks and, above all, the practical defences that individuals and small teams can apply. All hands-on work is defensive and should be done only on systems you own or have permission to test.
:::objectives
- Explain confidentiality, integrity and availability
- Recognise phishing, malware and social engineering
- Create strong, unique passwords and use multi-factor authentication
- Explain encryption, hashing and HTTPS at a basic level
- Describe common web vulnerabilities such as injection and cross-site scripting
- Apply least privilege and keep software updated
- Follow a simple incident response process
- Carry out a basic security review of a small application
:::prereqs
- Basic computer and internet skills
- No programming required, though some lessons show short code examples

:::module Principles and Threats
summary: What we protect and what we protect it from.
:::lesson The CIA triad and risk | 10
Security protects three properties. **Confidentiality** means only authorised people can see data. **Integrity** means data is accurate and not changed without permission. **Availability** means systems work when people need them. **Risk** is the chance that a **threat** uses a **vulnerability** to harm an **asset**, multiplied by the impact. You cannot remove all risk, so you rank risks and spend effort where the harm would be greatest.
:::exercise
Choose a school's student records system. For each of confidentiality, integrity and availability, write one thing that could go wrong.
:::hint
Think of leaked grades, altered marks and a system outage on exam day.
:::lesson Phishing, malware and social engineering | 10
Most breaches start with people, not code. **Phishing** uses fake messages to trick someone into giving a password or opening a file. **Social engineering** manipulates trust and urgency, for example a caller pretending to be IT support. **Malware** is harmful software such as ransomware, which locks files for payment. Warning signs are urgency, unexpected attachments, mismatched sender addresses and links whose real destination differs from the text.
:::exercise
Write a checklist of five signs of a phishing email and what to do when you see one.
:::hint
Do not click; check the sender and link; report it; and use a different channel to confirm.
:::quiz
Q: What does integrity mean in security?
* Data stays accurate and is not altered without permission
- Data is hidden from everyone
- Systems are always fast
> Integrity protects accuracy and trustworthiness.

Q: Which is a common sign of phishing?
* Urgent pressure to click a link or give a password
- A message from a known colleague about a normal task
- A clear company address
> Urgency is a classic manipulation tactic.

Q: What is ransomware?
* Malware that locks files until payment is demanded
- A password manager
- A firewall
> Backups are the best defence.

:::module Protecting Accounts and Devices
summary: Everyday defences that stop most attacks.
:::lesson Passwords and multi-factor authentication | 12
Attackers reuse passwords leaked from one site on others, so every account needs a **unique** password. Length matters more than tricks: a long passphrase beats a short complex string. A **password manager** creates and stores unique passwords so you remember only one strong one. **Multi-factor authentication** (MFA) adds a second proof such as an app code or a security key, so a stolen password alone is not enough. Prefer app or hardware codes over SMS where possible.
:::exercise
List your five most important accounts and note which have MFA turned on. Turn it on for any that do not.
:::hint
Start with email, because it can reset all your other passwords.
:::lesson Updates, backups and least privilege | 12
Most attacks use known flaws that have already been fixed, so install **updates** promptly. Keep **backups** following the 3-2-1 idea: three copies, on two kinds of storage, one stored off-site, and test restoring them. Apply **least privilege**: give each user and program only the access it needs, and use a standard account for daily work instead of an administrator account. Remove access when people change roles or leave.
:::exercise
Describe a backup plan for a small shop, including what is copied, where copies are kept and how often you test a restore.
:::hint
A backup you have never restored is only a hope.
:::quiz
Q: Why use a unique password for every account?
* A leak at one site cannot unlock your other accounts
- It is easier to remember
- Sites require it
> Credential reuse is a main cause of account takeover.

Q: What does the 3-2-1 backup idea mean?
* Three copies, two storage types, one off-site
- One copy on three disks
- Three passwords, two users, one admin
> It protects against failure, theft and disasters.

Q: What is least privilege?
* Giving only the access needed for the task
- Giving everyone admin rights
- Removing all passwords
> Limited access limits damage when something goes wrong.

:::module Network and Web Application Security
summary: Protect data in transit and the code that handles it.
:::lesson Encryption, hashing and HTTPS | 12
**Encryption** scrambles data so only someone with the key can read it; **HTTPS** uses it to protect data between your browser and a website. **Hashing** turns data into a fixed-length fingerprint that cannot be reversed, which is how systems should store passwords. Use a slow, salted password hashing algorithm such as bcrypt or Argon2, never plain text or fast hashes alone. Never invent your own cryptography: use well-reviewed libraries.
:::code javascript | Hashing is one-way (idea only)
// Store only the hash, never the password.
const stored = await hashPassword(userPassword);   // e.g. Argon2 or bcrypt
const ok = await verifyPassword(stored, attemptedPassword);
:::exercise
Explain in your own words why a website should store a password hash and not the password, and what a salt adds.
:::hint
If the database leaks, hashes are far harder to use than plain passwords; a salt makes identical passwords hash differently.
:::lesson Common web vulnerabilities | 14
The **OWASP Top 10** lists the most serious web risks. **Injection** happens when untrusted input is run as a command, such as SQL; prevent it with parameterised queries. **Cross-site scripting (XSS)** lets an attacker run script in other users' browsers; prevent it by encoding output. **Broken access control** lets users reach data they should not; check permissions on the server for every request. Validate input, return safe error messages and keep dependencies updated.
:::code javascript | Parameterised query instead of string joining
// Unsafe: "SELECT * FROM users WHERE email = '" + email + "'"
const rows = await db.query("SELECT * FROM users WHERE email = $1", [email]);
:::exercise
Explain why checking permissions only in the browser is not enough to protect data.
:::hint
An attacker can send requests directly to the server and skip the browser entirely.
:::quiz
Q: How should passwords be stored?
* As salted hashes from a slow algorithm such as bcrypt or Argon2
- In plain text
- Encrypted with a shared key in the page
> Hashes limit damage after a database leak.

Q: What prevents SQL injection?
* Parameterised queries
- Longer table names
- Hiding the login page
> Parameters keep data separate from commands.

Q: Where must access control be enforced?
* On the server for every request
- Only by hiding buttons
- Only in CSS
> Client checks can be bypassed.

:::module Response and Practical Review
summary: Prepare for incidents and review a real system.
:::lesson Incident response basics | 10
When something goes wrong, a calm process limits harm. The usual stages are **prepare** (contacts, backups, logging), **detect and analyse** (what happened, what is affected), **contain** (isolate accounts or machines), **eradicate and recover** (remove the cause, restore from clean backups) and **review** (what to change). Write down a timeline as you go. Tell the right people early, and never delete evidence that investigators may need.
:::exercise
Write a one-page response plan for a lost laptop containing work files: who to tell, what to disable and what to check afterwards.
:::hint
Disable accounts and sessions, remotely lock or wipe if available, and check whether the disk was encrypted.
:::lesson Running a basic security review | 12
A **security review** checks a system against a list of known good practices. For a small web app, check: HTTPS everywhere, hashed passwords, MFA available, input validation, parameterised queries, server-side access checks, rate limiting on login, updated dependencies, safe error messages, backups and logging. Record each finding with its **severity**, evidence and a suggested fix. Test only systems you own or have written permission to examine.
:::exercise
Create a ten-line checklist for reviewing a small web app and mark each item as pass, fail or unknown for a project of your own.
:::hint
Use the practices named in the lesson and write one fix for each failure.
:::quiz
Q: What is a sensible first response step when an account is compromised?
* Contain it by resetting credentials and ending active sessions
- Ignore it
- Delete all logs
> Containment limits further harm and logs help the investigation.

Q: Why record a timeline during an incident?
* It supports analysis and later review
- It is required by browsers
- It speeds up the internet
> A record shows what happened and when.

Q: When may you test a system's security?
* Only when you own it or have written permission
- Any public website
- Any system you can reach
> Unauthorised testing is illegal and harmful.

:::project mini | Personal security checkup
Audit your own accounts and devices and fix what you find.
- A list of important accounts with MFA status
- A password manager set-up note
- A backup plan with a tested restore
:::project final | Security review report for a small app
Review a small web application that you built or have permission to test, using a checklist based on the OWASP Top 10, and write a report.
- A scope statement and permission note
- A checklist with pass, fail and unknown results
- Findings with severity, evidence and suggested fixes
- A prioritised action plan
:::resource docs | OWASP Top 10 | https://owasp.org/www-project-top-ten/
:::resource docs | OWASP Cheat Sheet Series | https://cheatsheetseries.owasp.org/
:::resource docs | CISA cybersecurity resources | https://www.cisa.gov/topics/cybersecurity-best-practices
:::exam
Q: Which three properties make up the CIA triad?
* Confidentiality, integrity and availability
- Cost, input and access
- Code, internet and apps
> They describe what security protects.

Q: What extra protection does MFA add?
* A second proof so a stolen password is not enough
- A faster login
- A longer password
> MFA blocks many account takeovers.

Q: Which defence best prevents SQL injection?
* Parameterised queries
- Client-side validation only
- Hiding error pages only
> Parameters stop input becoming commands.

Q: What does least privilege mean?
* Users and programs get only the access they need
- Everyone shares one account
- Admins never log in
> It limits the damage of mistakes and attacks.

Q: What is the purpose of testing a backup restore?
* To confirm the backup actually works when needed
- To use more storage
- To delete old data
> Untested backups often fail at the worst time.

