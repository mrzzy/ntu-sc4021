import os
import asyncio
import httpx
import time

# Typesense configuration
TYPESENSE_HOST = "http://index.sc4021.mrzzy.co:8108"
TYPESENSE_COLLECTION = "chunks"
API_KEY = os.environ.get("TYPESENSE_API_KEY")

if API_KEY is None:
    raise ValueError("TYPESENSE_API_KEY environment variable is not set")

HEADERS = {
    "X-TYPESENSE-API-KEY": API_KEY,
    "Content-Type": "application/json",
}

queries = [
    "developer enthusiasm LLM tools",
    "software engineer satisfaction AI assistants",
    "positive experiences LLM coding tools",
    "benefits perceived AI-assisted programming",
    "developer concerns LLM adoption",
    "software engineer skepticism AI coding tools",
    "risks of LLM in programming",
    "LLM adoption challenges software engineers",
    "LLM software engineering workflow",
    "AI coding tools best practices",
    "AI-assisted software development techniques",
    "LLM code generation guidelines",
    "AI impact productivity software development",
    "LLM adoption metrics software engineers",
    "benefits of AI programming",
    "LLM software engineer survey results",
]


async def run_query(client, query, collection, iterations=30):
    latencies = []
    for _ in range(iterations):
        start = time.time()
        response = await client.get(
            f"{TYPESENSE_HOST}/collections/{collection}/documents/search",
            headers=HEADERS,
            params={"q": query, "query_by": "chunk_text"},
        )
        elapsed = time.time() - start
        latencies.append(elapsed)
        if response.status_code != 200:
            print(f"Warning: query '{query}' returned {response.status_code}")
    avg_latency = sum(latencies) / iterations
    return query, avg_latency, latencies


async def main():
    async with httpx.AsyncClient(timeout=30.0) as client:
        tasks = [run_query(client, q, TYPESENSE_COLLECTION) for q in queries]
        results = await asyncio.gather(*tasks)

    for query, avg_latency, latencies in results:
        print(f"Query: '{query}'")
        print(f"  Average latency: {avg_latency*1000:.2f} ms")
        print(f"  Individual latencies: {[f'{l*1000:.2f} ms' for l in latencies]}")
        print("-" * 60)
    print(
        "Average latency across all queries: {:.2f} ms".format(
            sum(avg for _, avg, _ in results) / len(results) * 1000
        )
    )


if __name__ == "__main__":
    asyncio.run(main())
