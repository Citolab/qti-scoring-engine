from __future__ import annotations

import unicodedata

from ...model.types import BaseValue


def to_ascii(values: list[BaseValue | None]) -> BaseValue | None:
    """ToAscii: the first value without diacritics, so 'é' compares as 'e'."""
    value = values[0] if values else None
    if value is not None and value.value is not None:
        value.value = _remove_diacritics(value.value)
    return value


def _remove_diacritics(text: str) -> str:
    normalized_string = unicodedata.normalize("NFD", text)
    # C# (and the TypeScript) look at UTF-16 code units, so a non-spacing mark outside the Basic
    # Multilingual Plane is two surrogates there, neither of which is a mark: it is kept.
    result = "".join(c for c in normalized_string if ord(c) > 0xFFFF or unicodedata.category(c) != "Mn")
    return unicodedata.normalize("NFC", result)
