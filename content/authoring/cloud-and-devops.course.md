:::course
slug: cloud-and-devops
title: Cloud and DevOps
category: Infrastructure
summary: Ship software reliably with Git workflows, containers, automated pipelines and cloud basics.
difficulty: intermediate
hours: 12
badge: New
cover: https://images.unsplash.com/photo-1526379095098-d400fd0bf935?auto=format&fit=crop&w=900&q=70
roadmap: Four stages: the command line and version control, containers, automated testing and delivery pipelines, then cloud concepts, monitoring and a deployment project.
:::overview
DevOps joins development and operations so that software can be built, tested, released and monitored quickly and safely. This path covers the everyday toolkit: the command line, Git collaboration, Docker containers, continuous integration and delivery, cloud services and monitoring. Examples are vendor neutral where possible.
:::objectives
- Use the command line and Git branches with confidence
- Explain what a container is and write a simple Dockerfile
- Describe continuous integration and continuous delivery
- Write an automated pipeline that tests code on every change
- Explain cloud models: IaaS, PaaS and SaaS
- Manage configuration and secrets safely
- Monitor an application with logs and health checks
- Deploy a small web service end to end
:::prereqs
- Some programming experience in any language
- A computer where you can install developer tools

:::module Command Line and Version Control
summary: The foundation of every delivery workflow.
:::lesson Working on the command line | 10
The **command line** lets you control a computer with typed commands, which can be saved and repeated as scripts. Learn to move around (cd, ls or dir), create and view files, search text and read command output and error messages. Commands take **arguments** and **options**, and most tools offer a help option. Automation relies on this: anything you can type, a pipeline can run for you.
:::code text | Common commands
pwd                 # where am I?
ls -la              # list files (dir on Windows CMD)
mkdir project && cd project
echo "hello" > notes.txt
cat notes.txt       # show file (type notes.txt on Windows CMD)
:::exercise
Create a folder, add two text files, list them and delete one, writing down each command you used.
:::hint
Use mkdir, a redirect such as > to create files, a listing command and rm (del on Windows CMD).
:::lesson Git branches and pull requests | 12
**Git** records the history of your files. A **commit** is a saved snapshot with a message. A **branch** is a separate line of work, so features can be built without breaking the main code. A **pull request** asks teammates to review and merge a branch. Make small commits with clear messages, pull the latest main branch before you start, and resolve **merge conflicts** by choosing and testing the correct combined result.
:::code text | A feature branch workflow
git switch -c feature/login-page
git add .
git commit -m "Add login form validation"
git push -u origin feature/login-page
:::exercise
Create a repository, make a branch, commit a change and merge it back into main. Write the commands you used.
:::hint
Use git init, git switch -c, git add, git commit and then git merge from main.
:::quiz
Q: What is a branch in Git?
* A separate line of work that can be merged later
- A backup disk
- A deleted file
> Branches isolate changes until they are ready.

Q: Why write clear commit messages?
* They explain what changed and why
- They make files smaller
- They are required to compile
> Messages are the project's readable history.

Q: What is a pull request for?
* Asking for review and merge of a branch
- Downloading a library
- Deleting a repository
> It supports review before changes reach main.

:::module Containers
summary: Package software so it runs the same everywhere.
:::lesson What containers are | 10
A **container** packages an application with the libraries and settings it needs, so it runs the same on a laptop, a test server and in the cloud. Containers share the host operating system, which makes them lighter and faster to start than virtual machines. An **image** is the read-only template; a **container** is a running instance of it. Because images are built from a written recipe, environments become reproducible instead of "it works on my machine".
:::exercise
In your own words, explain the difference between an image and a container, and between a container and a virtual machine.
:::hint
An image is the template, a container is a running copy; a VM includes a whole guest operating system.
:::lesson Writing a Dockerfile | 14
A **Dockerfile** lists the steps to build an image: start from a base image, copy files, install dependencies and set the start command. Order steps so that rarely changing ones come first, which lets the build cache reuse them. Keep images small, do not put secrets in them and run as a non-root user when possible. Use a **.dockerignore** file so that local files such as node_modules or .env are not copied in.
:::code dockerfile | A small Node service
FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
USER node
EXPOSE 3000
CMD ["node", "server.js"]
:::exercise
Write a Dockerfile for a small app in a language you know and explain why dependency files are copied before the rest of the code.
:::hint
Copying dependency files first lets Docker reuse the cached install layer when only your code changes.
:::quiz
Q: What is a container image?
* A read-only template used to start containers
- A running process
- A cloud region
> Containers are started from images.

Q: Why use a .dockerignore file?
* To keep unneeded or secret files out of the image
- To speed up the internet
- To rename the image
> It protects secrets and keeps images small.

Q: How do containers differ from virtual machines?
* They share the host kernel, so they are lighter
- They need no software
- They cannot run apps
> Sharing the kernel makes containers start faster.

:::module Automation: CI and CD
summary: Test and release automatically on every change.
:::lesson Continuous integration | 12
**Continuous integration (CI)** automatically builds and tests the code every time someone pushes a change. Frequent small merges mean problems appear within minutes, while the change is still fresh in mind. A good pipeline installs dependencies, runs linting and tests, and fails clearly when something is wrong. Keep it fast, keep tests reliable (flaky tests teach people to ignore failures) and treat a broken main branch as the team's top priority.
:::code yaml | A GitHub Actions workflow
name: ci
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci
      - run: npm test
:::exercise
Explain what should happen automatically when a developer opens a pull request, and which checks must pass before merging.
:::hint
Build, run tests and lint, and require a passing result and a review.
:::lesson Continuous delivery and safe releases | 12
**Continuous delivery (CD)** keeps software always in a releasable state and automates the path to production. Safe release methods reduce risk: **staging** environments mirror production, **blue-green** releases switch traffic between two copies, **canary** releases send a small share of users to the new version first, and **feature flags** turn features on gradually. Always have a **rollback** plan, and keep database changes backwards compatible so a rollback is possible.
:::exercise
Describe how you would release a risky change using a canary release, and what result would make you roll back.
:::hint
Send a small percentage of traffic, watch error rate and latency, and roll back if either rises noticeably.
:::quiz
Q: What does CI do on each push?
* Builds and tests the change automatically
- Deploys to every user at once
- Deletes old branches
> Fast feedback catches problems early.

Q: What is a canary release?
* Sending a small share of users to the new version first
- Releasing only at night
- Releasing without tests
> It limits the damage of a bad release.

Q: Why have a rollback plan?
* To restore a working version quickly if a release fails
- To avoid testing
- To delete logs
> Fast recovery is part of safe delivery.

:::module Cloud, Monitoring and Deployment
summary: Run services on the cloud and watch them work.
:::lesson Cloud models and configuration | 12
Cloud providers rent computing on demand. **IaaS** gives you virtual machines and networks to manage, **PaaS** runs your code while the provider manages the servers, and **SaaS** is finished software you simply use. Choose by how much control and responsibility you want. Store **configuration** in environment variables, not in code, and keep **secrets** such as keys in a secrets manager or protected variables. Never commit secrets to Git; if one leaks, rotate it immediately.
:::code text | Configuration from the environment
DATABASE_URL=postgres://...    # supplied at deploy time, never committed
LOG_LEVEL=info
PORT=3000
:::exercise
List five settings of a web app and mark each as ordinary configuration or a secret.
:::hint
A port number is configuration; a database password or API key is a secret.
:::lesson Monitoring and logging | 12
You cannot fix what you cannot see. **Logs** record events, **metrics** are numbers over time (request rate, errors, response time) and **alerts** notify people when a metric crosses a limit. Add a **health check** endpoint that load balancers and platforms can poll. Log enough to diagnose problems but never log passwords or personal data. Define a service level objective, for example "99.5 percent of requests succeed", so alerts reflect what users actually experience.
:::code javascript | A simple health endpoint
app.get("/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});
:::exercise
Choose three metrics you would watch for a web app and say at what level each should raise an alert.
:::hint
Consider error rate, response time and server resource usage such as memory.
:::quiz
Q: Where should secrets be stored?
* In a secrets manager or protected variables, not in code
- In the Git repository
- In a public README
> Committed secrets are easily leaked.

Q: What is PaaS?
* A platform that runs your code while the provider manages servers
- Finished software for end users
- A type of laptop
> PaaS trades some control for less operational work.

Q: What does a health check endpoint allow?
* Platforms to test whether the service is running
- Faster typing
- Hiding errors
> Automated checks detect failed instances.

:::project mini | Container and pipeline
Containerise a small web service and add an automated test pipeline.
- A working Dockerfile and .dockerignore
- A CI workflow that installs and tests on every push
- A README that explains how to run it
:::project final | Deploy a monitored service
Deploy a small web service to a cloud platform of your choice with automated tests, configuration from the environment, a health check and basic monitoring.
- Source repository with a branch and pull request history
- Dockerfile and CI pipeline
- Configuration and secrets handled safely
- A health endpoint and a short monitoring plan
- A rollback note
:::resource docs | Docker get started | https://docs.docker.com/get-started/
:::resource docs | GitHub Actions documentation | https://docs.github.com/en/actions
:::resource docs | Kubernetes basics tutorial | https://kubernetes.io/docs/tutorials/kubernetes-basics/
:::exam
Q: What problem do containers mainly solve?
* Running the same packaged environment everywhere
- Making code shorter
- Replacing Git
> Containers make environments reproducible.

Q: What does continuous integration provide?
* Automatic build and test on every change
- Manual releases only
- Slower feedback
> Early feedback reduces integration problems.

Q: Where should an API key be kept?
* In protected configuration or a secrets manager
- In the source code
- In a screenshot
> Secrets must never be committed.

Q: What is the benefit of a staging environment?
* Testing a release in conditions like production
- Cheaper hosting
- Removing tests
> It catches environment problems before users see them.

Q: What is the purpose of a rollback plan?
* Quickly restoring a working version after a bad release
- Deleting the database
- Skipping reviews
> Recovery speed limits user impact.

