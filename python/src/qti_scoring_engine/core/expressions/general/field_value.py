from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.types import BaseValue
from ..base import ValueExpressionBase

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class FieldValue(ValueExpressionBase):
    """
    qti-field-value: one named field of a record, for instance a field of QTI_CONTEXT or of what
    a custom operator returned. A field that is not in the record is NULL.
    """

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        field_identifier = self.get_attribute_value("field-identifier")
        if not field_identifier:
            # an item that was not upgraded from 2.x still spells it in camel case
            field_identifier = self.get_attribute_value("fieldIdentifier")
        if not field_identifier:
            ctx.log_error("qti-field-value is missing the field-identifier attribute.")
            return None
        if len(self.expressions) != 1:
            ctx.log_error(
                f"qti-field-value should have exactly one child expression, found: {len(self.expressions)}"
            )
            return None
        record = self.expressions[0].apply(ctx)
        if record is None:
            return None
        if record.cardinality == "record" and record.fields is None:
            # a record without any field: no response yet, so every field is NULL.
            ctx.log_information(
                f"qti-field-value: record {record.identifier or ''} has no fields, returning null."
            )
            return None
        if record.cardinality != "record" or record.fields is None:
            ctx.log_error(
                f"qti-field-value: {record.identifier or ''} is not a record, "
                f"field {field_identifier} cannot be read from it."
            )
            return None
        field = record.fields.get(field_identifier)
        if field is None:
            ctx.log_information(
                f"qti-field-value: record {record.identifier or ''} has no field {field_identifier}, "
                "returning null."
            )
            return None
        # a copy, because the expression tree is shared by every result and callers such as the
        # custom operators write to the value they are handed.
        return BaseValue(
            identifier=field.identifier if field.identifier is not None else field_identifier,
            base_type=field.base_type,
            cardinality="single",
            value=field.value,
        )
