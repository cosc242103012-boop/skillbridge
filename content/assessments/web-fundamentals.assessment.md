:::assessment
slug: web-fundamentals
title: HTML and CSS Fundamentals
skill: HTML & CSS
description: Check your understanding of semantic HTML, forms, the CSS box model, Flexbox and responsive design.
minutes: 12
pass: 60
course: web-development
:::questions
T: HTML
Q: Which element is best for the main navigation links of a page?
- <div>
* <nav>
- <section>
- <span>
> nav is a semantic element that tells browsers and screen readers this is navigation.

Q: Which attribute gives screen readers a description of an image?
- title
* alt
- src
- name
> Alt text is read aloud and shown if the image fails to load.

Q: Which element should normally appear only once per page as the main heading?
* <h1>
- <h2>
- <header>
- <title>
> One h1 describes the page; sub-sections use h2 and below.

QM: Which of these are semantic HTML elements? (select all that apply)
* <article>
* <footer>
- <div>
* <main>
- <span>
> article, footer and main describe their purpose; div and span do not.

T: CSS
Q: In the CSS box model, what is the order from the inside to the outside?
- margin, border, padding, content
* content, padding, border, margin
- content, border, padding, margin
- padding, content, margin, border
> Content is surrounded by padding, then the border, then the margin.

Q: Which declaration makes an element's width include its padding and border?
- display: block
* box-sizing: border-box
- overflow: hidden
- position: relative
> border-box makes sizes easier to predict.

Q: Which CSS feature is designed for laying out items in a single row or column?
- float
* Flexbox
- position: absolute
- table-layout
> Flexbox is a one-dimensional layout system.

Q: What does a media query do?
* Applies styles only when conditions such as screen width are met
- Plays audio and video
- Loads images faster
- Checks for JavaScript errors
> Media queries make responsive layouts possible.

T: Practical
QS: Write the CSS declaration (property and value) that centres the text inside an element.
= text-align: center
= text-align: center;
> text-align: center centres inline content horizontally.

QS: Which HTML attribute stops a form from being submitted when a field is empty? (one word)
= required
> The required attribute triggers the browser's built-in validation.
