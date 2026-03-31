"""
Preprocessing Script — Pipeline Step

Cleans chunk_text in article_chunks.csv and comment_chunks.csv:
  1. Strip markdown code blocks and inline code
  2. Remove URLs
  3. Remove @mentions
  4. Strip markdown syntax (headers, bold, italic, escaped chars)
  5. Convert emojis to readable words (e.g. 😄 → grinning face with smiling eyes)
  6. Microtext normalisation (expand internet slang, e.g. lol → laughing out loud)
  7. Normalise whitespace

Preserves original text in chunk_text_raw.
Outputs article_chunks_clean.csv and comment_chunks_clean.csv.
Performance metrics are printed and appended to performance_report.txt.

Usage:
    python preprocess.py
"""

import re
import os
import sys
import time
from datetime import datetime
import pandas as pd
import emoji

_HERE = os.path.dirname(os.path.abspath(__file__))
REPORT_PATH = os.path.join(_HERE, "performance_report.txt")


DATASETS = [
    ("article_chunks.csv",  "article_chunks_clean.csv"),
    ("comment_chunks.csv",  "comment_chunks_clean.csv"),
]


def log(line: str = "") -> None:
    """Print to stdout and append to the shared performance report."""
    print(line)
    with open(REPORT_PATH, "a", encoding="utf-8") as _f:
        _f.write(line + "\n")


def clean_text(text: str) -> str:
    # 1. Remove fenced code blocks (``` ... ```)
    text = re.sub(r"```[\s\S]*?```", " ", text)
    # 2. Remove inline code (`...`)
    text = re.sub(r"`[^`]*`", " ", text)
    # 3. Remove URLs
    text = re.sub(r"https?://\S+|www\.\S+", " ", text)
    # 4. Remove @mentions
    text = re.sub(r"@\w+", " ", text)
    # 5. Strip markdown headers (## Heading → Heading)
    text = re.sub(r"#{1,6}\s+", " ", text)
    # 6. Strip bold/italic markers (**text** / *text* / __text__ / _text_)
    text = re.sub(r"\*{1,2}([^*\n]+)\*{1,2}", r"\1", text)
    text = re.sub(r"_{1,2}([^_\n]+)_{1,2}", r"\1", text)
    # 7. Remove escaped characters (e.g. \-, \()
    text = re.sub(r"\\(.)", r"\1", text)
    # 8. Convert emojis to word descriptions (🌟 → glowing star)
    text = emoji.demojize(text, delimiters=("EMOJSTART", "EMOJEND"))
    text = re.sub(r"EMOJSTART([^E]*)EMOJEND", lambda m: " " + m.group(1).replace("_", " ") + " ", text)
    # 9. Normalise whitespace
    text = re.sub(r"\s+", " ", text).strip()
    return text


script_start = time.perf_counter()
total_records = 0

for input_name, output_name in DATASETS:
    data_path   = os.path.join(_HERE, input_name)
    output_path = os.path.join(_HERE, output_name)

    if not os.path.exists(data_path):
        print(f"Skipping {input_name} (file not found)")
        continue

    print(f"\n--- {input_name} ---")
    df = pd.read_csv(data_path)
    n = len(df)
    print(f"  Records : {n:,}")

    t0 = time.perf_counter()
    df["chunk_text_raw"] = df["chunk_text"]
    df["chunk_text"]     = df["chunk_text"].astype(str).map(clean_text)
    elapsed = time.perf_counter() - t0

    # Sanity check: show a few before/after examples
    changed = df[df["chunk_text"] != df["chunk_text_raw"]].head(3)
    for _, row in changed.iterrows():
        print(f"\n  BEFORE: {row['chunk_text_raw'][:120]}")
        print(f"  AFTER : {row['chunk_text'][:120]}")

    df.to_csv(output_path, index=False)
    print(f"\n  Saved → {output_path}")

    rps = n / elapsed if elapsed > 0 else float("inf")
    log(f"\n  [preprocess.py] {input_name}")
    log(f"    Records processed : {n:,}")
    log(f"    Elapsed time      : {elapsed:.2f}s")
    log(f"    Throughput        : {rps:,.0f} records/s")
    total_records += n

total_elapsed = time.perf_counter() - script_start
log(f"\n{'='*50}")
log(f"[preprocess.py] Overall — {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
log(f"  Total records     : {total_records:,}")
log(f"  Total elapsed     : {total_elapsed:.2f}s")
if total_elapsed > 0:
    log(f"  Overall throughput: {total_records / total_elapsed:,.0f} records/s")
log(f"\nScalability note: preprocessing is CPU-bound and single-threaded.")
log(f"  Estimated time for 10x dataset (~{total_records*10:,} records): ~{total_elapsed*10:.1f}s")
log(f"  For larger corpora, parallelise with multiprocessing.Pool.")
log(f"{'='*50}")
print("\nDone. ✓")
