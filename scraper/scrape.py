#
# SC4021
# dev.to Scraper
# dev.to Huggingface Dataset Builder
# Builds Dataset with dev.to scraper & uploads the results to Huggingface Hub

from pathlib import Path
import sys, os, subprocess
from huggingface_hub import HfApi

SCRAPER_PATH = (Path(__file__).parent / "devto").resolve()
DATASET_PATH = SCRAPER_PATH / "out.json"
REPO_ID = "mrzzy/ntu-sc4021-dataset"
N_SAMPLES = 1500


if __name__ == "__main__":
    if not DATASET_PATH.exists():
        print(f"Scraping data with dev.to scraper: path={DATASET_PATH}")
        subprocess.run(
            [
                "cargo",
                "run",
                "--release",
                "--",
                "-n",
                str(N_SAMPLES),
                "-o",
                str(DATASET_PATH),
            ],
            cwd=str(SCRAPER_PATH),
            check=True,
        )
    else:
        print(f"Dataset already exists: path='{DATASET_PATH}'")

    # upload dataset to hugging face
    if not os.environ.get("HF_TOKEN"):
        print("Error: HF_TOKEN environment variable not set.")
        sys.exit(1)
    hf = HfApi(token=os.environ["HF_TOKEN"])

    print(
        f"Uploading dataset to Huggingface: path='{str(DATASET_PATH)}' repo_id='{REPO_ID}'"
    )
    hf.create_repo(repo_id=REPO_ID, exist_ok=True, repo_type="dataset")
    hf.upload_file(
        path_or_fileobj=str(DATASET_PATH),
        path_in_repo="out.json",
        repo_id=REPO_ID,
        repo_type="dataset",
    )
