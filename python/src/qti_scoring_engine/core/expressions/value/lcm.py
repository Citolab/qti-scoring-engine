from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.variables import int_to_base_value
from ...numbers import js_imul, to_int
from ..base import ValueExpressionBase
from ..helpers import get_numbers
from .gcd import Gcd

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


class Lcm(ValueExpressionBase):
    """
    qti-lcm: the lowest common multiple of its integer children. A zero among them makes the
    result 0, as the spec prescribes.
    """

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        if len(self.expressions) == 0:
            ctx.log_error("qti-lcm should have at least one child expression.")
            return None
        numbers = get_numbers(self.expressions, ctx, "qti-lcm")
        if numbers is None:
            return None
        lcm: float = 1
        for number in numbers:
            value = abs(to_int(number))
            if value == 0:
                return int_to_base_value(0)
            # C# int arithmetic: the multiplication wraps around on overflow
            lcm = js_imul(lcm / Gcd.greatest_common_divisor(lcm, value), value)
        return int_to_base_value(lcm)
