import os
from pathlib import Path

BOOKS_DIR = Path(os.getenv("BOOKS_DIR", "./Books"))
DATA_DIR = Path(os.getenv("DATA_DIR", "./data"))
CHROMA_DIR = DATA_DIR / "chroma"
MANIFEST_PATH = DATA_DIR / "manifest.json"

EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "intfloat/multilingual-e5-base")
# Smaller than bge-reranker-v2-m3 (~278M vs ~568M params); set RERANK_MODEL to switch back for more precision.
RERANK_MODEL = os.getenv("RERANK_MODEL", "BAAI/bge-reranker-base")
USE_RERANKER = os.getenv("USE_RERANKER", "true").lower() == "true"
RERANK_CANDIDATES = int(os.getenv("RERANK_CANDIDATES", "12"))  # fused candidates sent to the cross-encoder
RERANK_MAX_LENGTH = int(os.getenv("RERANK_MAX_LENGTH", "320"))  # tokens; chunks are ~250-300
TORCH_THREADS = int(os.getenv("TORCH_THREADS", "0"))  # 0 = torch default

# Bumping this forces a full re-extract + re-embed of every book (use when extraction/chunking changes).
INGEST_VERSION = "2-columns"

CHUNK_SIZE = int(os.getenv("CHUNK_SIZE", "1200"))
CHUNK_OVERLAP = int(os.getenv("CHUNK_OVERLAP", "150"))

CANDIDATES_PER_RETRIEVER = int(os.getenv("CANDIDATES_PER_RETRIEVER", "8"))
DEFAULT_TOP_K = int(os.getenv("DEFAULT_TOP_K", "6"))

# Drop reranked chunks scoring below this (0-1, sigmoid); if nothing is left the API skips the LLM.
MIN_SCORE = float(os.getenv("MIN_SCORE", "0.02"))
# Back-of-book index pages are only looked for in the last fraction of each PDF.
INDEX_TAIL_FRACTION = float(os.getenv("INDEX_TAIL_FRACTION", "0.15"))

COLLECTION = "rpg_books"
