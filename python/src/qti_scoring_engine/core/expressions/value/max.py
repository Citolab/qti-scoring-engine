from __future__ import annotations

import math
from typing import TYPE_CHECKING

from ...model.variables import float_to_base_value
from ...numbers import try_parse_float
from ..base import ValueExpressionBase

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


class Max(ValueExpressionBase):
    """qti-max: the largest of its children, in float. A child that is not a number counts as 0."""

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        base_values = [expression.apply(ctx) for expression in self.expressions]
        if len(base_values) == 0:
            # Deviation from C#: Enumerable.Max throws on an empty sequence.
            ctx.log_error("qti-max should have at least one child expression.")
            return None
        if any(base_value is None for base_value in base_values):
            # Deviation from C#: a NULL child throws a NullReferenceException there; the spec makes it NULL.
            ctx.log_information("qti-max has a NULL child expression, returning null.")
            return None
        numbers = [
            _or_zero(try_parse_float(base_value.value if base_value is not None else None))
            for base_value in base_values
        ]
        # Enumerable.Max over floats: NaN only wins when every value is NaN
        result = numbers[0]
        for number in numbers:
            if number > result or math.isnan(result):
                result = number
        return float_to_base_value(result)


def _or_zero(value: float | None) -> float:
    return 0.0 if value is None else value
