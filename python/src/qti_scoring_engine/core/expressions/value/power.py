from __future__ import annotations

import math
from typing import TYPE_CHECKING

from ...model.variables import double_to_base_value
from ...numbers import double_to_string, js_pow
from ..base import ValueExpressionBase
from ..helpers import get_numbers

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


def _pow(x: float, y: float) -> float:
    """Math.Pow as .NET does it, which differs from ** for a base of 1 or -1 (IEEE 754 pow)."""
    if x == 1 or (x == -1 and not math.isfinite(y) and not math.isnan(y)):
        return 1.0
    return js_pow(x, y)


class Power(ValueExpressionBase):
    """qti-power: the first child raised to the power of the second."""

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        if len(self.expressions) != 2:
            ctx.log_error(f"qti-power should have two child expressions, found: {len(self.expressions)}")
            return None
        numbers = get_numbers(self.expressions, ctx, "qti-power")
        if numbers is None:
            return None
        x, y = numbers
        result = _pow(x, y)
        if not math.isfinite(result):
            ctx.log_information(
                f"qti-power({double_to_string(x)}, {double_to_string(y)}) has no finite result, returning "
                "null."
            )
            return None
        return double_to_base_value(result)
