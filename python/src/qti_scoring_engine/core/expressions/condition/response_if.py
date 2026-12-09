from __future__ import annotations

from typing import TYPE_CHECKING, ClassVar

from ..base import ConditionExpressionBase

if TYPE_CHECKING:
    from ...model.types import ProcessingType
    from ...processing.context import ProcessingContext


class ResponseIf(ConditionExpressionBase):
    """
    qti-response-if: runs the rules after its condition when the condition is true, and answers
    whether it did, so qti-response-condition knows to skip the branches that follow.
    """

    unsupported_processing_types: ClassVar[tuple[ProcessingType, ...]] = ("outcomeProcessing",)

    def execute(self, ctx: ProcessingContext) -> bool:
        if not self.conditional_expressions:
            return False
        condition, *rules = self.conditional_expressions
        if condition.execute(ctx) is True:
            # at most 100 rules, as the C# engine does
            for rule in rules[:100]:
                rule.execute(ctx)
            return True
        return False
