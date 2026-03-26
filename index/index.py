#
# SC4021
# Index
# Indexing Script
#

import os
import typesense
from pathlib import Path

if __name__ == "__main__":
    client = typesense.Client(
        {
            "nodes": [
                {
                    "host": "index.sc4021.mrzzy.co",
                    "port": "8108",
                    "protocol": "http",
                },  # type: ignore
            ],
            "api_key": os.environ["TYPESENSE_API_KEY"],
            "connection_timeout_seconds": 2,
        }
    )

    # create articles collection if it does not already exist
    collection = "chunks"
    client.collections["chunks"].delete()  # type: ignore
    if collection in client.collections:
        print(f"Collection already exists, skipping load: collection={collection}")
    else:
        schema = {
            "name": collection,
            # only indexed fields are listed in collection schema
            "fields": [
                {"name": "chunk_text", "type": "string"},
                {"name": "subjectivity", "type": "string"},
                {"name": "polarity", "type": "string"},
                {"name": "tag_list", "type": "string[]", "optional": True},
                {"name": "created_at", "type": "int64"},
            ],
            "default_sorting_field": "created_at",
        }
        client.collections.create(schema)  # type: ignore

        # bulk load preprocessed data into typesense
        with (Path("..") / "data" / "load.jsonl").open() as jsonl_file:
            client.collections[collection].documents.import_(
                jsonl_file.read().encode("utf-8")
            )
