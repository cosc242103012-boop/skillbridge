:::course
slug: ui-ux-design
title: UI/UX Design
category: Design
summary: Create stunning, usable experiences with a research-led design process.
difficulty: beginner
hours: 10
badge: New
cover: https://images.unsplash.com/photo-1581291518857-4e27b48ff24e?auto=format&fit=crop&w=900&q=70
roadmap: Four stages: design foundations and research, wireframes and flows, visual design and accessibility, then prototyping, testing and your portfolio case study.
:::overview
UX (user experience) is how a product works and feels for the people using it; UI (user interface) is how it looks and responds. Good design starts with understanding people, not with colors.

This path follows the real design process: research, structure, visual design, prototype and test. You can use any design tool, including free ones.
:::objectives
- Describe the design process and the difference between UX and UI
- Plan and run simple user research
- Create user flows and wireframes
- Apply layout, typography, color and contrast
- Design accessible interfaces
- Prototype, test with users and present a case study
:::prereqs
- No design or coding experience required
- A free design tool such as Figma, or paper and pens

:::module Foundations and Research
summary: Understand the design process and the people you design for.
:::lesson The design process and UX principles | 10
Designers work in a loop: **understand** the people and problem, **define** what to solve, **ideate** many options, **prototype** one, and **test** it, then repeat. Good interfaces follow principles such as clarity, consistency, feedback (the system always shows what is happening) and error prevention. **Usability** means people can reach their goals quickly and without frustration.

> **Tip:** Design for a specific person with a specific goal. "Everyone" is not a user.
:::exercise
Pick an app you use daily. Write down one task you do in it, how many steps it takes and one moment where you felt confused.
:::hint
Think about missing feedback, unclear labels or hidden actions.
:::lesson User research and personas | 12
Research reduces guessing. Methods include **interviews** (ask open questions like "Tell me about the last time you..."), **surveys** and **observation**. Five interviews often reveal the biggest problems. Summarise findings as a **persona**: a short profile with goals, frustrations and context, based on real data. Write a **problem statement**: "Busy students need a way to find study time because their schedules change daily."
:::code text | Persona template
Name: Sara, 21, university student
Goal: Find a regular 30-minute study slot each day
Frustrations: Timetable changes weekly; reminders are too generic
Context: Uses her phone on the bus and a laptop at home
Quote: "I always plan to study, then the day gets away from me."
Problem statement: Busy students need a flexible way to find study time because their schedules change daily.
:::exercise
Interview two people about how they plan their study week. Write three insights and one problem statement.
:::hint
Ask open questions and listen more than you talk. Do not suggest solutions during the interview.
:::quiz
Q: Which is an open interview question?
- Do you like this app?
* Tell me about the last time you used this app.
- Is the button blue?
> Open questions invite stories and reveal real behaviour.

Q: What is a persona?
* A research-based profile of a typical user with goals and frustrations
- A made-up celebrity
- A color palette
> Personas keep the team focused on real needs.

Q: What does the principle of feedback mean?
* The system shows users what is happening after their actions
- Users must email the team
- Screens must be colorful
> Visible feedback builds confidence.

:::module Wireframes and Flows
summary: Structure the experience before styling it.
:::lesson User flows and information architecture | 12
A **user flow** maps the steps a person takes to finish a task, from entry to goal, including decisions and errors. **Information architecture** (IA) organises content so people can find it: group related items, use clear labels in the words users use, and keep navigation shallow. A card-sorting exercise, where users group items on cards, shows how people expect things to be organised.
:::exercise
Draw the user flow for "sign up and enroll in a course" including what happens if the email is already used.
:::hint
Use boxes for screens and diamonds for decisions, with an arrow for each possible outcome.
:::lesson Sketching and wireframing | 12
A **wireframe** is a simple black-and-white layout that shows structure and priority without color or images. Start with quick paper sketches, test layout ideas cheaply, then refine in a tool. Use a **grid** (for example 12 columns on desktop, 4 on mobile) and place the most important content and action first. Design mobile first.
:::exercise
Sketch three different layouts for a course page, choose one, and make a clean wireframe of it for mobile and desktop.
:::hint
Show the course title, a primary Enroll button, a short description and the lessons list. Keep the main button prominent.
:::quiz
Q: What does a user flow show?
* The steps a person takes to complete a task
- The brand colors
- The database
> Flows reveal friction and missing screens.

Q: Why design wireframes without color?
* To focus on structure and priority first
- Color is forbidden
- Tools cannot do color
> Structure decisions come before styling.

Q: What is information architecture?
* Organising and labelling content so people can find it
- A type of coding
- A painting style
> Good IA makes navigation obvious.

:::module Visual Design and Accessibility
summary: Typography, color, spacing, contrast and inclusive design.
:::lesson Typography, color and spacing | 12
Use at most two typefaces. Create a **type scale** (for example 14, 16, 20, 28, 40 px) so sizes feel related, and keep body text at 16 px or larger with a line height of about 1.5. Choose a limited color palette: one primary action color, neutrals for text and backgrounds, and colors for success, warning and error. Use consistent **spacing** based on a unit such as 8 px, and use size, weight and whitespace to show hierarchy.
:::code text | Design tokens example
Type scale (px): 14, 16, 20, 28, 40
Spacing unit: 8 px -> 8, 16, 24, 32, 48
Primary action color: #3478F6 (white text, contrast 4.1 to 1 on large text only)
Text: #1B2236 on #FFFFFF (contrast 15 to 1)
Error: #B42318 with an icon and the words "Invalid email"
:::exercise
Design a card for a course using a type scale, an 8 px spacing system and one primary color. Check that the title is clearly the most important element.
:::lesson Accessible and inclusive design | 12
Accessibility makes products usable by people with different abilities and situations. Rules of thumb: text contrast of at least 4.5 to 1, never use color alone to show meaning (add an icon or text), make touch targets at least 44 by 44 px, provide text alternatives for images, and make everything reachable by keyboard. Test with real people and with tools that check contrast.
:::exercise
Check the contrast of your card's text with a contrast checker and fix any text that is below 4.5 to 1.
:::quiz
Q: What is a good minimum body text size on screens?
* 16 px
- 8 px
- 40 px
> 16 px is comfortable to read.

Q: Why should color not be the only way to show an error?
* Some users cannot distinguish certain colors
- Color is expensive
- It looks bad
> Add icons or text so everyone understands.

Q: What is a recommended minimum touch target size?
* About 44 by 44 px
- 10 by 10 px
- 100 by 20 px
> Large targets prevent mistakes.

:::module Prototyping, Testing and Portfolio
summary: Make it clickable, test it with people and present your work.
:::lesson Prototyping and usability testing | 14
A **prototype** is a clickable model of your design. Link your screens in your design tool and test them before any code is written. In a **usability test**, give a person a realistic task ("Find and enroll in a Python course") and watch silently while they think aloud. Note where they hesitate or fail. Testing with five people usually finds most major issues. Then fix the biggest problems and test again.
:::code text | Usability test script
Task: You want to start a Python course. Find it and enroll.
Ask the person to think aloud as they go.
Observe: Where did they hesitate? Did they succeed? How long did it take?
After: What was the most confusing part? What would you change?
Record: success (yes/no), time, number of errors, one quote.
:::exercise
Create a clickable prototype of three screens and test it with three people, writing down every point where they hesitated.
:::hint
Do not help them. If they cannot continue, that is a result, and it tells you what to improve.
:::lesson Presenting a case study | 14
A strong case study tells a story: the **problem**, who the users are, what you learned, the options you considered, the final design and what changed because of testing. Show your process with sketches and screens, explain your decisions, and be honest about what you would improve. Keep it short and visual.
:::exercise
Write the outline of a case study for your project using the headings Problem, Research, Ideas, Design, Testing, Result.
:::quiz
Q: In a usability test, what should the moderator do while the user attempts a task?
* Stay quiet and observe
- Explain each step
- Click for them
> Silent observation shows real problems.

Q: How many users often reveal most major usability issues in one round?
* About five
- One thousand
- Zero
> Small rounds repeated often work well.

Q: What makes a case study convincing?
* A clear story of the problem, process and results
- Only final screenshots
- A list of tool names
> Employers want to see your thinking.

:::project mini | Redesign one screen
Choose one screen of an existing app that frustrates you. Document the problems, sketch three alternatives and produce a polished redesign of the best one.
- A list of at least three usability problems with evidence
- Three sketches and a final high-fidelity screen
- A short explanation of your decisions
:::project final | Complete UX case study
Choose a real problem for a specific group of users and design a small mobile app solution through the full process, from research to a tested prototype.
- Research summary with two interviews and a persona
- User flow and wireframes
- Visual design that passes a contrast check
- A clickable prototype tested with three people
- A written case study
:::resource article | Laws of UX | https://lawsofux.com/
:::resource article | Nielsen Norman Group articles | https://www.nngroup.com/articles/
:::resource docs | WCAG 2.2 quick reference | https://www.w3.org/WAI/WCAG22/quickref/
:::exam
Q: What does UX stand for?
* User experience
- Ultimate extra
- Unified exchange
> UX is how a product feels to use.

Q: Which research method asks people open questions one-to-one?
* Interviews
- Pixel peeping
- Compiling
> Interviews reveal motives and context.

Q: Why test a prototype before building?
* It finds problems when they are cheap to fix
- It is required by law
- It makes designs prettier
> Early testing saves time.

Q: What contrast ratio is recommended for normal text?
* At least 4.5 to 1
- 1 to 1
- 2 to 1
> That is the WCAG AA guideline.

