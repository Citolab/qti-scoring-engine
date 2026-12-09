from __future__ import annotations

from typing import TYPE_CHECKING, ClassVar

from ..base import ConditionExpressionBase

if TYPE_CHECKING:
    from ...model.types import ProcessingType
    from ...processing.context import ProcessingContext


class ResponseProcessingFragment(ConditionExpressionBase):
    """
    qti-response-processing-fragment: a group of rules that is executed in place. Fragments
    in another file are pulled in by qti-include, which is not resolved here; a fragment
    that is present in the item itself is processed like the rules around it.
    """

    unsupported_processing_types: ClassVar[tuple[ProcessingType, ...]] = ("outcomeProcessing",)

    def execute(self, ctx: ProcessingContext) -> bool:
        for expression in self.conditional_expressions:
            expression.execute(ctx)
        return True
