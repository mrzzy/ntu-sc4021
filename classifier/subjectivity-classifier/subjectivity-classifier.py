"""
Strategy (TF-IDF only):

  Approach — TF-IDF + Logistic Regression / LinearSVC
    · Fast (~seconds), surprisingly strong on short comment text
    · Uses class_weight='balanced' to handle 81 % neutral / 19 % opinionated skew

Two TF-IDF classifier variants are evaluated on the same held-out 20 % test split,
and the better one is used for full-corpus prediction.

Outputs
-------
  subjectivity_results.xlsx   — original + consensus + predicted columns
    training_report.txt         — evaluation metrics for TF-IDF approach
"""

import warnings
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split, StratifiedKFold, cross_val_score
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.svm import LinearSVC
from sklearn.pipeline import Pipeline
from sklearn.metrics import classification_report, confusion_matrix, f1_score, cohen_kappa_score
warnings.filterwarnings("ignore")

# CONFIG
DATA_PATH      = "labelleddata.xlsx"
OUTPUT_PATH    = "subjectivity_results.xlsx"
REPORT_PATH    = "training_report.txt"
TEST_SIZE      = 0.20
RANDOM_STATE   = 42

SUB_COLS = ["subjectivity(isaac)", "subjectivity(nicole)", "subjectivity(sean)"]
POL_COLS = ["polarity(isaac)",     "polarity(nicole)",     "polarity(sean)"]

# 1. LOAD & CONSENSUS LABELS
print("SUBJECTIVITY CLASSIFIER")

df = pd.read_excel(DATA_PATH)

def majority_vote(row, cols):
    votes = [v for v in row[cols] if pd.notna(v)]
    if not votes:
        return np.nan
    return max(set(votes), key=votes.count)

df["subjectivity_consensus"] = df.apply(majority_vote, axis=1, cols=SUB_COLS)
df["polarity_consensus"]     = df.apply(majority_vote, axis=1, cols=POL_COLS)
df["polarity_consensus"]     = df["polarity_consensus"].replace("postitive", "positive")

labeled = df.dropna(subset=["subjectivity_consensus"]).copy()

print(f"\nTotal records   : {len(df):,}")
print(f"Labeled records : {len(labeled):,}")
print(f"\nConsensus label distribution:")
vc = labeled["subjectivity_consensus"].value_counts()
for label, count in vc.items():
    print(f"  {label:<15} {count:>5}  ({count/len(labeled):.1%})")

# 2. INTER-ANNOTATOR AGREEMENT
print("\nPairwise inter-annotator agreement (subjectivity, Cohen's kappa):")
pairs = [(SUB_COLS[i], SUB_COLS[j])
         for i in range(len(SUB_COLS)) for j in range(i+1, len(SUB_COLS))]
for a, b in pairs:
    both = df[[a, b]].dropna()
    kappa = cohen_kappa_score(both[a], both[b])
    na   = a.split("(")[1][:-1]
    nb   = b.split("(")[1][:-1]
    print(f"  {na} vs {nb}: κ = {kappa:.4f}")

# 3. TRAIN / TEST SPLIT
X = labeled["chunk_text"].astype(str).values
y = labeled["subjectivity_consensus"].values

X_train, X_test, y_train, y_test = train_test_split(
    X, y,
    test_size=TEST_SIZE,
    random_state=RANDOM_STATE,
    stratify=y,           # preserve class ratio in both splits
)

print(f"\nTrain size : {len(X_train):,}  |  Test size : {len(X_test):,}")

# APPROACH A — TF-IDF + SKLEARN CLASSIFIERS
print("TF-IDF + Logistic Regression / LinearSVC")

# Two pipelines; pick whichever scores higher via cross-val on train set
tfidf_params = dict(
    ngram_range=(1, 2),
    max_features=50_000,
    sublinear_tf=True,        # log-scale TF dampens high-frequency terms
    min_df=2,
    analyzer="word",
    strip_accents="unicode",
)

pipes = {
    "LR (balanced)": Pipeline([
        ("tfidf", TfidfVectorizer(**tfidf_params)),
        ("clf",   LogisticRegression(
                      class_weight="balanced",
                      max_iter=1000,
                      C=1.0,
                      solver="lbfgs",
                      random_state=RANDOM_STATE)),
    ]),
    "LinearSVC (balanced)": Pipeline([
        ("tfidf", TfidfVectorizer(**tfidf_params)),
        ("clf",   LinearSVC(
                      class_weight="balanced",
                      max_iter=2000,
                      C=0.5,
                      random_state=RANDOM_STATE)),
    ]),
}

cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE)
best_tfidf_name, best_tfidf_pipe, best_tfidf_cv = None, None, -1

for name, pipe in pipes.items():
    scores = cross_val_score(pipe, X_train, y_train, cv=cv,
                             scoring="f1_macro", n_jobs=-1)
    mean_f1 = scores.mean()
    print(f"  {name}  →  CV macro-F1 = {mean_f1:.4f} ± {scores.std():.4f}")
    if mean_f1 > best_tfidf_cv:
        best_tfidf_cv   = mean_f1
        best_tfidf_name = name
        best_tfidf_pipe = pipe

print(f"\n  Best TF-IDF variant: {best_tfidf_name}")

# Retrain best on full training set
best_tfidf_pipe.fit(X_train, y_train)
y_pred_tfidf = best_tfidf_pipe.predict(X_test)

tfidf_macro_f1 = f1_score(y_test, y_pred_tfidf, average="macro")
print(f"\n  Test-set macro-F1  : {tfidf_macro_f1:.4f}")
print("\n  Classification report:")
print(classification_report(y_test, y_pred_tfidf, digits=4))
print("  Confusion matrix (rows=actual, cols=predicted):")
print(confusion_matrix(y_test, y_pred_tfidf, labels=["neutral", "opinionated"]))

# 4. SELECT BEST MODEL & PREDICT ALL ROWS
print("MODEL SELECTION")
print(f"  TF-IDF ({best_tfidf_name}) macro-F1 : {tfidf_macro_f1:.4f}")
winner = f"TF-IDF ({best_tfidf_name})"
print(f"\n  → Winner: {winner}")

# Full-corpus prediction with TF-IDF
print(f"\nGenerating predictions on all {len(df):,} records with {winner}…")
df["subjectivity_predicted"] = best_tfidf_pipe.predict(
    df["chunk_text"].astype(str).values
)

# 5. ACCURACY CHECK & DISTRIBUTION SUMMARY
labeled_mask = df["subjectivity_consensus"].notna()
match = (
    df.loc[labeled_mask, "subjectivity_predicted"]
    == df.loc[labeled_mask, "subjectivity_consensus"]
)
print(f"\nOverall accuracy on all labeled rows : {match.mean():.1%}")
print(f"\nPredicted label distribution across all {len(df):,} records:")
print(df["subjectivity_predicted"].value_counts())

# 6. WRITE ENRICHED EXCEL
out_cols = [
    "id_code", "chunk_index", "chunk_text",
    "subjectivity(isaac)", "subjectivity(nicole)", "subjectivity(sean)",
    "subjectivity_consensus",
    "polarity(isaac)", "polarity(nicole)", "polarity(sean)",
    "polarity_consensus",
    "subjectivity_predicted",
    "article_id", "query", "created_at",
    "commenter_name", "commenter_username",
]
df[out_cols].to_excel(OUTPUT_PATH, index=False, sheet_name="results")
print(f"\nResults saved → {OUTPUT_PATH}")

# 7. WRITE TRAINING REPORT
with open(REPORT_PATH, "w") as f:
    f.write("SUBJECTIVITY CLASSIFIER — TRAINING REPORT\n")

    f.write("APPROACH — TF-IDF\n")
    f.write(f"  Best variant  : {best_tfidf_name}\n")
    f.write(f"  Test macro-F1 : {tfidf_macro_f1:.4f}\n\n")
    f.write(classification_report(y_test, y_pred_tfidf, digits=4))
    f.write("\nConfusion matrix (rows=actual, cols=predicted):\n")
    f.write(str(confusion_matrix(y_test, y_pred_tfidf,
                                 labels=["neutral", "opinionated"])))
    f.write("\n\n")

    f.write(f"SELECTED MODEL : {winner}\n")

print(f"Training report saved → {REPORT_PATH}")
print("\nDone. ✓")