from __future__ import annotations

from typing import TYPE_CHECKING

from ..base import ConditionExpressionBase
from ..helpers import try_parse_bool

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class Substring(ConditionExpressionBase):
    """qti-substring: whether the first string is part of the second."""

    def execute(self, ctx: ProcessingContext) -> bool:
        parsed = try_parse_bool(self.get_attribute_value("case-sensitive"))
        case_sensitive = parsed if parsed is not None else True
        values = [expression.apply(ctx) for expression in self.expressions]
        ctx.log_information(
            "substring check. Values: "
            + ", ".join((v.value if v is not None and v.value is not None else "") for v in values)
        )
        if len(values) != 2:
            ctx.log_error(f"unexpected values to compare: expected: 2, retrieved: {len(values)}")
            return False
        base_value1, base_value2 = values
        if base_value1 is None or base_value2 is None:
            # Deviation from C#: a NULL child throws a NullReferenceException there. NULL is false here.
            ctx.log_information("substring check: one of the values is NULL, so the result is NULL (false).")
            return False
        if base_value1.base_type != "string" or base_value2.base_type != "string":
            ctx.log_error(
                f"substring only supports baseType string: {base_value1.base_type} and "
                f"{base_value2.base_type}. "
                f"Proceeding with type: {base_value2.base_type}"
            )
            return False
        if not base_value1.value or not base_value2.value:
            ctx.log_warning(
                f"substring called with empty value: {base_value1.base_type} and {base_value2.base_type}. "
                f"Proceeding with type: {base_value2.base_type}"
            )
            return False
        value1 = base_value1.value if case_sensitive else base_value1.value.lower()
        value2 = base_value2.value if case_sensitive else base_value2.value.lower()
        return value1 in value2
