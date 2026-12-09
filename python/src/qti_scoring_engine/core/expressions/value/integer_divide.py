from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.variables import int_to_base_value
from ...numbers import js_floor, to_int
from ..base import ValueExpressionBase
from ..helpers import get_numbers

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


class IntegerDivide(ValueExpressionBase):
    """qti-integer-divide: floor(x / y). Dividing by zero is NULL."""

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        if len(self.expressions) != 2:
            ctx.log_error(
                f"qti-integer-divide should have two child expressions, found: {len(self.expressions)}"
            )
            return None
        numbers = get_numbers(self.expressions, ctx, "qti-integer-divide")
        if numbers is None:
            return None
        if numbers[1] == 0:
            ctx.log_information("qti-integer-divide by zero, returning null.")
            return None
        return int_to_base_value(to_int(js_floor(numbers[0] / numbers[1])))
