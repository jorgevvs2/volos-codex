"""Mirror of VolosCodex.Domain.RpgSystem and BookSearchService.DetermineSystemFromFileName."""
from typing import Optional

# Names must match the C# enum (serialized as strings by the .NET client).
DND2024 = "DnD2024"
DND5 = "DnD5"
DAGGERHEART = "Daggerheart"
REINOS_DE_FERRO = "ReinosDeFerro"


def system_from_filename(file_name: str) -> Optional[str]:
    name = file_name.lower()
    if "dnd2024" in name or name.startswith("dnd24"):
        return DND2024
    if "dnd5e" in name or "dnd5" in name:
        return DND5
    if "daggerheart" in name or name.startswith("dh"):
        return DAGGERHEART
    if "reinos" in name or "ironkingdoms" in name or name.startswith("ik"):
        return REINOS_DE_FERRO
    return None
