from __future__ import annotations

from typing import TYPE_CHECKING, ClassVar

from ..base import ConditionExpressionBase

if TYPE_CHECKING:
    from ...model.types import ProcessingType
    from ...processing.context import ProcessingContext


class ResponseElse(ConditionExpressionBase):
    """qti-response-else: runs its rules; it is only reached when no branch before it was handled."""

    unsupported_processing_types: ClassVar[tuple[ProcessingType, ...]] = ("outcomeProcessing",)

    def execute(self, ctx: ProcessingContext) -> bool:
        # at most 100 rules, as the C# engine does
        for expression in self.conditional_expressions[:100]:
            expression.execute(ctx)
        return True
