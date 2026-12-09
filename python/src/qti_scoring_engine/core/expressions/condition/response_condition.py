from __future__ import annotations

from typing import TYPE_CHECKING, ClassVar

from ..base import ConditionExpressionBase

if TYPE_CHECKING:
    from ...model.types import ProcessingType
    from ...processing.context import ProcessingContext


class ResponseCondition(ConditionExpressionBase):
    """
    qti-response-condition: runs its if, else-if and else branches in order and stops after
    the first one that was handled.
    """

    unsupported_processing_types: ClassVar[tuple[ProcessingType, ...]] = ("outcomeProcessing",)

    def execute(self, ctx: ProcessingContext) -> bool:
        for expression in self.conditional_expressions:
            if expression.execute(ctx) is True:
                # if handled then exit for
                break
        return True
