from __future__ import annotations

from typing import TYPE_CHECKING

from ...xml import find_parent_element
from ..base import ExpressionFactory, ValueExpressionBase
from .variable_outcome_processing import VariableOutcomeProcessing
from .variable_response_processing import VariableResponseProcessing

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext
    from ...xml import Element


class VariableProcessing(ValueExpressionBase):
    """qti-variable: outcome and response processing read variables differently; this picks the right one."""

    def __init__(self) -> None:
        super().__init__()
        self._variable_processor: ValueExpressionBase | None = None

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        return self._variable_processor.apply(ctx) if self._variable_processor is not None else None

    def init(self, element: Element, factory: ExpressionFactory) -> None:
        self._variable_processor = (
            VariableOutcomeProcessing()
            if find_parent_element(element, "qti-outcome-processing") is not None
            else VariableResponseProcessing()
        )
        self._variable_processor.init(element, factory)
