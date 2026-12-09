from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.variables import float_to_base_value
from ...numbers import fround, try_parse_double
from ..base import ValueExpressionBase

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


class Subtract(ValueExpressionBase):
    """qti-subtract: the first child minus the second, in float. A NULL child makes it 0."""

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        base_values = [expression.apply(ctx) for expression in self.expressions]
        if len(base_values) == 2:
            value1 = base_values[0].value if base_values[0] is not None else None
            value2 = base_values[1].value if base_values[1] is not None else None
            if value1 is None or value2 is None:
                return float_to_base_value(0)
            number1 = try_parse_double(value1)
            number2 = try_parse_double(value2)
            if number1 is None or number2 is None:
                # Deviation from C#: Convert.ToDouble throws a FormatException on a value that is not
                # a number.
                ctx.log_error(f"qti-subtract: '{value1}' and/or '{value2}' is not a number, returning null.")
                return None
            # (float)a - (float)b: both operands and the result are 32-bit floats
            return float_to_base_value(fround(fround(number1) - fround(number2)))
        ctx.log_error("qti-subtract need to have 2 values")
        return float_to_base_value(0)
