from __future__ import annotations

from typing import TYPE_CHECKING

from ...numbers import try_parse_float
from ...processing.context import js_str
from ..base import ConditionExpressionBase

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class Gte(ConditionExpressionBase):
    """qti-gte: whether the first value is greater than or equal to the second. Compared as float."""

    def execute(self, ctx: ProcessingContext) -> bool:
        values = [expression.apply(ctx) for expression in self.expressions]
        if len(values) == 2 and any(v is None or v.value is None for v in values):
            # a comparison with NULL is NULL, and NULL is false in a condition: for instance a field
            # of a record response that the candidate did not give.
            ctx.log_information("gte check: one of the values is NULL, so the result is NULL (false).")
            return False
        # Deviation from C#: a NULL child among more or fewer than two would throw there; here it
        # logs as empty.
        ctx.log_information(
            "gte check. Values: "
            + ", ".join((v.value if v is not None and v.value is not None else "") for v in values)
        )
        if len(values) != 2:
            ctx.log_error(f"unexpected values to compare: expected: 2, retrieved: {len(values)}")
            return False
        value1 = values[0]
        value2 = values[1]
        assert value1 is not None and value2 is not None
        if value1.base_type != value2.base_type:
            ctx.log_warning(
                f"baseType response and outcome does not match: {value1.base_type} and {value2.base_type}. "
                f"Proceeding with type: {value2.base_type}"
            )
        if value1.base_type == "integer" or value1.base_type == "float":
            number1 = try_parse_float(value1.value)
            number2 = try_parse_float(value2.value)
            if number1 is not None and number2 is not None:
                return number1 >= number2
            ctx.log_error(
                f"value cannot be casted to numeric value in gte operator: {js_str(value1.value)}, "
                f"{js_str(value2.value)}"
            )
        else:
            ctx.log_error("values other than float and int cannot be used in gte operator.")
        return False
