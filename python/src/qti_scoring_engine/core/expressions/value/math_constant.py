from __future__ import annotations

import math
from typing import TYPE_CHECKING

from ...model.variables import double_to_base_value
from ..base import ValueExpressionBase

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


class MathConstant(ValueExpressionBase):
    """qti-math-constant: pi or e."""

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        name = self.get_attribute_value("name")
        if name == "pi":
            return double_to_base_value(math.pi)
        if name == "e":
            return double_to_base_value(math.e)
        ctx.log_error(f"Unsupported name in qti-math-constant: '{name}'")
        return None
