from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.variables import int_to_base_value
from ...numbers import js_floor, to_int
from ..base import ValueExpressionBase
from ..helpers import get_numbers

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


class IntegerModulus(ValueExpressionBase):
    """
    qti-integer-modulus: x mod y, the remainder that goes with the floor division of
    qti-integer-divide. A modulus of zero is NULL.
    """

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        if len(self.expressions) != 2:
            ctx.log_error(
                f"qti-integer-modulus should have two child expressions, found: {len(self.expressions)}"
            )
            return None
        numbers = get_numbers(self.expressions, ctx, "qti-integer-modulus")
        if numbers is None:
            return None
        x, y = numbers
        if y == 0:
            ctx.log_information("qti-integer-modulus by zero, returning null.")
            return None
        modulus = x - y * js_floor(x / y)
        return int_to_base_value(to_int(modulus))
