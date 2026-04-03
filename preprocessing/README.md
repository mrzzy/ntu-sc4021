## Pipeline Overview

### Step 1 — Filtering & Flattening

| Step | Description | Output |
|------|-------------|--------|
| **1.1 AI/LLM Filtering** | Keeps only rows whose `query` matches AI/LLM-related keywords (e.g. `llm`, `ai`, `chatgpt`, `copilot`). Reduces dataset from 1,454 → **881 rows**. | Filtered DataFrame |
| **1.2 Flatten Articles** | Expands the nested `article` dict into 19 flat columns (title, description, body_markdown, tags, author info, etc.). | `articles.parquet` |
| **1.3 Flatten Comments** | Explodes and flattens the nested `comments` list — one row per comment — retaining commenter metadata and linkage to parent article. | `comments.parquet` |

### Step 2 — Chunking & Cleaning

| Step | Description | Output |
|------|-------------|--------|
| **2.1 HTML/Markdown → Chunks** | Splits article `body_markdown` on blank lines; splits comment `body_html` by `<p>`, `<li>`, `<h2–4>`, `<blockquote>` tags. Cleans each chunk (strips code blocks, markdown syntax, HTML tags, links). Minimum chunk length: 20 characters. | `article_chunks_df`, `comment_chunks_df` |
| **2.2 Export** | Saves final chunk DataFrames to both Parquet and CSV. Runs sanity checks (no nulls, no blank chunks). | `article_chunks.parquet/.csv`, `comment_chunks.parquet/.csv` |

---
