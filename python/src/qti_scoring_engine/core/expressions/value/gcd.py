from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.variables import int_to_base_value
from ...numbers import js_mod, to_int
from ..base import ValueExpressionBase
from ..helpers import get_numbers

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


class Gcd(ValueExpressionBase):
    """qti-gcd: the greatest common divisor of its integer children. gcd of only zeros is 0."""

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        if len(self.expressions) == 0:
            ctx.log_error("qti-gcd should have at least one child expression.")
            return None
        numbers = get_numbers(self.expressions, ctx, "qti-gcd")
        if numbers is None:
            return None
        gcd = 0.0
        for number in numbers:
            gcd = Gcd.greatest_common_divisor(gcd, abs(to_int(number)))
        return int_to_base_value(gcd)

    @staticmethod
    def greatest_common_divisor(a: float, b: float) -> float:
        # in JavaScript numbers, as the TypeScript: an infinite child never ends this loop there
        # either (Infinity % n is NaN, and NaN !== 0)
        while b != 0:
            remainder = js_mod(a, b)
            a = b
            b = remainder
        return a
