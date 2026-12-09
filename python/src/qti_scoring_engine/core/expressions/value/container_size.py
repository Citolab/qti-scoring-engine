from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.variables import int_to_base_value, to_value_list
from ..base import ValueExpressionBase

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


class ContainerSize(ValueExpressionBase):
    """
    qti-container-size: the number of values in a container. NULL counts as empty, so this
    returns 0 rather than NULL.
    """

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        if len(self.expressions) != 1:
            ctx.log_error(
                f"qti-container-size should have exactly one child expression, found: {len(self.expressions)}"
            )
            return None
        container = self.expressions[0].apply(ctx)
        values = to_value_list(container)
        return int_to_base_value(0 if values is None else len(values))
