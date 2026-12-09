from __future__ import annotations

from typing import TYPE_CHECKING, ClassVar

from ...model.variables import float_to_base_value
from ...xml import find_parent_element, identifier
from ..base import ExpressionFactory, ValueExpressionBase

if TYPE_CHECKING:
    from ...model.types import BaseValue, ProcessingType
    from ...processing.context import ProcessingContext
    from ...xml import Element


class NumberCorrect(ValueExpressionBase):
    """qti-number-correct: NOT SUPPORTED. The existing outcome is left untouched."""

    unsupported_processing_types: ClassVar[tuple[ProcessingType, ...]] = ("responseProcessing",)

    def __init__(self) -> None:
        super().__init__()
        self._set_outcome_identifier: str | None = None

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        # with response processing it's diffult to determine what's correct.
        # of course with a simple mapping of and choiceInteraction it's easy but for polymous scoring
        # and multiple interactions it gets complicated. Therefor not supperted and don't touch the value
        # in case the delivery system did calculate this.
        ctx.log_warning("qti-number-correct is not support. Existing value will left untouched.")

        if self._set_outcome_identifier:
            # removed from values that will be persisted.
            ctx.calculated_outcomes.pop(self._set_outcome_identifier, None)

        return float_to_base_value(0)

    def init(self, element: Element, factory: ExpressionFactory) -> None:
        set_outcome_value = find_parent_element(element, "qti-set-outcome-value")
        self._set_outcome_identifier = (
            identifier(set_outcome_value) if set_outcome_value is not None else None
        )
