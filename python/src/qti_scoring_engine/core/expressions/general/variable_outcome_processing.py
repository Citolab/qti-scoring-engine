from __future__ import annotations

from typing import TYPE_CHECKING, ClassVar

from ...model.variables import float_to_base_value, outcome_variable_to_base_value
from ...processing.outcome_processor import OutcomeProcessorContext
from ..base import ValueExpressionBase

if TYPE_CHECKING:
    from ...model.types import BaseValue, ProcessingType
    from ...processing.context import ProcessingContext


class VariableOutcomeProcessing(ValueExpressionBase):
    """
    qti-variable in outcome processing: a test outcome, else a variable the delivery engine
    provides (QTI_CONTEXT), else an outcome of an item written as 'itemIdentifier.outcomeIdentifier'.
    """

    unsupported_processing_types: ClassVar[tuple[ProcessingType, ...]] = ("responseProcessing",)

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        identifier = self.get_attribute_value("identifier")
        weight_identifier = self.get_attribute_value("weight-identifier")
        outcome_variable = ctx.outcome_variables.get(identifier)
        if outcome_variable is not None:
            return outcome_variable_to_base_value(outcome_variable)
        context_variable = ctx.context_variables.get(identifier)
        if context_variable is not None:
            return context_variable
        # it is probably itemResult outcome.
        splitted_identifier = identifier.split(".")
        if len(splitted_identifier) > 1 and isinstance(ctx, OutcomeProcessorContext):
            item_identifier = ".".join(splitted_identifier[:-1])
            outcome_identifier = splitted_identifier[-1]
            return ctx.get_item_result_base_value(item_identifier, outcome_identifier, weight_identifier)
        # Deviation from C#: C# casts to OutcomeProcessorContext and would throw outside outcome
        # processing; an item outcome is not found there instead.
        ctx.log_error(f"Cannot find variable {identifier}")
        return float_to_base_value(0)
