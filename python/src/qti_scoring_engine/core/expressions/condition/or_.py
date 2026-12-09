from __future__ import annotations

from typing import TYPE_CHECKING

from ..base import ConditionExpressionBase

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class Or(ConditionExpressionBase):
    """qti-or: true as soon as one of the children is true."""

    def execute(self, ctx: ProcessingContext) -> bool:
        for expression in self.conditional_expressions:  # noqa: SIM110 - as the TypeScript
            if expression.execute(ctx) is True:
                return True  # one condition true; return true
        return False  # all children false; return false
