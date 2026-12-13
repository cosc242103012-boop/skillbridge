:::course
slug: machine-learning-ai
title: Artificial Intelligence and Machine Learning
category: AI
summary: Understand how machine learning works, train and evaluate real models in Python, and use AI responsibly.
difficulty: intermediate
hours: 12
badge: New
cover: https://images.unsplash.com/photo-1526379095098-d400fd0bf935?auto=format&fit=crop&w=900&q=70
roadmap: Four stages: framing problems and preparing data, supervised learning and evaluation, neural networks and modern language models, then responsible AI and a complete project.
:::overview
Machine learning builds programs that learn patterns from data instead of following hand-written rules. This path explains the ideas behind it, shows how to train and honestly evaluate models with Python and scikit-learn, introduces neural networks and large language models, and treats fairness, privacy and safety as part of the work, not an afterthought.
:::objectives
- Decide whether a problem suits machine learning
- Prepare data and split it correctly into training and test sets
- Train regression and classification models
- Evaluate models with the right metrics and spot overfitting
- Explain how neural networks learn
- Use pretrained models and language-model APIs safely
- Identify bias, privacy and safety risks
- Deliver a documented end-to-end machine learning project
:::prereqs
- Basic Python (variables, functions, lists)
- Comfort with simple statistics such as averages and percentages

:::module Problems and Data
summary: Frame the problem and prepare data the model can learn from.
:::lesson What machine learning is and when to use it | 10
**Artificial intelligence** is the broad aim of making computers do tasks that need intelligence. **Machine learning** is one way to do it: a model finds patterns in examples and applies them to new cases. It suits problems where rules are hard to write but examples are plentiful, such as spotting spam or predicting prices. It is a poor fit when a simple rule works, when you have little data, or when mistakes are very costly and unexplainable. The main types are **supervised** learning (examples have answers), **unsupervised** learning (find structure without answers) and **reinforcement** learning (learn from rewards).
:::exercise
For each task say whether machine learning is a good fit and why: calculating tax from a fixed formula, recognising handwritten digits, predicting house prices from past sales.
:::hint
Tax is a fixed rule (no learning needed); digits and prices have many examples but no simple rule.
:::lesson Data, features and the train/test split | 12
A model learns from **features** (the input columns) to predict a **label** (the answer). Good features and clean data matter more than a fancy algorithm. Split the data into a **training set** used to learn and a **test set** kept untouched until the end, so you can measure how the model performs on data it has never seen. Doing any learning or scaling on the whole dataset before splitting causes **data leakage** and gives results that are too good to be true.
:::code python | Prepare data and split it
import pandas as pd
from sklearn.model_selection import train_test_split

df = pd.read_csv("houses.csv")
X = df[["area_m2", "bedrooms", "age_years"]]   # features
y = df["price"]                                 # label
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42)
:::exercise
Explain in two sentences why you must not look at the test set while choosing features or tuning a model.
:::hint
If you tune on the test set, it stops being a fair, unseen check of how the model will behave on new data.
:::quiz
Q: What is the label in supervised learning?
* The answer the model learns to predict
- The name of the dataset
- A column that is always empty
> Labels are the known answers in training examples.

Q: Why keep a test set separate?
* To measure performance on data the model has not seen
- To make training faster
- To remove missing values
> An untouched test set gives an honest estimate.

Q: What is data leakage?
* Information from outside the training data influencing the model
- Losing data from a database
- A slow internet connection
> Leakage makes results look better than they will be in real use.

:::module Supervised Learning and Evaluation
summary: Train models and judge them honestly.
:::lesson Regression and classification | 14
**Regression** predicts a number, such as a price. **Classification** predicts a category, such as spam or not spam. Always begin with a simple **baseline** (for example, predict the average, or the most common class) and a simple model such as linear or logistic regression. A complex model must beat the baseline to be worth its cost. In scikit-learn every model follows the same pattern: create it, call `fit` on training data, then `predict` on new data.
:::code python | Train and use a model
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error

model = LinearRegression()
model.fit(X_train, y_train)
predictions = model.predict(X_test)
print("Average error:", mean_absolute_error(y_test, predictions))
:::exercise
Name a baseline for predicting house prices and a baseline for classifying emails as spam.
:::hint
The mean price; and always predicting the more common class, for example "not spam".
:::lesson Evaluating models and overfitting | 14
Choose metrics that match the goal. For regression use **mean absolute error** (average size of the miss). For classification, **accuracy** can mislead when one class is rare: a model that always says "no fraud" is 99 percent accurate if only 1 percent of cases are fraud. Use **precision** (of the cases flagged, how many were right) and **recall** (of the real cases, how many were found). **Overfitting** means the model memorises the training data and fails on new data. Signs are a large gap between training and test scores. **Cross-validation** and simpler models help.
:::code python | Precision and recall
from sklearn.metrics import precision_score, recall_score
print("Precision:", precision_score(y_test, predicted))
print("Recall:", recall_score(y_test, predicted))
:::exercise
A fraud model finds 8 of the 10 real frauds but also flags 12 innocent transactions. Calculate its precision and recall.
:::hint
Correct flags = 8. Precision = 8 / (8 + 12) = 40 percent. Recall = 8 / 10 = 80 percent.
:::quiz
Q: Why can accuracy be misleading?
* A rare class can be ignored while accuracy stays high
- Accuracy cannot be calculated
- It only works for numbers
> Use precision and recall for imbalanced problems.

Q: What does recall measure?
* The share of real cases the model found
- The share of flagged cases that were correct
- The training speed
> Recall is found / all real cases.

Q: What is a sign of overfitting?
* Excellent training score but much worse test score
- Equal low scores everywhere
- A short training time
> The model memorised the training data.

:::module Neural Networks and Language Models
summary: How deep learning works and how to use modern models safely.
:::lesson How neural networks learn | 12
A **neural network** is layers of simple units. Each unit multiplies its inputs by **weights**, adds them up and passes the result through an **activation function**. **Training** repeats three steps: make a prediction, measure the error with a **loss function**, and adjust the weights slightly to reduce it using **gradient descent** and **backpropagation**. One pass over all training data is an **epoch**. Networks need more data and computing power than simple models, and they are harder to explain, so use them when the simpler approaches are not good enough.
:::exercise
Explain in your own words what a loss function is and why training tries to make it smaller.
:::hint
The loss is a number showing how wrong the predictions are; a smaller loss means better predictions.
:::lesson Using pretrained and language models | 12
Most real projects reuse **pretrained models** rather than training from scratch. A **large language model** (LLM) predicts likely next text from patterns learned on huge amounts of writing. It can draft, summarise and answer questions, but it can also state false things confidently (**hallucination**), reflect biases in its training data and be tricked by malicious text (**prompt injection**). Good practice: give clear instructions and context, ask for sources you can check, keep a human responsible for important decisions, never send private data to a service you have not vetted, and test outputs on real examples before relying on them.
:::exercise
Write a safe checklist of five rules for a team using a language model to draft replies to customers.
:::hint
Consider review by a person, no private data in prompts, testing on examples, logging mistakes and a clear way to escalate.
:::quiz
Q: What is one pass over all the training data called?
* An epoch
- A feature
- A label
> Training usually runs for many epochs.

Q: What is a hallucination in a language model?
* A confident statement that is not true
- A slow response
- A very short answer
> Outputs must be checked, especially for facts.

Q: Why reuse a pretrained model?
* It saves data, time and computing cost
- It is always more accurate
- It needs no testing
> You still must evaluate it on your own task.

:::module Responsible AI and Delivery
summary: Build systems that are fair, safe and maintainable.
:::lesson Bias, privacy and safety | 10
A model learns the patterns in its data, including unfair ones. If past hiring data favoured one group, a model trained on it may do the same. Check performance **for each group**, not only overall. Collect only the data you need, protect it, and respect privacy law and consent. Consider what happens when the model is wrong, who is harmed and how people can challenge a decision. For high-impact uses such as hiring, lending or health, keep a qualified human in the loop and document the model's purpose, data and limits.
:::exercise
A loan model has 90 percent accuracy overall but only 70 percent for one group of applicants. Describe two actions you would take.
:::hint
Investigate the data and features for that group, improve or re-balance them, and keep a person reviewing decisions until fixed.
:::lesson Delivering a machine learning project | 12
A useful project is more than a model. Define the goal and success measure first. Keep the code reproducible: fixed random seeds, recorded library versions and saved data-cleaning steps. Compare against a baseline and report honest test results with their limits. When deploying, wrap the saved model in a small service with input validation, log predictions and monitor for **drift**, which is when real-world data changes and accuracy slowly falls. Plan how and when to retrain.
:::code python | Save and reuse a trained model
import joblib
joblib.dump(model, "price_model.joblib")
loaded = joblib.load("price_model.joblib")
print(loaded.predict(X_test[:1]))
:::exercise
List four things you would monitor after deploying a model and one action for each.
:::hint
Input data ranges, prediction quality, errors or timeouts, and fairness by group; investigate, retrain, fix or roll back.
:::quiz
Q: What is model drift?
* Real-world data changes so the model slowly gets worse
- The model file moves folders
- Training takes longer
> Monitoring detects drift early.

Q: Why check results for each group?
* Overall accuracy can hide unfair errors for one group
- It makes the model faster
- It is required to save the model
> Group-level checks reveal bias.

Q: What should come first in a project?
* A clear goal and success measure
- The most complex algorithm
- A large server
> The goal decides data, model and metrics.

:::project mini | Predict and evaluate
Train a regression or classification model on a small public dataset and report a baseline, the model's test score and one limitation.
- Notebook or script that runs from top to bottom
- Baseline versus model comparison
- Two or three sentences on limits
:::project final | End-to-end machine learning project
Choose a problem, find or build a dataset of at least 500 rows, prepare the data without leakage, compare at least two models with a baseline, check results for different groups where relevant, and package the best model with a short usage guide.
- Problem statement and success measure
- Reproducible code and a README
- Evaluation with appropriate metrics and an honest limitations section
- A saved model with a small example of using it
- A short note on fairness, privacy and monitoring
:::resource docs | scikit-learn user guide | https://scikit-learn.org/stable/user_guide.html
:::resource docs | Kaggle Learn: Intro to Machine Learning | https://www.kaggle.com/learn/intro-to-machine-learning
:::resource docs | Google Machine Learning Crash Course | https://developers.google.com/machine-learning/crash-course
:::exam
Q: Which problem is a classification task?
* Deciding whether an email is spam
- Predicting tomorrow's temperature in degrees
- Estimating a house price
> Classification predicts a category.

Q: Why is a test set kept untouched?
* To give an honest estimate on unseen data
- To speed up training
- To store extra features
> It shows how the model will behave in real use.

Q: A model always predicts "no fraud" and is 99 percent accurate. What is the main problem?
* Fraud is rare, so accuracy hides that it finds no fraud
- Accuracy cannot be above 90 percent
- The model is too complex
> Precision and recall expose this.

Q: What is overfitting?
* Memorising training data and performing worse on new data
- Training on too little RAM
- Using too many test examples
> A big train-test gap is the warning sign.

Q: What is a sensible way to use a language model for important decisions?
* Verify its output and keep a responsible person involved
- Trust it because it sounds confident
- Send it all private customer data
> Models can be wrong or biased.

