from __future__ import annotations

from typing import TYPE_CHECKING

from ..base import ConditionExpressionBase

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class And(ConditionExpressionBase):
    """qti-and: all children should return true."""

    def execute(self, ctx: ProcessingContext) -> bool:
        for expression in self.conditional_expressions:  # noqa: SIM110 - as the TypeScript
            if expression.execute(ctx) is False:
                return False  # one condition false; return false
        return True  # all children true; return true
