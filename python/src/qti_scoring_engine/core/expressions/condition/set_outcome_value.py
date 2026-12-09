from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.variables import is_container, to_value_list
from ..base import ConditionExpressionBase
from ..helpers import get_outcome_declaration, get_outcome_variable

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class SetOutcomeValue(ConditionExpressionBase):
    """qti-set-outcome-value: writes the value of its child expression to an outcome."""

    def execute(self, ctx: ProcessingContext) -> bool:
        outcome_identifier = self.get_attribute_value("identifier")
        if not outcome_identifier:
            ctx.log_error("Cannot find attribute identifier")
            return False
        if outcome_identifier not in ctx.outcome_declarations:
            ctx.log_error(f"Cannot find outcomeDeclaration: {outcome_identifier}")
            return False
        outcome_declaration = get_outcome_declaration(outcome_identifier, ctx)
        assert outcome_declaration is not None
        outcome_variable = get_outcome_variable(outcome_identifier, outcome_declaration, ctx)
        if outcome_variable is None:
            return False
        if len(self.expressions) != 1:
            ctx.log_error(f"Unexpected childs: {len(self.expressions)} in SetOutcomeValue")
            return True
        value = self.expressions[0].apply(ctx)
        if value is not None and value.fields is not None:
            # a record is held in its fields, there is no single value to write
            outcome_variable.cardinality = "record"
            outcome_variable.fields = value.fields
            outcome_variable.value = None
        elif is_container(outcome_declaration):
            # a multiple or ordered outcome holds every member; a single value is a container of one
            # and NULL (qti-null, an unset variable) empties it.
            outcome_variable.cardinality = outcome_declaration.cardinality
            outcome_variable.values = list(to_value_list(value) or [])
            outcome_variable.value = None
        else:
            # a container written to a single outcome: only a container of one fits
            single_value = value.value if value is not None else None
            if single_value is None and value is not None and value.values:
                if len(value.values) > 1:
                    ctx.log_error(
                        f"A container of {len(value.values)} values cannot be written to single outcome: "
                        f"{outcome_identifier}. Using the first value."
                    )
                single_value = value.values[0]
            outcome_variable.value = single_value
        return True
