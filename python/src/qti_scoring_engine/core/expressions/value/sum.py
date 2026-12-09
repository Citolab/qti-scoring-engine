from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.variables import float_to_base_value
from ...numbers import fround, try_parse_float
from ..base import ValueExpressionBase

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


class Sum(ValueExpressionBase):
    """qti-sum: the sum of its children, in float. A child that is not a number counts as 0."""

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        # Enumerable.Sum over floats adds them up in double and returns a float. Added up in order,
        # as the TypeScript's reduce does (Python's sum() compensates for rounding since 3.12).
        total = 0.0
        for expression in self.expressions:
            base_value = expression.apply(ctx)
            parsed = try_parse_float(base_value.value if base_value is not None else None)
            total += 0.0 if parsed is None else parsed
        return float_to_base_value(fround(total))
