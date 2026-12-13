:::assessment
slug: data-analytics-fundamentals
title: Data Analytics Fundamentals
skill: Data Analytics
description: Questions and metrics, cleaning, summary statistics, SQL, charts and honest reporting, with two practical calculations.
minutes: 15
pass: 60
course: data-analytics
:::questions
T: Concepts
Q: What should an analysis start with?
* A decision or question the answer will inform
- Choosing a chart colour
- Collecting as much data as possible
- Writing the final report
> The question decides which data and metric are needed.

Q: What is one row in a table usually?
- One column of values
* One record such as an order
- One chart
- One database
> Rows are records; columns are attributes.

Q: Which statistic is least affected by an extreme outlier?
- Mean
* Median
- Sum
- Maximum
> The median depends on the middle position.

T: Cleaning and summarising
Q: Why keep the original raw data file unchanged?
* So cleaning can be repeated and checked
- To save space
- Because cleaning is forbidden
- To make the file larger
> Raw data is the evidence your work starts from.

Q: A column of dates has mixed formats. What is the best step?
- Delete the column
* Convert all values to one consistent date format and check failures
- Ignore it
- Convert to text
> Consistent types make sorting and calculation reliable.

QM: Which of these are common data cleaning tasks? (select all that apply)
* Removing duplicate records
* Handling missing values
* Fixing inconsistent spelling
- Making the chart 3D
- Changing the company logo
> Cleaning fixes errors in the data itself.

T: Querying and charts
Q: Which SQL clause filters groups after aggregation?
- WHERE
* HAVING
- LIMIT
- FROM
> HAVING filters groups; WHERE filters rows.

Q: Which chart is best for change over time?
- Pie chart
* Line chart
- Scatter plot of unrelated values
- Table of colours
> A line chart shows a trend along time.

T: Practical
QS: What is the median of these values: 3, 9, 4, 7, 5? (a number)
= 5
> Sorted: 3, 4, 5, 7, 9. The middle value is 5.

QS: 30 of 600 visitors signed up. What is the conversion rate as a percentage? (a number)
= 5
= 5%
> 30 divided by 600 is 0.05, or 5 percent.
