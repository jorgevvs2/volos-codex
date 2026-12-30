import re

# Index entries look like "Adaga, 215", "Bola de Fogo (magia), 242": many page numbers and "(magia)"-style tags.
_INDEX_MARKER = re.compile(
    r"\((?:magia|talento|subclasse|característica|propriedade|ação|condição|dialeto|idioma|classe|monstro|item)",
    re.IGNORECASE,
)


def looks_like_index(text: str) -> bool:
    """True for back-of-book index text: dense in page numbers AND type tags, useless as rules context."""
    tokens = re.findall(r"\w+", text)
    if len(tokens) < 20:
        return False
    markers = len(_INDEX_MARKER.findall(text))
    digits = sum(t.isdigit() for t in tokens)
    return markers >= 4 and digits / len(tokens) >= 0.1
