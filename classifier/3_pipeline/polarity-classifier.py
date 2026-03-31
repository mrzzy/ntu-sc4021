"""
Polarity Classifier — Pipeline Script

Uses zero-shot classification (facebook/bart-large-mnli) to predict polarity
(positive / negative) for opinionated chunks in:
  - article_chunks_subjectivity.csv
  - comment_chunks_subjectivity.csv

Polarity is only predicted for rows where subjectivity == 'opinionated'.
Non-opinionated rows are written through with polarity = NaN.

Outputs *_polarity.csv files to the same folder.
Performance metrics are printed and appended to performance_report.txt.

Usage:
    python polarity-classifier.py
"""

import warnings
import os
import time
from datetime import datetime
import pandas as pd
import torch
from tqdm.auto import tqdm
from transformers import pipeline as hf_pipeline
warnings.filterwarnings("ignore")
import logging
logging.getLogger("transformers.pipelines.base").setLevel(logging.ERROR)

_HERE = os.path.dirname(os.path.abspath(__file__))
REPORT_PATH = os.path.join(_HERE, "performance_report.txt")

DATASETS = [
    ("article_chunks_subjectivity.csv",  "article_chunks_polarity.csv"),
    ("comment_chunks_subjectivity.csv",  "comment_chunks_polarity.csv"),
]

BATCH_SIZE       = 16
CANDIDATE_LABELS = ["positive", "negative"]
HYPOTHESIS       = "The sentiment of this text is {}."


def log(line: str = "") -> None:
    """Print to stdout and append to the shared performance report."""
    print(line)
    with open(REPORT_PATH, "a", encoding="utf-8") as _f:
        _f.write(line + "\n")


device_id = 0 if torch.cuda.is_available() else -1
print(f"Using device: {'GPU' if device_id == 0 else 'CPU'}")

print("Loading zero-shot model (facebook/bart-large-mnli)…")
zero_shot = hf_pipeline(
    "zero-shot-classification",
    model="facebook/bart-large-mnli",
    device=device_id,
)


def predict_polarity(data_path: str, output_path: str) -> dict:
    name = os.path.basename(data_path)

    print(f"\n--- {name} ---")
    df = pd.read_csv(data_path)
    n_total = len(df)
    print(f"  Total records     : {n_total:,}")

    opinionated = df["subjectivity"] == "opinionated"
    texts = df.loc[opinionated, "chunk_text"].fillna("").astype(str).tolist()
    indices = df.index[opinionated].tolist()
    n_opinionated = len(texts)
    print(f"  Opinionated rows  : {n_opinionated:,}")

    preds = []
    t0 = time.perf_counter()
    with tqdm(total=n_opinionated, unit="text", desc="  Predicting") as pbar:
        for i in range(0, n_opinionated, BATCH_SIZE):
            batch = texts[i : i + BATCH_SIZE]
            results = zero_shot(
                batch,
                candidate_labels=CANDIDATE_LABELS,
                multi_label=False,
                hypothesis_template=HYPOTHESIS,
            )
            preds.extend(r["labels"][0] for r in results)
            pbar.update(len(batch))
    elapsed = time.perf_counter() - t0

    # Write predictions back to the DataFrame
    df["polarity"] = pd.NA
    for idx, pred in zip(indices, preds):
        df.at[idx, "polarity"] = pred

    print("  Polarity distribution (opinionated rows):")
    vc = df["polarity"].value_counts()
    for label, count in vc.items():
        print(f"    {label:<12} {count:>6,}  ({count/n_opinionated:.1%})")

    df.to_csv(output_path, index=False)
    print(f"  Saved → {output_path}")

    rps = n_opinionated / elapsed if elapsed > 0 else float("inf")
    log(f"\n  [polarity-classifier.py] {name}")
    log(f"    Total records     : {n_total:,}")
    log(f"    Opinionated rows  : {n_opinionated:,}  ({n_opinionated/n_total:.1%} classified)")
    log(f"    Elapsed time      : {elapsed:.2f}s")
    log(f"    Throughput        : {rps:.1f} records/s  (opinionated rows only)")

    return {"total": n_total, "opinionated": n_opinionated, "elapsed": elapsed}


# RUN ON EACH DATASET
script_start = time.perf_counter()
results = []

for input_name, output_name in DATASETS:
    data_path   = os.path.join(_HERE, input_name)
    output_path = os.path.join(_HERE, output_name)
    if not os.path.exists(data_path):
        print(f"Skipping {input_name} (file not found — run subjectivity-classifier.py first)")
        continue
    results.append(predict_polarity(data_path, output_path))

total_elapsed = time.perf_counter() - script_start
total_opinionated = sum(r["opinionated"] for r in results)
total_records = sum(r["total"] for r in results)

device_label = "GPU" if device_id == 0 else "CPU"
log(f"\n{'='*50}")
log(f"[polarity-classifier.py] Overall — {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
log(f"  Total records processed  : {total_records:,}")
log(f"  Opinionated rows scored  : {total_opinionated:,}")
log(f"  Total elapsed time       : {total_elapsed:.2f}s")
if total_elapsed > 0:
    log(f"  Overall throughput       : {total_opinionated / total_elapsed:.1f} records/s")
log(f"\nScalability note: zero-shot inference runs on {device_label} in batches of {BATCH_SIZE}.")
log(f"  Estimated time for 10x opinionated rows (~{total_opinionated*10:,}): ~{total_elapsed*10:.1f}s")
log(f"{'='*50}")
print("\nDone. ✓")
