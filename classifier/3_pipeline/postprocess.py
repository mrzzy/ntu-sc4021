"""
Postprocessing Script — Pipeline Final Step

Joins subjectivity and polarity predictions back onto the original chunk files,
then deletes all intermediate CSVs.

Join keys
---------
  article_chunks  : id        + chunk_index
  comment_chunks  : id_code   + chunk_index

Output
------
  article_chunks_final.csv   — original 20 cols + subjectivity + polarity
  comment_chunks_final.csv   — original 12 cols + subjectivity + polarity

Polarity is NaN for neutral rows (classifier only runs on opinionated chunks).

Usage
-----
  python postprocess.py
"""

import os
import pandas as pd

_HERE = os.path.dirname(os.path.abspath(__file__))


def p(name: str) -> str:
    """Resolve a filename relative to this script's directory."""
    return os.path.join(_HERE, name)


# ── Configuration ─────────────────────────────────────────────────────────────

DATASETS = [
    {
        "original":  "article_chunks.csv",
        "polarity":  "article_chunks_polarity.csv",
        "output":    "article_chunks_final.csv",
        "key":       ["id", "chunk_index"],
    },
    {
        "original":  "comment_chunks.csv",
        "polarity":  "comment_chunks_polarity.csv",
        "output":    "comment_chunks_final.csv",
        "key":       ["id_code", "chunk_index"],
    },
]

# Intermediate files produced by preprocess.py, subjectivity-classifier.py,
# and polarity-classifier.py — all deleted after the final files are written.
INTERMEDIATES = [
    "article_chunks_clean.csv",
    "comment_chunks_clean.csv",
    "article_chunks_subjectivity.csv",
    "comment_chunks_subjectivity.csv",
    "article_chunks_polarity.csv",
    "comment_chunks_polarity.csv",
]


# ── Join and save ─────────────────────────────────────────────────────────────

for cfg in DATASETS:
    print(f"\n--- {cfg['original']} ---")

    original_path = p(cfg["original"])
    polarity_path = p(cfg["polarity"])
    output_path   = p(cfg["output"])
    key           = cfg["key"]

    # Load files
    orig = pd.read_csv(original_path)
    pol  = pd.read_csv(polarity_path)

    # Sanity checks
    assert len(orig) == len(pol), (
        f"Row count mismatch: {cfg['original']} has {len(orig)} rows "
        f"but {cfg['polarity']} has {len(pol)} rows."
    )
    assert orig.duplicated(key).sum() == 0, (
        f"Duplicate keys in {cfg['original']} on {key}."
    )
    assert pol.duplicated(key).sum() == 0, (
        f"Duplicate keys in {cfg['polarity']} on {key}."
    )

    # Left-join subjectivity + polarity onto the original
    final = orig.merge(
        pol[key + ["subjectivity", "polarity"]],
        on=key,
        how="left",
    )

    assert len(final) == len(orig), (
        f"Row count changed after join: expected {len(orig)}, got {len(final)}."
    )

    final.to_csv(output_path, index=False)

    print(f"  Rows           : {len(final):,}")
    print(f"  Columns        : {list(final.columns)}")
    print(f"  subjectivity   : {final['subjectivity'].value_counts().to_dict()}")
    print(f"  polarity       : {final['polarity'].value_counts().to_dict()}")
    print(f"  polarity NaN   : {final['polarity'].isna().sum():,}  (neutral rows, expected)")
    print(f"  Saved -> {output_path}")


# ── Delete intermediates ──────────────────────────────────────────────────────

print("\n--- Cleaning up intermediate files ---")
for name in INTERMEDIATES:
    path = p(name)
    if os.path.exists(path):
        os.remove(path)
        print(f"  Deleted : {name}")
    else:
        print(f"  Skipped : {name}  (not found)")

print("\nDone.")
