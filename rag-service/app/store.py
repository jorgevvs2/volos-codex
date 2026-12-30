import threading
from functools import lru_cache

from chromadb.config import Settings
from langchain_chroma import Chroma
from langchain_core.documents import Document
from langchain_huggingface import HuggingFaceEmbeddings

from . import config


class E5Embeddings(HuggingFaceEmbeddings):
    """e5 models need 'query: ' / 'passage: ' prefixes to reach their quality."""

    def embed_documents(self, texts):
        return super().embed_documents([f"passage: {t}" for t in texts])

    def embed_query(self, text):
        # Not super().embed_query: it calls self.embed_documents, which would add "passage: " on top.
        return super().embed_documents([f"query: {text}"])[0]


@lru_cache(maxsize=1)
def get_embeddings():
    kwargs = dict(
        model_name=config.EMBEDDING_MODEL,
        encode_kwargs={"normalize_embeddings": True},
    )
    if "e5" in config.EMBEDDING_MODEL.lower():
        return E5Embeddings(**kwargs)
    return HuggingFaceEmbeddings(**kwargs)


_store_lock = threading.Lock()
_store: Chroma | None = None


def get_vectorstore() -> Chroma:
    # lru_cache is not thread-safe: concurrent first calls (startup ingest + request) both
    # tried to create the collection and raised UniqueConstraintError.
    global _store
    if _store is None:
        with _store_lock:
            if _store is None:
                config.CHROMA_DIR.mkdir(parents=True, exist_ok=True)
                _store = Chroma(
                    collection_name=config.COLLECTION,
                    embedding_function=get_embeddings(),
                    persist_directory=str(config.CHROMA_DIR),
                    collection_metadata={"hnsw:space": "cosine"},
                    client_settings=Settings(anonymized_telemetry=False, is_persistent=True,
                                             persist_directory=str(config.CHROMA_DIR)),
                )
    return _store


def store_ready() -> bool:
    return _store is not None


def chunk_count() -> int:
    return _store._collection.count() if _store is not None else 0


# ---- BM25 over the persisted chunks, built lazily and cached per system ----
_bm25_cache: dict[str, tuple[list[Document], object]] = {}


def reset_bm25() -> None:
    _bm25_cache.clear()


def _tokenize(text: str) -> list[str]:
    import re

    return re.findall(r"\w+", text.lower())


def get_bm25(system: str):
    if system not in _bm25_cache:
        from rank_bm25 import BM25Okapi

        raw = get_vectorstore().get(where={"system": system}, include=["documents", "metadatas"])
        docs = [
            Document(page_content=t, metadata=m)
            for t, m in zip(raw["documents"], raw["metadatas"])
        ]
        bm25 = BM25Okapi([_tokenize(d.page_content) for d in docs]) if docs else None
        _bm25_cache[system] = (docs, bm25)
    return _bm25_cache[system]


def bm25_search(query: str, system: str, k: int) -> list[Document]:
    docs, bm25 = get_bm25(system)
    if not bm25:
        return []
    scores = bm25.get_scores(_tokenize(query))
    ranked = sorted(range(len(docs)), key=lambda i: scores[i], reverse=True)[:k]
    return [docs[i] for i in ranked if scores[i] > 0]
