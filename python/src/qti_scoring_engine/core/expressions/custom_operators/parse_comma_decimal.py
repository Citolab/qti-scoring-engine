from __future__ import annotations

from ...model.types import BaseValue


def parse_comma_decimal(values: list[BaseValue | None]) -> BaseValue | None:
    """ParseCommaDecimal: the first value with its decimal commas replaced by points."""
    value = values[0] if values else None
    # Deviation from C#: a value without text was a NullReferenceException; it is returned as is.
    if value is not None and value.value is not None:
        value.value = value.value.replace(",", ".")
    return value
