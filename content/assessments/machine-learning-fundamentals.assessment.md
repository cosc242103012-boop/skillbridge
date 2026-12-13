:::assessment
slug: machine-learning-fundamentals
title: Machine Learning Fundamentals
skill: Machine Learning
description: Problem framing, data splitting, regression and classification, evaluation metrics, neural networks and responsible AI, with two practical calculations.
minutes: 15
pass: 60
course: machine-learning-ai
:::questions
T: Concepts
Q: Which type of learning uses examples that include the correct answers?
* Supervised learning
- Unsupervised learning
- Reinforcement learning only
- Random search
> Supervised learning learns from labelled examples.

Q: What is a feature?
- The answer the model predicts
* An input column the model learns from
- The final report
- The training time
> Features are inputs; the label is the answer.

Q: Why is a separate test set needed?
* To measure performance on data the model has not seen
- To make the model larger
- To avoid cleaning data
- To store the labels
> An untouched test set gives an honest estimate.

T: Models and evaluation
Q: Which task is regression?
- Detecting spam
* Predicting a house price
- Choosing a language
- Sorting emails by sender
> Regression predicts a number.

Q: A model is 99 percent accurate by always predicting "no fraud" when 1 percent of cases are fraud. What does this show?
* Accuracy can hide that the model finds no fraud
- The model is perfect
- Fraud never happens
- Recall is 100 percent
> Use precision and recall for rare classes.

QM: Which are signs or remedies related to overfitting? (select all that apply)
* A large gap between training and test scores
* Using a simpler model
* Gathering more data
- Testing only on the training data
- Ignoring the test score
> Overfitting means memorising training data.

T: Modern AI and responsibility
Q: What is a hallucination in a language model?
* A confident statement that is not true
- A very slow reply
- A training error message
- A type of image
> Outputs must be verified.

Q: Why check model performance for each group of people?
- It speeds up training
* Overall accuracy can hide unfair errors for one group
- It is required to save a model
- It removes the need for a test set
> Group-level checks reveal bias.

T: Practical
QS: A model flags 20 transactions as fraud and 15 of them really are fraud. What is its precision as a percentage? (a number)
= 75
= 75%
> Precision = 15 / 20 = 0.75.

QS: There are 50 real fraud cases and the model finds 40 of them. What is its recall as a percentage? (a number)
= 80
= 80%
> Recall = 40 / 50 = 0.8.
