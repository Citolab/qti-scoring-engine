from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.types import BaseType, BaseValue
from ...model.variables import to_value_list
from ...numbers import js_number_to_string
from ..base import ValueExpressionBase
from ..helpers import try_resolve_integer

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext

# the same guard the response rules use: a number-repeats read from a variable should not be
# able to build an endless container.
MAX_REPEATS = 1000


class Repeat(ValueExpressionBase):
    """
    qti-repeat: evaluates its children number-repeats times into one ordered container. NULL
    children are left out; a number-repeats below 1 makes the whole expression NULL.
    """

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        number_repeats = self.get_attribute_value("number-repeats")
        repeats = try_resolve_integer(number_repeats, ctx)
        if repeats is None:
            ctx.log_error(f"qti-repeat has a missing or invalid number-repeats attribute: '{number_repeats}'")
            return None
        if repeats < 1:
            ctx.log_information(
                f"qti-repeat with number-repeats: {js_number_to_string(repeats)}, returning null."
            )
            return None
        if repeats > MAX_REPEATS:
            ctx.log_warning(
                f"qti-repeat number-repeats: {js_number_to_string(repeats)} is capped at {MAX_REPEATS}."
            )
            repeats = MAX_REPEATS
        values: list[str] = []
        base_type: BaseType | None = None
        # a while loop, as the TypeScript's for: a NaN read from a variable repeats nothing
        i = 0
        while i < repeats:
            for expression in self.expressions:
                base_value = expression.apply(ctx)
                if base_value is None:
                    continue
                if base_type is None:
                    base_type = base_value.base_type
                values.extend(to_value_list(base_value) or [])
            i += 1
        return BaseValue(
            identifier="repeat",
            base_type=base_type if base_type is not None else "identifier",
            cardinality="ordered",
            values=values,
        )
