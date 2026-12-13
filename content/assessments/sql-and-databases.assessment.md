:::assessment
slug: sql-and-databases
title: SQL and Databases
skill: SQL & Databases
description: Keys, queries, joins, aggregates, indexes and transactions, with two practical query questions.
minutes: 15
pass: 60
course: database-development
:::questions
T: Concepts
Q: What uniquely identifies each row in a table?
* The primary key
- The foreign key
- The first column
- The table name
> Every table should have a primary key.

Q: What does a foreign key do?
- Encrypts a column
* Links a row to a row in another table
- Sorts the table
- Makes a column unique
> Foreign keys store relationships.

Q: Which type is best for storing prices?
- FLOAT
* NUMERIC(10,2)
- TEXT
- BOOLEAN
> NUMERIC avoids rounding errors that floating-point types can cause.

T: Querying
Q: Which clause filters groups after GROUP BY?
- WHERE
* HAVING
- ORDER BY
- LIMIT
> WHERE filters rows before grouping; HAVING filters groups after.

Q: Which join keeps every row from the left table, even without a match?
- INNER JOIN
* LEFT JOIN
- CROSS JOIN
- SELF JOIN
> Unmatched right-side columns are NULL.

QM: Which of these are aggregate functions? (select all that apply)
* COUNT
* SUM
* AVG
- WHERE
- ORDER BY
> WHERE and ORDER BY are clauses, not functions.

T: Integrity and performance
Q: Why create an index on a column?
* To speed up searches and joins that use it
- To make the column unique
- To save disk space
- To encrypt the column
> Indexes speed up reads and cost a little on writes.

Q: What is a transaction?
* A group of steps that all succeed or all fail together
- A single SELECT statement
- A backup of the database
- A type of index
> Transactions keep data consistent.

T: Practical
QS: Which SQL keyword removes duplicate rows from the result of a SELECT? (one word)
= DISTINCT
> SELECT DISTINCT returns each unique row once.

QS: The students table has these ages: 18, 21, 25, 20, 30. What number does this query return?
| SELECT COUNT(*) FROM students WHERE age > 20;
= 3
> 21, 25 and 30 are greater than 20.
