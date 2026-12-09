from __future__ import annotations

from ...model.types import BaseValue
from ...numbers import js_trim


def trim(values: list[BaseValue | None]) -> BaseValue | None:
    """Trim: the first value without surrounding white space."""
    value = values[0] if values else None
    if value is not None and value.value is not None:
        value.value = js_trim(value.value)
    return value
