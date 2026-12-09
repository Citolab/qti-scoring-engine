from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.variables import int_to_base_value, try_get_number
from ...numbers import js_trunc, to_int
from ..base import ValueExpressionBase

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


class Truncate(ValueExpressionBase):
    """qti-truncate: the integer part of a float, towards zero."""

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        if len(self.expressions) != 1:
            ctx.log_error(
                f"qti-truncate should have exactly one child expression, found: {len(self.expressions)}"
            )
            return None
        base_value = self.expressions[0].apply(ctx)
        value = try_get_number(base_value)
        if value is None:
            shown = base_value.value if base_value is not None and base_value.value is not None else ""
            ctx.log_information(f"qti-truncate: '{shown}' is not a number, returning null.")
            return None
        return int_to_base_value(to_int(js_trunc(value)))
