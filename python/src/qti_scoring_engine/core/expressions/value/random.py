from __future__ import annotations

import random
from typing import TYPE_CHECKING

from ...model.types import BaseValue
from ...model.variables import to_value_list
from ..base import ValueExpressionBase

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class Random(ValueExpressionBase):
    """qti-random: one randomly selected value from a container."""

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        if len(self.expressions) != 1:
            ctx.log_error(
                f"qti-random should have exactly one child expression, found: {len(self.expressions)}"
            )
            return None
        container = self.expressions[0].apply(ctx)
        values = to_value_list(container)
        if container is None or not values:
            ctx.log_information("qti-random on an empty container, returning null.")
            return None
        # System.Random.Next(count): 0 up to, not including, count
        index = random.randrange(len(values))
        return BaseValue(
            identifier=container.identifier,
            base_type=container.base_type,
            cardinality="single",
            value=values[index],
        )
