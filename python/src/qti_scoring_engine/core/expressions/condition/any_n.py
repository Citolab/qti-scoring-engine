from __future__ import annotations

from typing import TYPE_CHECKING

from ...numbers import js_number_to_string
from ..base import ConditionExpressionBase
from ..helpers import try_resolve_integer

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class AnyN(ConditionExpressionBase):
    """qti-any-n: true when the number of children that are true is between min and max."""

    def execute(self, ctx: ProcessingContext) -> bool:
        min_attribute = self.get_attribute_value("min")
        max_attribute = self.get_attribute_value("max")
        min_value = try_resolve_integer(min_attribute, ctx)
        if min_value is None:
            ctx.log_error(f"qti-any-n has a missing or invalid min attribute: '{min_attribute}'")
            return False
        max_value = try_resolve_integer(max_attribute, ctx)
        if max_value is None:
            ctx.log_error(f"qti-any-n has a missing or invalid max attribute: '{max_attribute}'")
            return False
        # every child is executed, there is no short circuit
        matches = len([expression for expression in self.conditional_expressions if expression.execute(ctx)])
        ctx.log_information(
            f"qti-any-n: {matches} of {len(self.conditional_expressions)} children are true, expected "
            "between "
            f"{js_number_to_string(min_value)} and {js_number_to_string(max_value)}."
        )
        return min_value <= matches <= max_value
