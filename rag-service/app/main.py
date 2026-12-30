import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from . import config
from .ingest import ingest
from .retrieve import clear_cache, search, warmup
from .store import chunk_count

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("rag")

_state = {"ready": False, "ingest": {}}


def _warmup_safe():
    clear_cache()
    try:
        warmup()
    except Exception:
        log.exception("Warm-up failed; first search will be slow")


async def _startup_ingest():
    try:
        if config.TORCH_THREADS > 0:
            import torch

            torch.set_num_threads(config.TORCH_THREADS)
        _state["ingest"] = await asyncio.to_thread(ingest)
        await asyncio.to_thread(_warmup_safe)
        _state["ready"] = True
        log.info("Startup ingest done: %s", _state["ingest"])
    except Exception:
        log.exception("Startup ingest failed")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Unchanged PDFs are skipped via the hash manifest, so restarts don't re-embed.
    task = asyncio.create_task(_startup_ingest())
    yield
    task.cancel()


app = FastAPI(title="Volos Codex RAG", lifespan=lifespan)


class SearchRequest(BaseModel):
    query: str
    system: str
    k: int | None = None


class Chunk(BaseModel):
    text: str
    book: str | None
    page: int | None
    section: str | None
    score: float


@app.get("/health")
def health():
    return {"ready": _state["ready"], "books": _state["ingest"], "chunks": chunk_count()}


@app.post("/ingest")
async def ingest_endpoint(force: bool = False):
    result = await asyncio.to_thread(ingest, force)
    await asyncio.to_thread(_warmup_safe)
    _state["ingest"], _state["ready"] = result, True
    return result


@app.post("/search", response_model=list[Chunk])
async def search_endpoint(req: SearchRequest):
    if not req.query.strip():
        return []
    if not _state["ready"]:
        raise HTTPException(status_code=503, detail="Index is still being built")
    results = await asyncio.to_thread(search, req.query, req.system, req.k)

    lines = [
        f"  #{i} score={r['score']:.4f} {r['book']} p.{r['page']} [{r['section'] or '-'}] ({len(r['text'])} chars)\n"
        f"     {r['text'][:300]!r}"
        for i, r in enumerate(results, 1)
    ]
    log.info(
        "RAG SEARCH query=%r system=%s k=%s -> %d chunks\n%s",
        req.query, req.system, req.k, len(results), "\n".join(lines) or "  (no results)",
    )
    return results
