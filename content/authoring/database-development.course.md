:::course
slug: database-development
title: Database Development
category: Data
summary: Model, query and manage data with SQL and PostgreSQL.
difficulty: beginner
hours: 10
cover: https://images.unsplash.com/photo-1544383835-bda2bc66a55d?auto=format&fit=crop&w=900&q=70
roadmap: Four stages: database concepts, querying with SQL, relationships and joins, then design, indexes and integrity.
:::overview
Almost every application stores data. This path teaches relational database fundamentals using SQL and PostgreSQL: how to design tables, query them, connect related data and keep it correct and fast.

Every lesson has queries you can run in any PostgreSQL client.
:::objectives
- Explain tables, rows, columns and keys
- Create tables with types and constraints
- Write SELECT queries with filtering, sorting and grouping
- Combine tables with joins
- Design a normalized schema
- Use indexes and transactions appropriately
:::prereqs
- PostgreSQL installed, with psql or pgAdmin
- No prior database experience required

:::module Database Concepts and Tables
summary: What a relational database is and how to create tables.
:::lesson Relational databases and keys | 10
A relational database stores data in **tables** made of **rows** (records) and **columns** (fields). A **primary key** uniquely identifies each row. A **foreign key** points at a row in another table, which is how relationships are stored. Choose the smallest accurate type for each column.
:::code sql | Two related tables
CREATE TABLE authors (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE books (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  author_id INTEGER NOT NULL REFERENCES authors(id)
);
:::exercise
Design tables for a school: students, classes and which students attend which classes. Decide the primary and foreign keys.
:::hint
Many students take many classes, so you need a third table that holds a student id and a class id.
:::lesson Data types and constraints | 10
Common types are `INTEGER`, `NUMERIC(10,2)` for money, `TEXT`, `BOOLEAN`, `DATE` and `TIMESTAMP`. **Constraints** protect data quality: `NOT NULL`, `UNIQUE`, `CHECK` and `DEFAULT`. A database that rejects bad data is better than code that hopes for good data.
:::code sql | Constraints in action
CREATE TABLE products (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  in_stock BOOLEAN NOT NULL DEFAULT true
);
:::exercise
Create an employees table with a unique email, a salary that cannot be negative and a hire date that defaults to today.
:::quiz
Q: What uniquely identifies a row?
* The primary key
- The foreign key
- Any column
> Every table should have a primary key.

Q: Which type is best for money?
- FLOAT
* NUMERIC(10,2)
- TEXT
> NUMERIC avoids rounding errors.

Q: What does a CHECK constraint do?
- Speeds queries
* Rejects rows that fail a condition
- Sorts rows
> It enforces a rule on the data.

:::module Querying with SQL
summary: Insert, read, update and delete data with filtering, sorting and grouping.
:::lesson INSERT, SELECT, UPDATE and DELETE | 12
CRUD stands for Create (`INSERT`), Read (`SELECT`), Update (`UPDATE`) and Delete (`DELETE`). Always add a `WHERE` clause to `UPDATE` and `DELETE`. Run a `SELECT` with the same `WHERE` first to see which rows you are about to change.

Insert several rows at once by listing multiple value groups, and use `RETURNING id` in PostgreSQL to get the new row's id back. Text goes in single quotes, and a single quote inside text is written twice, as in `'O''Brien'`.
:::code sql | CRUD examples
INSERT INTO products (name, price) VALUES ('Notebook', 4.50);

SELECT name, price FROM products WHERE price < 10 ORDER BY price DESC;

UPDATE products SET price = 5.00 WHERE name = 'Notebook';

DELETE FROM products WHERE name = 'Notebook';
:::exercise
Insert five products, list those under 10 sorted by name, raise all prices by 10 percent, then delete the cheapest one.
:::hint
UPDATE products SET price = price * 1.10; and delete with WHERE id = (the cheapest id).
:::lesson Filtering, grouping and aggregates | 12
Filter with `WHERE`, `AND`, `OR`, `IN`, `BETWEEN` and `LIKE`. Aggregate functions such as `COUNT`, `SUM`, `AVG`, `MIN` and `MAX` summarise rows. `GROUP BY` makes one result per group, and `HAVING` filters groups after they are built.

`WHERE` runs before grouping and `HAVING` runs after, so use WHERE to remove rows early. `LIKE 'Py%'` matches text starting with Py. `NULL` equals nothing, so test it with `IS NULL`, never `= NULL`.
:::code sql | Grouping
SELECT category, COUNT(*) AS items, AVG(price) AS avg_price
FROM products
GROUP BY category
HAVING COUNT(*) > 2
ORDER BY avg_price DESC;
:::exercise
Using an orders table, show the total spent by each customer and keep only customers who spent over 100.
:::quiz
Q: Which clause filters groups after GROUP BY?
- WHERE
* HAVING
- ORDER BY
> HAVING works on aggregated groups.

Q: Which statement removes rows?
- DROP
* DELETE
- REMOVE
> DELETE removes rows; DROP removes a table.

Q: What does COUNT(*) return?
* The number of rows
- The sum of a column
- The first row
> COUNT(*) counts rows.

:::module Relationships and Joins
summary: Connect tables and answer questions across them.
:::lesson One-to-many and many-to-many | 12
In a **one-to-many** relationship the foreign key lives on the "many" side, such as each book pointing to one author. In a **many-to-many** relationship you add a **junction table** that holds two foreign keys. Use `ON DELETE CASCADE` carefully: it removes dependent rows automatically.
:::code sql | A junction table
CREATE TABLE enrollments (
  student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
  course_id  INTEGER REFERENCES courses(id)  ON DELETE CASCADE,
  PRIMARY KEY (student_id, course_id)
);
:::exercise
Add tables for authors, books and a tags junction so a book can have many tags.
:::lesson Joins | 12
`INNER JOIN` returns rows that match in both tables. `LEFT JOIN` keeps every row from the left table and fills missing matches with NULL, which is handy for finding things with no match, like students with no enrollments. Give tables short aliases to keep queries readable.
:::code sql | Inner and left joins
SELECT s.name, c.title
FROM students s
JOIN enrollments e ON e.student_id = s.id
JOIN courses c ON c.id = e.course_id;

SELECT s.name
FROM students s
LEFT JOIN enrollments e ON e.student_id = s.id
WHERE e.student_id IS NULL;
:::exercise
Write a query that lists every course with the number of students enrolled, including courses with none.
:::hint
Use LEFT JOIN from courses to enrollments and COUNT(e.student_id).
:::quiz
Q: Where does the foreign key go in a one-to-many relationship?
- On the one side
* On the many side
- Nowhere
> The many side points to the one.

Q: Which join keeps all rows from the left table?
- INNER JOIN
* LEFT JOIN
- CROSS JOIN
> LEFT JOIN keeps unmatched left rows.

Q: Why use a junction table?
* To model many-to-many relationships
- To speed up inserts
- To avoid keys
> Two foreign keys link the two sides.

:::module Design, Indexes and Integrity
summary: Normalize, speed up queries and keep changes safe.
:::lesson Normalization and design | 12
**Normalization** removes duplicated data so each fact is stored once. Rule of thumb: one table per kind of thing, no repeating columns like `phone1, phone2`, and every non-key column describes the key. Name tables and columns consistently.

A useful test: if this value changes, how many rows must I update? If more than one, the data is duplicated and probably belongs in its own table. Splitting too far has a cost too, so stop when each table clearly describes one kind of thing.
:::exercise
A single table stores orders with the customer name, address and product names in one row. Split it into properly related tables.
:::hint
You need customers, products, orders and order_items (an order has many items).
:::lesson Indexes and transactions | 12
An **index** speeds up searching a column but slows writes slightly, so add indexes for columns used in `WHERE` and `JOIN`. Use `EXPLAIN` to see how PostgreSQL runs a query. A **transaction** groups steps so they all succeed or all fail, which protects data such as money transfers.
:::code sql | Transfer in a transaction
BEGIN;
UPDATE accounts SET balance = balance - 100 WHERE id = 1;
UPDATE accounts SET balance = balance + 100 WHERE id = 2;
COMMIT;

CREATE INDEX idx_orders_customer ON orders (customer_id);
:::exercise
Create an index on a column you often filter by and compare the query plan with EXPLAIN before and after.
:::quiz
Q: What is the purpose of a transaction?
* All steps succeed together or none do
- To speed up reads
- To delete tables
> Transactions keep data consistent.

Q: When is an index most useful?
- On columns never searched
* On columns used in WHERE and JOIN
- On every column
> Indexes help the queries you actually run.

Q: What does normalization aim for?
* Storing each fact once
- Making tables bigger
- Removing keys
> Less duplication means fewer inconsistencies.

:::project mini | School database
Design and create a database for students, classes and enrollments, insert sample data and write five useful queries.
- A schema with primary and foreign keys
- Sample data and five queries including a join and a GROUP BY
:::project final | Online store database
Design a normalized schema for customers, products, orders and order items, with constraints and indexes, then write reports for sales per product and top customers.
- Schema script with constraints
- At least three indexes with a short reason for each
- Report queries using joins and aggregates
- A transaction that places an order
:::resource docs | PostgreSQL tutorial | https://www.postgresql.org/docs/current/tutorial.html
:::resource docs | PostgreSQL SQL reference | https://www.postgresql.org/docs/current/sql.html
:::resource article | Use The Index, Luke | https://use-the-index-luke.com/
:::exam
Q: What does SQL stand for?
* Structured Query Language
- Simple Question List
- Server Query Logic
> SQL is the standard query language.

Q: Which clause sorts results?
- GROUP BY
* ORDER BY
- WHERE
> ORDER BY sorts rows.

Q: What does a foreign key do?
* Links a row to a row in another table
- Encrypts data
- Sorts data
> It enforces relationships.

Q: What happens to an UPDATE inside an uncommitted transaction if ROLLBACK is run?
* It is undone
- It is saved anyway
- It is duplicated
> Rollback cancels the transaction's changes.

