from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.variables import double_to_base_value
from ..base import ValueExpressionBase
from ..helpers import get_numbers

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


class Product(ValueExpressionBase):
    """qti-product: the product of its numeric children."""

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        if len(self.expressions) == 0:
            ctx.log_error("qti-product should have at least one child expression.")
            return None
        numbers = get_numbers(self.expressions, ctx, "qti-product")
        if numbers is None:
            return None
        product = 1.0
        for number in numbers:
            product *= number
        return double_to_base_value(product)
