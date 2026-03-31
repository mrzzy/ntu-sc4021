"""
Subjectivity Classifier — Pipeline Script

Loads the pre-trained TF-IDF + LinearSVC model, predicts subjectivity for
article_chunks_clean.csv and comment_chunks_clean.csv, and writes
*_subjectivity.csv files to the same folder.
Performance metrics are printed and appended to performance_report.txt.

Usage:
    python subjectivity-classifier.py
"""

import warnings
import os
import time
from datetime import datetime
import joblib
import pandas as pd
warnings.filterwarnings("ignore")

_HERE      = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(_HERE, "..", "1_subjectivity-classifier", "subjectivity_model.joblib")
REPORT_PATH = os.path.join(_HERE, "performance_report.txt")

DATASETS = [
    ("article_chunks_clean.csv",  "article_chunks_subjectivity.csv"),
    ("comment_chunks_clean.csv",  "comment_chunks_subjectivity.csv"),
]

BATCH_SIZE = 1000


def log(line: str = "") -> None:
    """Print to stdout and append to the shared performance report."""
    print(line)
    with open(REPORT_PATH, "a", encoding="utf-8") as _f:
        _f.write(line + "\n")


# 1. LOAD MODEL
if not os.path.exists(MODEL_PATH):
    raise FileNotFoundError(
        f"Model not found at {MODEL_PATH}\n"
        "Run the notebook first to train and save the model."
    )

print(f"Loading model from {MODEL_PATH}…")
model = joblib.load(MODEL_PATH)


def predict_subjectivity(data_path: str, output_path: str) -> dict:
    print(f"\n--- {os.path.basename(data_path)} ---")
    df = pd.read_csv(data_path)
    n = len(df)
    print(f"  Total records : {n:,}")

    texts = df["chunk_text"].fillna("").astype(str).values
    preds = []

    print(f"  Predicting in batches of {BATCH_SIZE}…")
    t0 = time.perf_counter()
    for i in range(0, len(texts), BATCH_SIZE):
        batch = texts[i : i + BATCH_SIZE]
        preds.extend(model.predict(batch))
        done = min(i + BATCH_SIZE, len(texts))
        print(f"    {done:>6,} / {n:,}  ({done/n:.0%})", end="\r")
    elapsed = time.perf_counter() - t0

    print()
    df["subjectivity"] = preds

    print("  Prediction distribution:")
    for label, count in df["subjectivity"].value_counts().items():
        print(f"    {label:<14} {count:>6,}  ({count/n:.1%})")

    df.to_csv(output_path, index=False)
    print(f"  Saved → {output_path}")

    rps = n / elapsed if elapsed > 0 else float("inf")
    log(f"\n  [subjectivity-classifier.py] {os.path.basename(data_path)}")
    log(f"    Records classified : {n:,}")
    log(f"    Elapsed time       : {elapsed:.2f}s")
    log(f"    Throughput         : {rps:,.0f} records/s")

    return {"records": n, "elapsed": elapsed}


# 2. RUN ON EACH DATASET
script_start = time.perf_counter()
results = []

for input_name, output_name in DATASETS:
    data_path   = os.path.join(_HERE, input_name)
    output_path = os.path.join(_HERE, output_name)
    if not os.path.exists(data_path):
        print(f"Skipping {input_name} (file not found)")
        continue
    results.append(predict_subjectivity(data_path, output_path))

total_elapsed = time.perf_counter() - script_start
total_records = sum(r["records"] for r in results)

log(f"\n{'='*50}")
log(f"[subjectivity-classifier.py] Overall — {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
log(f"  Total records classified : {total_records:,}")
log(f"  Total elapsed time       : {total_elapsed:.2f}s")
if total_elapsed > 0:
    log(f"  Overall throughput       : {total_records / total_elapsed:,.0f} records/s")
log(f"\nScalability note: TF-IDF + LinearSVC inference is CPU-bound.")
log(f"  Estimated time for 10x dataset (~{total_records*10:,} records): ~{total_elapsed*10:.1f}s")
log(f"{'='*50}")
print("\nDone. ✓")
