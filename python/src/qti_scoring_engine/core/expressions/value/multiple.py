from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.types import BaseValue
from ...model.variables import to_value_list
from ..base import ValueExpressionBase

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class Multiple(ValueExpressionBase):
    """
    qti-multiple: builds an unordered container from its children. Children that are containers
    themselves are flattened into it and NULL children are left out.
    """

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        base_values = [
            value for value in (expression.apply(ctx) for expression in self.expressions) if value is not None
        ]
        values: list[str] = []
        for base_value in base_values:
            values.extend(to_value_list(base_value) or [])
        return BaseValue(
            identifier="multiple",
            base_type=base_values[0].base_type if base_values else "identifier",
            cardinality="multiple",
            values=values,
        )
