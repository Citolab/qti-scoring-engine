from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.variables import OutcomeValue, OutcomeVariable, is_container
from ...numbers import float32_to_string, try_parse_float
from ..base import ConditionExpressionBase
from ..helpers import get_outcome_declaration, get_outcome_variable

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class LookupOutcomeValue(ConditionExpressionBase):
    """
    qti-lookup-outcome-value: sets an outcome to the value its match table or interpolation
    table gives for the value of the child expression.
    """

    def execute(self, ctx: ProcessingContext) -> bool:
        outcome_identifier = self.get_attribute_value("identifier")
        raw_outcome_variable = self.expressions[0].apply(ctx) if self.expressions else None
        if raw_outcome_variable is None:
            ctx.log_error("No outcome identifier could be found for the raw score to use with interpolation.")
            return False
        outcome_declaration = get_outcome_declaration(outcome_identifier, ctx)
        if outcome_declaration is None:
            return False
        outcome_variable = get_outcome_variable(outcome_identifier, outcome_declaration, ctx)
        if outcome_variable is None:
            # cannot happen: the variable is created from the declaration when it is missing
            return False

        if outcome_declaration.match_table is not None:
            # a match table maps an exact source value, so it is looked up as written and
            # only compared as a number when both sides are one.
            raw_value = raw_outcome_variable.value
            match_entry = next(
                (
                    m
                    for m in outcome_declaration.match_table
                    if _is_same_source_value(m.source_value if m is not None else None, raw_value)
                ),
                None,
            )
            if match_entry is not None:
                _set_looked_up_value(outcome_variable, match_entry.target_value)
                return True
            ctx.log_error(
                f"Could not find lookup value: {raw_value or ''} in the match table of {outcome_identifier}"
            )
            return False
        if outcome_declaration.interpolation_table is None:
            ctx.log_error(
                f"Lookup refers to variable without interpolation or match table: {outcome_identifier}"
            )
            return False
        # a container (or NULL) has no single value to look up
        raw_number = raw_outcome_variable.value
        value = None if raw_number is None else try_parse_float(raw_number)
        if value is not None:
            lookup_entry = next(
                (
                    i
                    for i in outcome_declaration.interpolation_table
                    if i is not None and i.source_value == value
                ),
                None,
            )
            if lookup_entry is not None:
                _set_looked_up_value(outcome_variable, lookup_entry.target_value)
                return True
            ctx.log_error(f"Could not find lookup value: {float32_to_string(value)}")
        else:
            ctx.log_error(
                f"Could not convert value: {raw_outcome_variable.value or ''} to float. "
                "Cannot search for the interpolation value"
            )
        return False


def _set_looked_up_value(outcome_variable: OutcomeVariable, target_value: OutcomeValue) -> None:
    """
    A multiple or ordered outcome keeps its members in values: the value looked up becomes a
    container of one.
    """
    if is_container(outcome_variable):
        # Convert.ToString(targetValue, InvariantCulture): a float is written as C# writes a float
        if target_value is None:
            member = None
        elif isinstance(target_value, str):
            member = target_value
        else:
            member = float32_to_string(target_value)
        outcome_variable.values = [] if member is None else [member]
        outcome_variable.value = None
        return
    outcome_variable.value = target_value


def _is_same_source_value(source_value: str | None, raw_value: str | None) -> bool:
    if source_value is None or raw_value is None:
        return False
    if source_value == raw_value:
        return True
    source = try_parse_float(source_value)
    raw = try_parse_float(raw_value)
    return source is not None and raw is not None and source == raw
