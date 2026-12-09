from __future__ import annotations

from typing import TYPE_CHECKING

from ..base import ConditionExpressionBase

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class Not(ConditionExpressionBase):
    """qti-not: the inverse of its single child."""

    def execute(self, ctx: ProcessingContext) -> bool:
        if len(self.conditional_expressions) != 1:
            ctx.log_error("Not element should contain only one child")
            return True
        return not self.conditional_expressions[0].execute(ctx)
