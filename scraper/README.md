# ntu-sc4021-dataset

Data scraped from [dev.to](https://dev.to/) for the NTU SC4021 Information Retrieval course.

## Usage

Load the dataset using the Hugging Face datasets library:

```python
from datasets import load_dataset

dataset = load_dataset("mrzzy/ntu-sc4021-dataset")
```

## Running the Scraper

### Prerequisites

- Docker and Docker Compose installed
- Rust (cargo) installed
- Python 3.11+
- Python virtual environment

### Setup

1. Create and activate Python virtual environment:
```bash
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
```

2. Install Python dependencies:
```bash
pip install -r requirements.txt
```

3. Set up SearXNG:
```bash
# Copy and configure SearXNG settings
cp searxng/settings.yml.example searxng/settings.yml
# Edit searxng/settings.yml as needed

# Start SearXNG with Docker Compose
docker-compose up -d
```

4. Configure environment variables (create .env file):
```bash
SEARXNG_SECRET=your_secret_here
SEARXNG_HOSTNAME=localhost
HF_TOKEN=your_huggingface_token_here
```

### Running the Rust Scraper Directly

The Rust scraper can be run standalone:

```bash
cd devto
cargo run --release -- -n 1500 -o ../out.json
```

CLI options:
- `-n, --n-samples`: Number of articles to scrape (default: 10000)
- `-o, --output`: Output path for the dataset (default: out.json)
- `--devto-api`: dev.to API base URL (default: https://dev.to/api)
- `--seaxng-api`: SearXNG API base URL (default: http://localhost:8080)
- `--min-score`: Minimum SearXNG result score threshold (default: 0.0)

### Running the Full Pipeline

Run the complete scraping and upload pipeline:

```bash
python scrape.py
```

This will:
1. Run the Rust scraper to collect dev.to articles via SearXNG
2. Upload the dataset to Hugging Face Hub

### Troubleshooting

- Ensure SearXNG is running: `docker-compose ps`
- Check SearXNG is accessible: `curl http://localhost:8080/search?q=test`
- Verify Rust toolchain: `cargo --version`
- Check Python dependencies: `pip list`
