:::assessment
slug: cloud-and-devops-fundamentals
title: Cloud and DevOps Fundamentals
skill: Cloud & DevOps
description: Git workflow, containers, CI and CD, cloud models, secrets and monitoring, with two practical questions.
minutes: 15
pass: 60
course: cloud-and-devops
:::questions
T: Version control
Q: What is a Git branch?
* A separate line of work that can be merged later
- A copy on a USB drive
- A deleted commit
- A server
> Branches isolate changes until they are ready.

Q: What is a pull request for?
- Downloading a package
* Asking for review and merge of a branch
- Deleting code
- Starting a server
> Pull requests support review before changes reach main.

Q: Why make small, frequent commits?
* Changes are easier to review, understand and undo
- Git requires it
- It reduces file size
- It avoids passwords
> Small changes keep history clear.

T: Containers and automation
Q: What is a container image?
- A running process
* A read-only template used to start containers
- A cloud region
- A Git branch
> Containers are started from images.

Q: What does continuous integration do on every push?
* Builds and tests the change automatically
- Deploys to all users instantly
- Deletes old code
- Rewrites history
> Quick feedback catches problems early.

QM: Which of these are safe release techniques? (select all that apply)
* Canary releases
* Feature flags
* A tested rollback plan
- Releasing untested code on Friday evening
- Editing production by hand
> Gradual rollout and fast recovery reduce risk.

T: Cloud and operations
Q: Where should secrets such as API keys be kept?
- In the Git repository
- In the README
* In a secrets manager or protected variables
- In the Dockerfile
> Committed secrets are easily leaked.

Q: Which cloud model runs your code while the provider manages the servers?
- IaaS
* PaaS
- SaaS
- On-premises
> PaaS trades some control for less operational work.

T: Practical
QS: Which Git command creates a new branch and switches to it? Give the subcommand and option only (for example: switch -c). 
= switch -c
= checkout -b
> git switch -c name or git checkout -b name both create and switch.

QS: Which HTTP path is commonly used for a health check endpoint? (one word with a slash)
= /health
= /healthz
> Platforms poll a health endpoint to see whether a service is running.
