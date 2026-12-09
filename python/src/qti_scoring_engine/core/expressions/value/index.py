from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.types import BaseValue
from ...numbers import try_parse_int_literal
from ..base import ValueExpressionBase

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class Index(ValueExpressionBase):
    """
    qti-index: takes the value at position n (1-based) from an ordered container. Returns None
    when n is outside the container, as the spec prescribes.
    """

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        n = self.get_attribute_value("n")
        position = try_parse_int_literal(n)
        if position is None or position < 1:
            ctx.log_error(f"qti-index has a missing or invalid n attribute: '{n}'")
            return None
        if len(self.expressions) != 1:
            ctx.log_error("qti-index should have exactly one child expression.")
            return None
        base_value = self.expressions[0].apply(ctx)
        if base_value is None:
            return None
        # a container exposes its members in values; a single value has none to index into.
        values = base_value.values
        if not values or position > len(values):
            ctx.log_information(f"qti-index n={position} is outside the container, returning null.")
            return None
        return BaseValue(
            identifier=base_value.identifier,
            base_type=base_value.base_type,
            cardinality="single",
            value=values[position - 1],
        )
