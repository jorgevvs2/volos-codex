"""Measure hit@k of the retriever against hand-labelled questions.

Usage (service running, e.g. docker compose up rag-service):
    python eval/run_eval.py --url http://localhost:8000 --k 5

questions.json: [{"question": "...", "system": "DnD2024", "book": "dnd2024.pdf", "pages": [123, 124]}]
A hit = any returned chunk is from `book` and one of the accepted `pages`.
Fill questions.json with ~30 real cases from the PDF (spells, conditions, class features, tables).
"""
import argparse
import json
import time
import urllib.request
from pathlib import Path


def search(url: str, question: str, system: str, k: int) -> list[dict]:
    req = urllib.request.Request(
        f"{url}/search",
        data=json.dumps({"query": question, "system": system, "k": k}).encode(),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.load(r)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://localhost:8000")
    ap.add_argument("--k", type=int, default=5)
    ap.add_argument("--file", default=str(Path(__file__).with_name("questions.json")))
    args = ap.parse_args()

    cases = json.loads(Path(args.file).read_text(encoding="utf-8"))
    hits, latencies = 0, []
    for c in cases:
        t = time.perf_counter()
        results = search(args.url, c["question"], c["system"], args.k)
        latencies.append(time.perf_counter() - t)
        hit = any(r["book"] == c["book"] and r["page"] in c["pages"] for r in results)
        hits += hit
        print(f"{'HIT ' if hit else 'MISS'} {c['question']}")
    n = len(cases)
    print(f"\nhit@{args.k}: {hits}/{n} = {hits / n:.0%}   avg latency {sum(latencies) / n:.2f}s")


if __name__ == "__main__":
    main()
