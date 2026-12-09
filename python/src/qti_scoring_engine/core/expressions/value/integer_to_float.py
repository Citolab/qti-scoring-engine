from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.variables import double_to_base_value, try_get_number
from ..base import ValueExpressionBase

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


class IntegerToFloat(ValueExpressionBase):
    """qti-integer-to-float: the same number, with base-type float."""

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        if len(self.expressions) != 1:
            ctx.log_error(
                "qti-integer-to-float should have exactly one child expression, found: "
                f"{len(self.expressions)}"
            )
            return None
        base_value = self.expressions[0].apply(ctx)
        value = try_get_number(base_value)
        if value is None:
            shown = base_value.value if base_value is not None and base_value.value is not None else ""
            ctx.log_information(f"qti-integer-to-float: '{shown}' is not a number, returning null.")
            return None
        return double_to_base_value(value)
