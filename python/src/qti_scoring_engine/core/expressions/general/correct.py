from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.types import BaseValue
from ...numbers import js_trim
from ..base import ValueExpressionBase

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class Correct(ValueExpressionBase):
    """qti-correct: the correct response of a response declaration."""

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        identifier = self.get_attribute_value("identifier")
        dec = ctx.response_declarations.get(identifier)
        if dec is not None:
            if dec.cardinality == "single" and not js_trim(dec.correct_response or ""):
                ctx.log_error(f"Correct: {identifier} references to a response without correctResponse")
                return None
            if dec.cardinality != "single" and not dec.correct_responses:
                ctx.log_error(f"Correct: {identifier} references to a response without correctResponse")
                return None
            return BaseValue(
                identifier=identifier,
                base_type=dec.base_type,
                value=dec.correct_response,
                values=dec.correct_responses,
                cardinality=dec.cardinality,
            )
        ctx.log_error(f"Cannot reference to response declaration for correct {identifier}")
        return None
