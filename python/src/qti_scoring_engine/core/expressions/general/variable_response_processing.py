from __future__ import annotations

from typing import TYPE_CHECKING, ClassVar

from ...model.types import BaseValue, Cardinality
from ...model.variables import outcome_variable_to_base_value
from ..base import ValueExpressionBase

if TYPE_CHECKING:
    from ...model.types import ProcessingType
    from ...processing.context import ProcessingContext


class VariableResponseProcessing(ValueExpressionBase):
    """
    qti-variable in response processing: a response variable, else an outcome variable, else a
    variable the delivery engine provides (QTI_CONTEXT).
    """

    unsupported_processing_types: ClassVar[tuple[ProcessingType, ...]] = ("outcomeProcessing",)

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        identifier = self.get_attribute_value("identifier")
        response_variable = ctx.response_variables.get(identifier)
        if response_variable is not None:
            if response_variable.cardinality == "record":
                return BaseValue(
                    identifier=identifier,
                    base_type=response_variable.base_type,
                    cardinality="record",
                    fields=response_variable.fields,
                )
            declaration = ctx.response_declarations.get(identifier)
            cardinality: Cardinality = declaration.cardinality if declaration is not None else "single"
            if cardinality == "single":
                # the length > 1 check is a WORKAROUND FOR INVALID RESPONSE DECLARATIONS that only
                # applies to single-declared responses that unexpectedly carry multiple values.
                values = (
                    response_variable.values
                    if response_variable.values is not None and len(response_variable.values) > 1
                    else None
                )
            else:
                # For multiple cardinality always expose the full list of values, even when it holds
                # one value (e.g. a gapMatch with one correct pair).
                values = response_variable.values
            return BaseValue(
                base_type=response_variable.base_type,
                value=response_variable.value if cardinality == "single" else "",
                values=values,
                identifier=identifier,
                cardinality=cardinality,
            )
        outcome_variable = ctx.outcome_variables.get(identifier)
        if outcome_variable is not None:
            return outcome_variable_to_base_value(outcome_variable)
        context_variable = ctx.context_variables.get(identifier)
        if context_variable is not None:
            return context_variable
        ctx.log_information(f"Cannot find variable for identifier: {identifier}")
        return None
