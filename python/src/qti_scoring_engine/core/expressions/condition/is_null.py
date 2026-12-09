from __future__ import annotations

from typing import TYPE_CHECKING

from ..base import ConditionExpressionBase

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class IsNull(ConditionExpressionBase):
    """qti-is-null: whether its single child is NULL."""

    def execute(self, ctx: ProcessingContext) -> bool:
        if len(self.expressions) != 1:
            ctx.log_error(f"Unexpected child count: {len(self.expressions)} in qti-is-null")
            return False
        value = self.expressions[0].apply(ctx)
        # qti-variable gives an outcome that is NULL as a BaseValue without a value.
        return value is None or (value.value is None and not value.values and not value.fields)
