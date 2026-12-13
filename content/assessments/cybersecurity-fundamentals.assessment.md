:::assessment
slug: cybersecurity-fundamentals
title: Cybersecurity Fundamentals
skill: Cybersecurity
description: Security principles, phishing, passwords and MFA, encryption, web vulnerabilities and incident response, with two practical questions.
minutes: 15
pass: 60
course: cybersecurity-fundamentals
:::questions
T: Principles
Q: Which three properties make up the CIA triad?
* Confidentiality, integrity and availability
- Cost, internet and access
- Control, input and audit
- Code, infrastructure and apps
> They describe what security protects.

Q: What is a vulnerability?
- A person who attacks
* A weakness that a threat could use
- A backup
- A password manager
> Threats exploit vulnerabilities to harm assets.

Q: What is a common sign of a phishing message?
* Urgent pressure to click or share a password
- A message that matches a normal, expected task
- A clearly correct sender and link
- A short subject line
> Urgency is a classic manipulation tactic.

T: Accounts and data
Q: Why use a unique password for each account?
* A leak at one site cannot unlock the others
- It is easier to type
- Sites forbid sharing
- It makes logins faster
> Credential reuse is a main cause of account takeover.

QM: Which of these improve account security? (select all that apply)
* A password manager
* Multi-factor authentication
* Unique passphrases
- Sharing one password with the team
- Turning off updates
> Sharing passwords and skipping updates increase risk.

Q: How should a website store passwords?
- In plain text
- Encrypted with a key kept in the page
* As salted hashes using a slow algorithm such as bcrypt or Argon2
- In a cookie
> Slow salted hashes limit damage after a leak.

T: Web and response
Q: Which defence prevents SQL injection?
- Hiding the login page
* Parameterised queries
- Longer table names
- Using HTTP
> Parameters keep data separate from commands.

Q: Where must access control be enforced?
- Only in the browser
- Only in CSS
* On the server for every request
- Only on the login page
> Client-side checks can be bypassed.

T: Practical
QS: In the 3-2-1 backup rule, how many copies of the data should you keep in total? (a number)
= 3
> Three copies, on two kinds of storage, with one off-site.

QS: What does the M in MFA stand for? (one word)
= Multi
= Multiple
= Multi-factor
> MFA means multi-factor authentication.
