import logging
import threading
import time
from collections import OrderedDict
from functools import lru_cache

from langchain_core.documents import Document

from . import config
from .store import bm25_search, get_vectorstore
from .textutil import looks_like_index

_RRF_K = 60
_CACHE_MAX = 128
log = logging.getLogger("rag")

_cache: OrderedDict[tuple, list[dict]] = OrderedDict()
_cache_lock = threading.Lock()


def _key(doc: Document) -> tuple:
    m = doc.metadata
    return (m.get("book"), m.get("page"), doc.page_content[:80])


@lru_cache(maxsize=1)
def _reranker():
    from sentence_transformers import CrossEncoder

    return CrossEncoder(config.RERANK_MODEL, max_length=config.RERANK_MAX_LENGTH)


def _rrf(rankings: list[list[Document]]) -> list[Document]:
    """Reciprocal Rank Fusion of vector + BM25 rankings (LangChain EnsembleRetriever's algorithm)."""
    scores: dict[tuple, float] = {}
    by_key: dict[tuple, Document] = {}
    for ranking in rankings:
        for rank, doc in enumerate(ranking):
            k = _key(doc)
            by_key[k] = doc
            scores[k] = scores.get(k, 0.0) + 1.0 / (_RRF_K + rank + 1)
    return [by_key[k] for k in sorted(scores, key=scores.get, reverse=True)]


def clear_cache() -> None:
    with _cache_lock:
        _cache.clear()


def search(query: str, system: str, k: int | None = None) -> list[dict]:
    k = k or config.DEFAULT_TOP_K
    cache_key = (" ".join(query.lower().split()), system, k)

    with _cache_lock:
        if cache_key in _cache:
            _cache.move_to_end(cache_key)
            log.info("RAG CACHE HIT system=%s query=%r", system, query)
            return _cache[cache_key]

    results = _search(query, system, k)

    with _cache_lock:
        _cache[cache_key] = results
        while len(_cache) > _CACHE_MAX:
            _cache.popitem(last=False)
    return results


def _search(query: str, system: str, k: int) -> list[dict]:
    n = config.CANDIDATES_PER_RETRIEVER
    t0 = time.perf_counter()

    vector_docs = get_vectorstore().similarity_search(query, k=n, filter={"system": system})
    t_vector = time.perf_counter()
    keyword_docs = bm25_search(query, system, n)
    t_bm25 = time.perf_counter()
    fused = _rrf([vector_docs, keyword_docs])
    # Back-of-book index chunks match every keyword but carry no rules; drop them before reranking.
    fused_no_index = [d for d in fused if not looks_like_index(d.page_content)]
    if len(fused_no_index) < len(fused):
        log.info("RAG FILTER dropped %d index-like chunks", len(fused) - len(fused_no_index))
    candidates = fused_no_index[: config.RERANK_CANDIDATES]

    t_rerank = t_bm25
    if not candidates:
        results: list[dict] = []
    elif config.USE_RERANKER:
        scores = _reranker().predict(
            [(query, d.page_content) for d in candidates], batch_size=16, show_progress_bar=False
        )
        ranked = sorted(zip(candidates, scores), key=lambda p: p[1], reverse=True)[:k]
        results = [_to_result(d, float(s)) for d, s in ranked if s >= config.MIN_SCORE]
        if len(results) < len(ranked):
            log.info("RAG FILTER dropped %d chunks below MIN_SCORE=%.2f", len(ranked) - len(results), config.MIN_SCORE)
        t_rerank = time.perf_counter()
    else:
        results = [_to_result(d, 0.0) for d in candidates[:k]]

    log.info(
        "RAG RETRIEVAL system=%s vector=%d bm25=%d candidates=%d reranker=%s | "
        "embed+vector=%.0fms bm25=%.0fms rerank=%.0fms total=%.0fms",
        system, len(vector_docs), len(keyword_docs), len(candidates), config.USE_RERANKER,
        (t_vector - t0) * 1000, (t_bm25 - t_vector) * 1000, (t_rerank - t_bm25) * 1000,
        (time.perf_counter() - t0) * 1000,
    )
    return results


def warmup() -> None:
    """Load models and build BM25 for every indexed system so the first user request isn't a cold start."""
    t0 = time.perf_counter()
    metas = get_vectorstore().get(include=["metadatas"])["metadatas"]
    systems = sorted({m["system"] for m in metas if m and m.get("system")})
    for system in systems:
        _search("regras do jogo", system, config.DEFAULT_TOP_K)
    clear_cache()
    log.info("RAG WARMUP done for %s in %.1fs", systems, time.perf_counter() - t0)


def _to_result(doc: Document, score: float) -> dict:
    m = doc.metadata
    return {
        "text": doc.page_content,
        "book": m.get("book"),
        "page": m.get("page"),
        "section": m.get("section") or None,
        "score": score,
    }
