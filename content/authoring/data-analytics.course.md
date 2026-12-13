:::course
slug: data-analytics
title: Data Analytics
category: Data
summary: Turn raw data into clear answers with spreadsheets, SQL, Python and charts.
difficulty: beginner
hours: 10
badge: New
cover: https://images.unsplash.com/photo-1544383835-bda2bc66a55d?auto=format&fit=crop&w=900&q=70
roadmap: Four stages: asking questions and understanding data, cleaning and exploring it, querying with SQL and analysing with Python, then visualising results and presenting a data story.
:::overview
Data analytics is the practice of collecting, cleaning and examining data so that people can make better decisions. This path teaches the full workflow: start with a question, check and clean the data, explore it with SQL and Python, and communicate what you found with honest charts.
:::objectives
- Turn a vague request into a measurable question
- Recognise data types, tables, rows and columns
- Clean data: missing values, duplicates and inconsistent formats
- Summarise data with averages, medians and groups
- Query a table with SQL SELECT, WHERE, GROUP BY and JOIN
- Use Python and pandas for basic analysis
- Choose the right chart and avoid misleading visuals
- Present findings as a short data story
:::prereqs
- Basic computer skills
- Comfort with simple arithmetic and percentages

:::module Questions and Data Basics
summary: Start from the decision, then understand what data you have.
:::lesson From question to metric | 10
Analysis begins with a **decision**, not with a spreadsheet. Ask who will use the answer and what they will do differently. Then turn the vague question ("are sales doing well?") into a **metric** with a definition, a time period and a comparison, such as "monthly revenue this quarter compared with the same quarter last year". A clear metric tells you which data you need and when you are finished.
:::exercise
Pick a small business such as a cafe. Write one business question, the metric that answers it, the time period and what you will compare it with.
:::hint
Use this pattern: "How did [metric] change over [period] compared with [baseline]?"
:::lesson Tables, rows, columns and data types | 10
Most data lives in **tables**. Each **row** is one record (an order, a student, a visit) and each **column** is one attribute with a **data type**: number, text, date or true/false. Knowing the type matters, because you can add numbers but not text, and dates need a consistent format. A column that identifies each row, such as an order id, is called a **key**.
:::code text | A small orders table
order_id | customer | order_date | amount | paid
1001     | Ayesha   | 2026-03-02 | 45.00  | true
1002     | Bilal    | 2026-03-02 | 30.50  | true
1003     | Ayesha   | 2026-03-05 | 12.00  | false
:::exercise
For the table above, name the data type of each column and say which column is the key.
:::hint
order_id is the key. amount is a number, order_date is a date, paid is true/false.
:::quiz
Q: What is one row in a table?
* One record, such as a single order
- One attribute of every record
- A chart
> A row is a single record.

Q: Which is a good metric?
* Monthly revenue this quarter compared with last year
- Sales are doing well
- Lots of customers
> A good metric has a definition, a period and a comparison.

Q: What does a key column do?
* Identifies each row uniquely
- Colours the table
- Sorts the table
> A key such as order_id uniquely identifies a record.

:::module Cleaning and Exploring Data
summary: Make the data trustworthy, then describe it.
:::lesson Cleaning messy data | 12
Real data is untidy. Common problems are **missing values**, **duplicate rows**, **inconsistent formats** ("Karachi", "karachi ", "KHI") and **impossible values** (an age of 250). Cleaning means finding each problem, deciding on a fix and recording what you changed. Never overwrite the original file: keep the raw data and write cleaned data to a new one, so your work can be repeated and checked.
:::code python | Basic cleaning with pandas
import pandas as pd

df = pd.read_csv("orders.csv")
df = df.drop_duplicates()
df["customer"] = df["customer"].str.strip().str.title()
df["order_date"] = pd.to_datetime(df["order_date"], errors="coerce")
df = df.dropna(subset=["amount"])
df.to_csv("orders_clean.csv", index=False)
:::exercise
List three cleaning problems you might find in a customer list and the fix you would apply to each.
:::hint
Think of duplicate customers, spelling differences in city names and empty phone numbers.
:::lesson Summarising with mean, median and groups | 12
A **summary statistic** describes many values with one number. The **mean** is the sum divided by the count; the **median** is the middle value when sorted. Because one very large value pulls the mean up, the median is better for skewed data such as salaries. A **group summary** repeats the calculation for each category, for example average order value per city. Always look at the count too: an average of two orders is weak evidence.
:::code python | Group summaries
summary = df.groupby("city")["amount"].agg(["count", "mean", "median"])
print(summary.sort_values("mean", ascending=False))
:::exercise
For the values 10, 12, 11, 13, 200 calculate the mean and the median and explain which describes a typical value better.
:::hint
The mean is 49.2 and the median is 12. The outlier 200 distorts the mean.
:::quiz
Q: Which statistic is least affected by an extreme outlier?
* Median
- Mean
- Sum
> The median depends on the middle position, not the extremes.

Q: Why keep the raw data file unchanged?
* So your cleaning can be repeated and checked
- To save disk space
- Because cleaning is not allowed
> Raw data is the evidence your work starts from.

Q: What does a group summary do?
* Repeats a calculation for each category
- Deletes categories
- Draws a map
> For example, average order value for each city.

:::module SQL and Python Analysis
summary: Ask precise questions of a table and automate the work.
:::lesson Querying data with SQL | 14
**SQL** reads and summarises data stored in databases. **SELECT** chooses columns, **WHERE** filters rows, **GROUP BY** makes one row per group and **ORDER BY** sorts. Aggregate functions such as COUNT, SUM and AVG work on groups. A **JOIN** combines two tables using a shared key, for example orders with customers. Filter first, then group, then sort, and read the query from the inside out.
:::code sql | Revenue per city
SELECT c.city, COUNT(*) AS orders, SUM(o.amount) AS revenue
FROM orders o
JOIN customers c ON c.id = o.customer_id
WHERE o.paid = true
GROUP BY c.city
ORDER BY revenue DESC;
:::exercise
Write a query that returns the five biggest paid orders from an orders table, showing order_id and amount.
:::starter
SELECT
:::hint
Use WHERE paid = true, ORDER BY amount DESC and LIMIT 5.
:::lesson Analysing with Python and pandas | 14
**pandas** is a Python library for tables, called DataFrames. You can load a CSV, filter rows, add calculated columns, group and summarise, all in a few lines, and the script can be re-run on tomorrow's data. Work in small steps and print results often. Use clear column names, and write down assumptions as comments so a colleague can follow your reasoning.
:::code python | Filter, calculate, summarise
df = pd.read_csv("orders_clean.csv")
paid = df[df["paid"] == True].copy()
paid["month"] = paid["order_date"].dt.to_period("M")
monthly = paid.groupby("month")["amount"].sum()
print(monthly)
:::exercise
Using any small CSV you have, load it, filter to one category and print the total of one numeric column.
:::hint
Use df[df["column"] == value] and then .sum() on the column.
:::quiz
Q: Which SQL clause filters rows before grouping?
* WHERE
- ORDER BY
- LIMIT
> WHERE removes rows before GROUP BY runs.

Q: What does a JOIN do?
* Combines rows from two tables using a shared key
- Deletes a table
- Renames a column
> Joins link related tables.

Q: What is a pandas DataFrame?
* A table of rows and columns
- A chart type
- A database server
> A DataFrame is pandas' table structure.

:::module Visualising and Presenting
summary: Show the answer clearly and honestly.
:::lesson Choosing the right chart | 10
Pick the chart for the question. Use a **line chart** for change over time, a **bar chart** to compare categories, a **histogram** for the spread of one number and a **scatter plot** for the relationship between two numbers. Start bar charts at zero, label axes with units, use few colours and give the chart a title that states the finding. Avoid 3D effects and pie charts with many slices because they are hard to read accurately.
:::exercise
For each question choose a chart type: monthly revenue over a year, revenue by city, and the link between ad spend and sales.
:::hint
Line chart, bar chart and scatter plot.
:::lesson Telling a data story | 10
Findings only matter if people understand and act on them. Structure the story as **context** (the question), **finding** (what the data shows, with one or two key numbers), **meaning** (why it matters) and **recommendation** (what to do). Be honest about limits: sample size, missing data and correlation that is not proof of cause. Keep the audience in mind and lead with the answer, not the method.
:::exercise
Write a five-sentence summary of a finding for a manager, following context, finding, meaning, limits and recommendation.
:::hint
Put the most important number in the first or second sentence.
:::quiz
Q: Which chart best shows change over time?
* Line chart
- Pie chart with many slices
- Scatter plot of unrelated values
> Line charts show trends along a time axis.

Q: Why should bar charts start at zero?
* Bar length represents value, so a cut axis exaggerates differences
- Zero looks nicer
- It is a software rule
> A truncated bar misleads the reader.

Q: Does correlation prove one thing causes another?
* No, it only shows the values move together
- Yes, always
- Only for small data
> Other factors may explain the pattern.

:::project mini | Clean and summarise a dataset
Take a small public or self-made CSV, clean it and produce three group summaries with notes on what you changed.
- The raw and cleaned files
- A short log of cleaning steps
- Three summary tables with one-sentence findings
:::project final | End-to-end analysis and report
Choose a question, find or create a dataset of at least 200 rows, clean it, analyse it with SQL or pandas, make three honest charts and present a one-page data story.
- The question and metric definition
- Cleaning log and the cleaned data
- The queries or script used
- Three charts with titles that state the finding
- A one-page story with limits and a recommendation
:::resource docs | pandas getting started | https://pandas.pydata.org/docs/getting_started/index.html
:::resource docs | Kaggle Learn | https://www.kaggle.com/learn
:::resource docs | Khan Academy statistics and probability | https://www.khanacademy.org/math/statistics-probability
:::exam
Q: What should an analysis start with?
* A decision or question the answer will inform
- A chart type
- A large dataset
> The question decides which data and metric you need.

Q: Which is a duplicate-handling step in cleaning?
* Remove repeated rows after checking they are true duplicates
- Delete the whole file
- Ignore them
> Duplicates inflate counts and totals.

Q: Which SQL keyword combines tables?
* JOIN
- ORDER
- LIMIT
> JOIN links rows using a shared key.

Q: A histogram shows what?
* The spread of one numeric variable
- A trend in time only
- Parts of a whole
> Histograms bin values to show their distribution.

Q: What is an honest way to present limits?
* State sample size, missing data and that correlation is not causation
- Hide uncertain results
- Use bigger fonts
> Honest limits build trust.

