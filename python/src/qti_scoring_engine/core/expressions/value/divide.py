from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.variables import double_to_base_value
from ..base import ValueExpressionBase
from ..helpers import get_numbers

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


class Divide(ValueExpressionBase):
    """
    qti-divide: the first child divided by the second, as a float. Dividing by zero is NULL rather
    than infinity.
    """

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        if len(self.expressions) != 2:
            ctx.log_error(f"qti-divide should have two child expressions, found: {len(self.expressions)}")
            return None
        numbers = get_numbers(self.expressions, ctx, "qti-divide")
        if numbers is None:
            return None
        if numbers[1] == 0:
            ctx.log_information("qti-divide by zero, returning null.")
            return None
        return double_to_base_value(numbers[0] / numbers[1])
