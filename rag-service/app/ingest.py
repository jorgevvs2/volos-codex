import hashlib
import json
import logging
from collections import Counter
from pathlib import Path

import pymupdf
from langchain_core.documents import Document
from langchain_text_splitters import MarkdownHeaderTextSplitter, RecursiveCharacterTextSplitter

from . import config
from .store import get_vectorstore, reset_bm25
from .systems import system_from_filename
from .textutil import looks_like_index

log = logging.getLogger("rag.ingest")

_HEADERS = [("#", "h1"), ("##", "h2"), ("###", "h3")]


def _file_hash(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def _load_manifest() -> dict:
    if config.MANIFEST_PATH.exists():
        return json.loads(config.MANIFEST_PATH.read_text(encoding="utf-8"))
    return {}


def _save_manifest(manifest: dict) -> None:
    config.DATA_DIR.mkdir(parents=True, exist_ok=True)
    config.MANIFEST_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")


def _index_pages(path: Path) -> list[int]:
    """1-based pages of the back-of-book index: only the PDF tail is scanned, with fast plain-text extraction."""
    with pymupdf.open(path) as doc:
        total = doc.page_count
        start = int(total * (1 - config.INDEX_TAIL_FRACTION))
        return [i + 1 for i in range(start, total) if looks_like_index(doc[i].get_text())]


def _prune_pages(store, book: str, pages: list[int]) -> None:
    """Remove already-indexed chunks of the given pages (no re-embedding of the rest of the book)."""
    if pages:
        store.delete(where={"$and": [{"book": book}, {"page": {"$in": pages}}]})


def _body_font_size(doc: pymupdf.Document) -> float:
    """Most common span size (by characters) over a sample of pages: the body text size."""
    counts: Counter = Counter()
    for i in range(0, doc.page_count, max(1, doc.page_count // 60)):
        for block in doc[i].get_text("dict")["blocks"]:
            for line in block.get("lines", []):
                for span in line["spans"]:
                    counts[round(span["size"], 1)] += len(span["text"])
    return counts.most_common(1)[0][0] if counts else 9.0


def _heading_level(size: float, body: float) -> int:
    ratio = size / body
    if ratio >= 1.9:
        return 1
    if ratio >= 1.45:
        return 2
    if ratio >= 1.3:
        return 3
    return 0


def _join_lines(lines: list[str]) -> str:
    """Reflow wrapped paragraph lines (re-joining 'desblo-' + 'queie'); keep tables / short lines as separate lines."""
    if not lines:
        return ""
    avg = sum(len(l) for l in lines) / len(lines)
    if avg < 35:  # table cells, stat blocks, lists: keep one line per entry
        return "\n".join(lines)
    out = lines[0]
    for line in lines[1:]:
        if out.endswith("-") and line[:1].islower():
            out = out[:-1] + line
        else:
            out += " " + line
    return out


def _page_markdown(page: pymupdf.Page, body: float) -> str:
    """Page text in the PDF's own reading order (correct for 2-column layouts), headings marked by font size."""
    out: list[str] = []
    prev_heading_level = 0
    for block in page.get_text("dict")["blocks"]:
        if block.get("type") != 0:
            continue
        paragraph: list[str] = []

        def flush():
            if paragraph:
                out.append(_join_lines(paragraph))
                paragraph.clear()

        for line in block["lines"]:
            text = "".join(s["text"] for s in line["spans"]).strip()
            if not text or text.isdigit():  # empty / page numbers
                continue
            level = _heading_level(max(s["size"] for s in line["spans"]), body)
            if level and len(text) <= 80:
                flush()
                if level == prev_heading_level and out and out[-1].startswith("#"):
                    out[-1] += " " + text  # multi-line title
                else:
                    out.append("#" * level + " " + text)
                prev_heading_level = level
            else:
                paragraph.append(text)
                prev_heading_level = 0
        flush()
    return "\n\n".join(out)


def _chunk_pdf(path: Path, system: str, skip_pages: set[int]) -> list[Document]:
    """Column-aware text per page (real page numbers), then header-aware + size-bounded split."""
    header_splitter = MarkdownHeaderTextSplitter(_HEADERS, strip_headers=False)
    size_splitter = RecursiveCharacterTextSplitter(
        chunk_size=config.CHUNK_SIZE,
        chunk_overlap=config.CHUNK_OVERLAP,
        separators=["\n\n", "\n", ". ", " ", ""],
    )

    with pymupdf.open(path) as doc:
        total_pages = doc.page_count
        body = _body_font_size(doc)
        page_texts = [_page_markdown(doc[i], body) for i in range(total_pages)]
    log.info("%s: body font size %.1f", path.name, body)

    chunks: list[Document] = []
    for i, text in enumerate(page_texts):
        text = text.strip()
        if not text:
            continue
        page_number = i + 1  # real PDF page, unaffected by skipped empty pages
        if page_number in skip_pages:
            continue
        for section in header_splitter.split_text(text):
            section_title = " > ".join(
                section.metadata[k] for k in ("h1", "h2", "h3") if k in section.metadata
            )
            for piece in size_splitter.split_text(section.page_content):
                if len(piece.strip()) < 40:
                    continue
                chunks.append(
                    Document(
                        page_content=piece,
                        metadata={
                            "system": system,
                            "book": path.name,
                            "page": page_number,
                            "section": section_title,
                        },
                    )
                )
    log.info("%s: %d pages -> %d chunks", path.name, total_pages, len(chunks))
    return chunks


def ingest(force: bool = False) -> dict:
    """Index new/changed PDFs, drop chunks of changed ones. Idempotent via file-hash manifest."""
    manifest = _load_manifest()
    store = get_vectorstore()
    result: dict = {}

    for path in sorted(config.BOOKS_DIR.glob("*.pdf")):
        system = system_from_filename(path.name)
        if system is None:
            log.warning("Unknown system for %s, skipping", path.name)
            result[path.name] = "skipped (unknown system)"
            continue

        digest = _file_hash(path)
        index_pages = _index_pages(path)
        entry = manifest.get(path.name, {})
        if not force and entry.get("hash") == digest and entry.get("version") == config.INGEST_VERSION:
            if entry.get("index_pages") != index_pages:
                # Already indexed before index-page filtering existed: just prune those pages.
                _prune_pages(store, path.name, index_pages)
                manifest[path.name] = {**entry, "index_pages": index_pages}
                log.info("%s: pruned index pages %s", path.name, index_pages)
            result[path.name] = "unchanged"
            continue

        # Resumable: ids are deterministic per file version, so an interrupted run (container restart)
        # keeps the chunks already embedded and only embeds the missing ones.
        # The extraction version is part of the id: bumping it makes every old chunk stale and re-embeds the book.
        prefix = f"{path.name}:{digest[:12]}:v{config.INGEST_VERSION}:"
        if force:
            store.delete(where={"book": path.name})
        existing = set(store.get(where={"book": path.name}, include=[])["ids"])
        stale = [i for i in existing if not i.startswith(prefix)]
        if stale:
            store.delete(ids=stale)  # chunks from an older version of this file

        _prune_pages(store, path.name, index_pages)  # leftovers from an interrupted earlier run
        existing = set(store.get(where={"book": path.name}, include=[])["ids"])
        done = {i for i in existing if i.startswith(prefix)}

        chunks = _chunk_pdf(path, system, set(index_pages))
        ids = [f"{prefix}{n}" for n in range(len(chunks))]
        todo = [(i, c) for i, c in zip(ids, chunks) if i not in done]
        log.info("%s: %d chunks total, %d already embedded, %d to embed", path.name, len(chunks), len(done), len(todo))
        for start in range(0, len(todo), 128):
            batch = todo[start : start + 128]
            store.add_documents([c for _, c in batch], ids=[i for i, _ in batch])
            log.info("%s: embedded %d/%d chunks", path.name, len(done) + start + len(batch), len(chunks))
        manifest[path.name] = {
            "hash": digest,
            "version": config.INGEST_VERSION,
            "chunks": len(chunks),
            "system": system,
            "index_pages": index_pages,
        }
        result[path.name] = f"indexed {len(chunks)} chunks"

    _save_manifest(manifest)
    reset_bm25()
    return result
