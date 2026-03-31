# Classifier

Sentiment analysis pipeline for dev.to articles and comments.
Classifies each text chunk in two stages: **subjectivity** (neutral vs opinionated),
then **polarity** (positive vs negative) for opinionated chunks only.

---

## Folder Structure

```
classifier/
├── 0_dataprep/                   # Data preparation for the notebooks
├── 1_subjectivity-classifier/    # Subjectivity classifier — notebook development
├── 2_polarity-classifier/        # Polarity classifier — notebook development
├── 3_pipeline/                   # Production pipeline scripts
└── microtext.py                  # Internet slang dictionary (shared utility)
```

---

## 0_dataprep/

Contains the labelled datasets and notebooks used for annotation analysis and
data preparation before model training.

| File | Description |
|------|-------------|
| `subjectivity.csv` | Labelled chunks used to train/evaluate the subjectivity classifier |
| `polarity.csv` | Labelled opinionated chunks used to train/evaluate the polarity classifier |
| `Info retri labelling - comment_chunks.csv` | Raw annotation sheet for comment chunks |
| `dataprep.ipynb` | Prepares the labelled CSVs from raw annotation data |
| `inter-annotator-agreement.ipynb` | Computes inter-annotator agreement statistics |

---

## 1_subjectivity-classifier/

Jupyter notebook for **exploring, training, and evaluating** the subjectivity
classifier before productionalising it into a pipeline script.

**What it does:**
- Evaluates TF-IDF + Logistic Regression and TF-IDF + LinearSVC against a
  zero-shot BART baseline (`facebook/bart-large-mnli`)
- Runs a preprocessing ablation across three conditions:
  raw text, basic-clean text, and microtext-normalised text
- Saves the best-performing model to `subjectivity_model.joblib`

**Best model:** TF-IDF + LinearSVC (basic clean) — macro-F1 **0.7050**

| Model | Macro-F1 |
|-------|----------|
| TF-IDF + LinearSVC (basic clean) | 0.7050 |
| TF-IDF + LinearSVC (baseline)    | 0.7006 |
| TF-IDF + LinearSVC (microtext)   | 0.6935 |
| Zero-shot BART                   | 0.3720 |

The saved `subjectivity_model.joblib` is loaded by the pipeline at inference time.

---

## 2_polarity-classifier/

Jupyter notebook for **exploring and evaluating** polarity classification approaches
before productionalising them.

**What it does:**
- Evaluates three approaches: TF-IDF + LR/LinearSVC, zero-shot BART
  (`facebook/bart-large-mnli`), and SenticNet lexicon-based scoring
- Runs a preprocessing ablation (baseline vs basic-clean text)
- Section 10 adds an enhancement: a hybrid rule-based correction layer

**Best model:** Zero-shot BART — macro-F1 **0.8471** (used in the pipeline)

| Model | Macro-F1 |
|-------|----------|
| Zero-shot BART               | 0.8471 |
| TF-IDF + LinearSVC (cleaned) | 0.7297 |
| TF-IDF + LR (baseline)       | 0.7152 |
| SenticNet (threshold=0.20)   | 0.6251 |

### Enhancement — Hybrid Rule-Based Correction Layer (Section 10)

A lightweight symbolic correction layer is applied on top of BART's predictions
to explore whether explicit linguistic rules improve results. This makes it a
**hybrid (symbolic × subsymbolic) system**: BART provides the subsymbolic neural
prediction; hand-crafted rules selectively override it.

**Two rule modules:**

| Module | Mechanism |
|--------|-----------|
| Negation / Intensifier | Flips polarity when a negation token (`not`, `never`, ...) precedes a known sentiment word; reinforces it when an intensifier (`very`, `extremely`, ...) does |
| Contrast | Splits text on discourse markers (`but`, `however`, `though`, ...) and prefers the sentiment of the last clause |

**Ablation results** (all variants vs BART baseline on the held-out test set):

| Variant | Macro-F1 | Δ |
|---------|----------|---|
| Baseline (zero-shot only)        | 0.8473 | 0.8471 |
| Baseline + Negation/Intensifier  | 0.8321 | 0.8318 |
| Baseline + Contrast              | 0.8473 | 0.8466 |
| Baseline + Both                  | 0.8321 | 0.8313 |

**Why it did not help:**

The rule layer is unlikely to improve on a strong BART baseline for several
structural reasons:

1. **BART already handles these patterns.** Transformers are pre-trained on
   billions of tokens and have seen "not good", "very bad", "X but Y" countless
   times. The attention mechanism captures negation and contrast through context
   without needing explicit rules.

2. **Almost no room to improve.** BART leaves only 20 errors on 131 test samples.
   Each wrong rule-fire on a *correctly classified* sample costs as much as fixing
   an error, so the rules must be very precise to produce a net gain.

3. **Domain mismatch.** The corpus is technical writing about programming and LLMs.
   Words like `error`, `bug`, `fail`, and `issue` appear in neutral factual
   descriptions ("the error message is clear"), and positive architectural words
   like `clean` or `simple` do not always signal positive sentiment.

4. **Rules lack scope.** The fixed 3-token negation window cannot handle
   long-distance negation or double negation, and the last-clause contrast
   heuristic fails when the post-contrast clause contains no lexicon words.

The hybrid therefore acts as an **ablation probe** — its small or negative Δ
confirms that BART's residual errors are complex, contextual failures that go
beyond simple lexical patterns.

---

## 3_pipeline/

Production scripts that run the full classification pipeline end-to-end.

### Inputs

| File | Rows | Description |
|------|------|-------------|
| `article_chunks.csv` | 52,961 | Article chunks from dev.to scraper |
| `comment_chunks.csv` | 4,414 | Comment chunks from dev.to scraper |

Both files must be present in this folder before running the pipeline.

### Pipeline Flow

```
article_chunks.csv          comment_chunks.csv
comment_chunks.csv          (same files)
        |                           |
        v                           v
  preprocess.py   ─────────────────────────────────────────────────
        |         Cleans chunk_text (strips code, URLs, markdown,
        |         emojis, normalises whitespace).
        |         Saves original text as chunk_text_raw.
        v
  article_chunks_clean.csv      comment_chunks_clean.csv
        |                               |
        v                               v
  subjectivity-classifier.py  ───────────────────────────────────────
        |         Loads subjectivity_model.joblib (TF-IDF + LinearSVC).
        |         Predicts neutral / opinionated for every row.
        v
  article_chunks_subjectivity.csv   comment_chunks_subjectivity.csv
        |                                       |
        v                                       v
  polarity-classifier.py  ───────────────────────────────────────────
        |         Loads facebook/bart-large-mnli (zero-shot).
        |         Predicts positive / negative ONLY for opinionated rows.
        |         Neutral rows pass through with polarity = NaN.
        v
  article_chunks_polarity.csv   comment_chunks_polarity.csv
        |                               |
        v                               v
  postprocess.py  ───────────────────────────────────────────────────
        |         Joins subjectivity + polarity back onto the originals.
        |         Deletes all intermediate CSVs.
        v
  article_chunks_final.csv      comment_chunks_final.csv
```

### Intermediate Files

These files are created during the pipeline and **deleted by `postprocess.py`**
once the final output has been written. They should not be committed to version
control.

| File | Produced by | Added columns |
|------|-------------|---------------|
| `article_chunks_clean.csv` | `preprocess.py` | `chunk_text_raw` |
| `comment_chunks_clean.csv` | `preprocess.py` | `chunk_text_raw` |
| `article_chunks_subjectivity.csv` | `subjectivity-classifier.py` | `subjectivity` |
| `comment_chunks_subjectivity.csv` | `subjectivity-classifier.py` | `subjectivity` |
| `article_chunks_polarity.csv` | `polarity-classifier.py` | `polarity` |
| `comment_chunks_polarity.csv` | `polarity-classifier.py` | `polarity` |

### Final Output

| File | Rows | Columns added to original |
|------|------|--------------------------|
| `article_chunks_final.csv` | 52,961 | `subjectivity`, `polarity` |
| `comment_chunks_final.csv` | 4,414 | `subjectivity`, `polarity` |

`polarity` is `NaN` for neutral rows — only opinionated chunks are scored
(6,656 / 52,961 articles; 810 / 4,414 comments).

### Running the Pipeline

Run the four scripts in order from inside `3_pipeline/`:

```bash
cd classifier/3_pipeline

python preprocess.py
python subjectivity-classifier.py
python polarity-classifier.py
python postprocess.py
```

> `subjectivity-classifier.py` requires `../1_subjectivity-classifier/subjectivity_model.joblib`.
> Run the subjectivity notebook first if the model file is missing.

### Performance (from `performance_report.txt`)

| Step | Records | Time | Throughput |
|------|---------|------|------------|
| `preprocess.py` | 57,375 | 13.3 s | ~4,300 rec/s |
| `subjectivity-classifier.py` | 57,375 | 4.6 s | ~12,600 rec/s |
| `polarity-classifier.py` | 7,466 opinionated | 736 s | ~10 rec/s (GPU) |
| `postprocess.py` | 57,375 | < 1 s | — |

The polarity step dominates runtime due to neural inference.
GPU is strongly recommended; CPU inference would be ~10x slower.

---

## microtext.py

A shared Python dictionary (`microtext`) mapping **1,705 internet slang tokens**
to their expanded forms and a polarity hint.

```python
microtext["lol"]   = ["laughing_out_loud", "positive"]
microtext["omg"]   = ["oh_my_god",         "neutral"]
microtext["gud"]   = ["good",              "positive"]
microtext["awk"]   = ["awkward",           "negative"]
```

Each entry is `token → [expansion, polarity_hint]`. The expansion uses
underscores as word separators; the classifier strips these into spaces at
lookup time.

**Source:** [SenticNet microtext normalisation dictionary](https://github.com/SenticNet/microtext-normalization)

**Used by:** `preprocess.py` (pipeline step 1) and the subjectivity/polarity
notebooks for the microtext-clean ablation condition.

**Effect on the pipeline:** 48% of chunk texts are modified by at least one
microtext expansion. The preprocessing ablation in the subjectivity notebook
showed a small **negative** effect on TF-IDF+LinearSVC (macro-F1 dropped from
0.7050 to 0.6935), suggesting the expansions introduce noise on technical text
where slang tokens overlap with domain vocabulary.
