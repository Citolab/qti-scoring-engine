from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.types import BaseType, BaseValue
from ...model.variables import copy_fields, is_container, outcome_value_to_string
from ..base import ValueExpressionBase

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class Default(ValueExpressionBase):
    """
    qti-default: the declared default value of an outcome or response variable, NULL when the
    declaration has none.
    """

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        identifier = self.get_attribute_value("identifier")
        if not identifier:
            ctx.log_error("qti-default is missing the identifier attribute.")
            return None
        outcome_declaration = ctx.outcome_declarations.get(identifier)
        if outcome_declaration is not None:
            if outcome_declaration.cardinality == "record":
                return _to_record(
                    identifier, outcome_declaration.base_type, outcome_declaration.default_fields
                )
            if is_container(outcome_declaration):
                if not outcome_declaration.default_values:
                    return None
                return BaseValue(
                    identifier=identifier,
                    base_type=outcome_declaration.base_type,
                    cardinality=outcome_declaration.cardinality,
                    values=list(outcome_declaration.default_values),
                )
            default_value = outcome_value_to_string(outcome_declaration.default_value)
            if default_value is None:
                return None
            return BaseValue(
                identifier=identifier,
                base_type=outcome_declaration.base_type,
                cardinality=outcome_declaration.cardinality,
                value=default_value,
            )
        response_declaration = ctx.response_declarations.get(identifier)
        if response_declaration is not None:
            if response_declaration.cardinality == "record":
                return _to_record(
                    identifier, response_declaration.base_type, response_declaration.default_fields
                )
            if not response_declaration.default_values:
                return None
            is_single = response_declaration.cardinality == "single"
            return BaseValue(
                identifier=identifier,
                base_type=response_declaration.base_type,
                cardinality=response_declaration.cardinality,
                value=response_declaration.default_values[0] if is_single else None,
                values=None if is_single else response_declaration.default_values,
            )
        ctx.log_error(f"qti-default cannot find a declaration for identifier: {identifier}")
        return None


def _to_record(
    identifier: str, base_type: BaseType, default_fields: dict[str, BaseValue] | None
) -> BaseValue | None:
    if default_fields is None:
        return None
    return BaseValue(
        identifier=identifier,
        base_type=base_type,
        cardinality="record",
        fields=copy_fields(default_fields),
    )
